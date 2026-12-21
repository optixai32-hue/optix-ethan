/**
 * Video generation orchestrator — text→video and image→video (animate).
 * Uses the Vibes gateway (see imagine/vibes.ts).
 */
import { randomUUID } from "node:crypto";
import {
  downloadVibesVideo,
  vibesDownloadVideo,
  vibesAnimateVideo,
  vibesGenerateVideo,
  vibesPollBatch,
  vibesUploadImage,
  type VibesAspectRatio,
  type VibesResolution,
} from "./imagine/vibes";
import { putFile } from "./storage/file_store";
import type { NelthaiImageSource } from "./imagine/nelthai";
import { getLogger } from "./utils/logger";

const logger = getLogger("video-generation");

export type VideoPhase = "sending" | "rendering" | "finalizing";
export type VideoSourceImage = { bytes: Buffer; contentType?: string; filename?: string };

export interface GenerateVideoOptions {
  aspectRatio?: VibesAspectRatio;
  resolution?: VibesResolution;
  sourceImage?: VideoSourceImage;
  /** Number of variations to request from the Vibes gateway (1-4). */
  variations?: number;
  onPhase?: (phase: VideoPhase) => void;
  onBatchId?: (batchId: string) => void;
  onRetry?: (attempt: number, total: number) => void;
}

export interface SavedVideoFile {
  id: string;
  url: string;
  name: string;
  type: "video";
  content_type: string;
  size: number;
}

/**
 * Thrown when the Vibes batch was created and is still actively rendering
 * past the server-side streaming budget, allowing the UI to continue polling
 * `/api/chat/video-status/:batchId` seamlessly instead of failing prematurely.
 */
export class VideoRenderPendingError extends Error {
  readonly batchId: string;
  readonly polls: number;
  constructor(batchId: string, polls: number) {
    super(`Video rendering is still in progress (batch ${batchId})`);
    this.name = "VideoRenderPendingError";
    this.batchId = batchId;
    this.polls = polls;
  }
}

/** Deterministic format detection from the user's phrasing. */
export function detectVideoFormat(text: string): {
  aspectRatio: VibesAspectRatio;
  aspectExplicit: boolean;
  resolution: VibesResolution;
} {
  const verticalRe =
    /\b(vertical|verticale|portrait|story|stories|reels?|tiktok|shorts?|9\s*[:x]\s*16)\b/i;
  const squareRe = /\b(carr[ée]e?|square|1\s*[:x]\s*1)\b/i;
  const wideRe =
    /\b(paysage|landscape|horizontale?|widescreen|16\s*[:x]\s*9|format\s+cin[ée]ma)\b/i;

  let aspectRatio: VibesAspectRatio = "16:9";
  let aspectExplicit = false;
  if (verticalRe.test(text)) {
    aspectRatio = "9:16";
    aspectExplicit = true;
  } else if (squareRe.test(text)) {
    aspectRatio = "1:1";
    aspectExplicit = true;
  } else if (wideRe.test(text)) {
    aspectRatio = "16:9";
    aspectExplicit = true;
  }

  const resolution: VibesResolution = /\b(hd|haute résolution|high resolution)\b/i.test(text)
    ? "720p"
    : "480p";
  return { aspectRatio, aspectExplicit, resolution };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Convert resolved image sources into the bytes-based video source: the
 * Vibes upload endpoint needs raw bytes (a bare URL is rejected with
 * MEDIA_GONE by the animate pipeline).
 */
export async function videoSourceFrom(
  sources: NelthaiImageSource[],
): Promise<VideoSourceImage | undefined> {
  for (const source of sources) {
    try {
      if (source.kind === "bytes" && source.bytes?.length) {
        return {
          bytes: Buffer.from(source.bytes),
          contentType: source.contentType || "image/png",
          filename: source.filename || "input.png",
        };
      }
      if (source.kind === "url" && /^https?:\/\//i.test(source.url)) {
        const res = await fetch(source.url, {
          redirect: "follow",
          signal: AbortSignal.timeout(20_000),
        });
        if (res.ok) {
          const bytes = Buffer.from(await res.arrayBuffer());
          if (bytes.length > 1024) {
            const contentType = (
              res.headers.get("content-type") || ""
            )
              .split(";")[0]
              .trim();
            return {
              bytes,
              contentType: contentType.startsWith("image/")
                ? contentType
                : undefined,
            };
          }
        }
      }
    } catch {
      /* try the next source */
    }
  }
  return undefined;
}

function batchErrorMessage(batch: Awaited<ReturnType<typeof vibesPollBatch>>): string | null {
  if (batch.hasError) {
    return batch.error || batch.content?.find((item) => item.error)?.error || "Video generation failed";
  }
  const itemErr = batch.content?.find((item) => item.error)?.error;
  return itemErr || null;
}

/**
 * Display as soon as content[0].videoUrl is present — the real MP4 URL.
 * Waiting for isLoading:false costs ~130 extra seconds (verified live:
 * videoUrl appears at poll 4 ~20s, isLoading:false only at poll 30 ~150s).
 * The reference implementation collects videoUrl immediately too. Note:
 * imageUrl is only the thumbnail — never use it for playback.
 */
function batchReadyItem(
  batch: Awaited<ReturnType<typeof vibesPollBatch>>,
): { id: string; url: string } | null {
  const item = batch.content?.[0];
  if (!item) return null;
  const url = item.videoUrl;
  if (typeof url !== "string" || url.length === 0) return null;
  return { id: item.id ?? "", url };
}

/** All ready videos in a batch — `variations: N` produces N content items,
 *  but each videoUrl appears at a different time, so poll until every one is
 *  available instead of taking only content[0]. */
function batchReadyItems(
  batch: Awaited<ReturnType<typeof vibesPollBatch>>,
  expected: number,
): Array<{ id: string; url: string }> {
  const items: Array<{ id: string; url: string }> = [];
  for (const item of batch.content ?? []) {
    const url = item.videoUrl;
    if (typeof url !== "string" || url.length === 0) continue;
    items.push({ id: item.id ?? "", url });
    if (items.length >= expected) break;
  }
  return items;
}

/** Download the finished video into Supabase Storage in the BACKGROUND.
 *  Uses the gateway's own download route (itemId) for reliability, falling
 *  back to the CDN URL if that route fails. */
async function persistVideoBytes(
  item: { id: string; url: string },
  key: string,
): Promise<void> {
  let bytes: Buffer;
  if (item.id) {
    try {
      bytes = (await vibesDownloadVideo(item.id)).bytes;
    } catch {
      bytes = (await downloadVibesVideo(item.url)).bytes;
    }
  } else {
    bytes = (await downloadVibesVideo(item.url)).bytes;
  }
  await putFile(key, bytes);
  logger.info("video persisted to Supabase", { key, bytes: bytes.length });
}

/** Return the DIRECT CDN URL for immediate display. The id is the future
 *  Supabase Storage key; the caller kicks off background persistence. */
function cdnVideoFile(videoUrl: string, key?: string): SavedVideoFile {
  return {
    id: key ?? randomUUID(),
    url: videoUrl,
    name: `generated-video-${Date.now()}.mp4`,
    type: "video",
    content_type: "video/mp4",
    size: 0,
  };
}

/** Fire-and-forget persistence with error logging. */
function startBackgroundPersistence(item: { id: string; url: string }, key: string): void {
  void persistVideoBytes(item, key).catch((err) => {
    logger.warning("background video persistence failed", { error: String(err) });
  });
}

/**
 * Poll a Vibes batch once and persist the resulting `.mp4` if complete.
 * Returns `{ status: "completed", file }` when ready, or `{ status: "rendering" }`.
 */
export async function pollVibesVideoOnce(
  batchId: string,
  metadata: Record<string, unknown> = {},
): Promise<{ status: "rendering" } | { status: "completed"; file: SavedVideoFile }> {
  const batch = await vibesPollBatch(batchId);
  const errMsg = batchErrorMessage(batch);
  if (errMsg) {
    throw new Error(errMsg);
  }
  const readyItem = batchReadyItem(batch);
  if (readyItem) {
    void metadata;
    const key = `${randomUUID()}.mp4`;
    // Display CDN immediately; persist to Supabase in the background.
    startBackgroundPersistence(readyItem, key);
    return { status: "completed", file: cdnVideoFile(readyItem.url, key) };
  }
  return { status: "rendering" };
}

/** Submit → poll → download → persist, with safe retries and soft handoff before serverless cutoff.
 *  Returns every requested variation; a batch with `variations: N` contains N
 *  content items whose video URLs become available at different times. */
export async function generateAndSaveVideos(
  prompt: string,
  metadata: Record<string, unknown> = {},
  options: GenerateVideoOptions = {},
): Promise<SavedVideoFile[]> {
  const attempts = 3;
  const runStartedAt = Date.now();
  // Keep total tool wait safely inside Vercel's 300s maxDuration so the SSE
  // stream and LLM wrap-up never collide with a hard serverless kill.
  const serverDeadline = runStartedAt + 235_000;
  const expected = Math.min(Math.max(options.variations ?? 1, 1), 4);
  let lastError: unknown = null;

  for (let attempt = 0; attempt < attempts; attempt++) {
    let batchId: string | null = null;
    let collected: SavedVideoFile[] = [];
    try {
      options.onPhase?.("sending");
      if (options.sourceImage) {
        const uploaded = await vibesUploadImage({
          bytes: options.sourceImage.bytes,
          filename: options.sourceImage.filename,
          contentType: options.sourceImage.contentType,
        });
        const result = await vibesAnimateVideo({
          source: {
            id: uploaded.mediaEntId,
            mediaEntId: uploaded.mediaEntId,
            imageUrl: uploaded.imageUrl,
            prompt: "Uploaded image",
          },
          prompt,
          variations: options.variations,
        });
        batchId = result.batchId;
      } else {
        const result = await vibesGenerateVideo({
          prompt,
          aspectRatio: options.aspectRatio,
          resolution: options.resolution,
          variations: options.variations,
        });
        batchId = result.batchId;
      }

      options.onBatchId?.(batchId);
      options.onPhase?.("rendering");

      let blips = 0;
      let pollCount = 0;
      // Poll POST /batches/{id}/poll?timeout=5 and re-poll every ~5s. A batch
      // with variations=N fills its content items at different times: keep
      // polling until all N video URLs are present (or the deadline hits).
      for (;;) {
        if (Date.now() > serverDeadline) {
          // Return whatever finished in time instead of losing everything.
          if (collected.length) break;
          throw new VideoRenderPendingError(batchId, pollCount);
        }
        const pollStartedAt = Date.now();
        let batch: Awaited<ReturnType<typeof vibesPollBatch>>;
        try {
          batch = await vibesPollBatch(batchId);
          blips = 0;
          pollCount += 1;
        } catch (error) {
          if (++blips >= 3) throw error;
          continue;
        }
        const errMsg = batchErrorMessage(batch);
        if (errMsg) {
          if (collected.length) break; // keep the variations that finished
          throw new Error(errMsg);
        }
        for (const item of batchReadyItems(batch, expected)) {
          if (collected.some((file) => file.url === item.url)) continue;
          const key = `${randomUUID()}.mp4`;
          // Display each real MP4 from the CDN directly (instant), then persist
          // to Supabase in the background so a local copy survives CDN expiry.
          startBackgroundPersistence(item, key);
          collected.push(cdnVideoFile(item.url, key));
        }
        if (collected.length >= expected) break;
        options.onPhase?.("rendering");
        // Guide cadence: wait until ~5s have elapsed since this poll started.
        // The ?timeout=5 long-poll usually already consumes most of this; sleep
        // only the remainder so we never poll faster than every 5s.
        const remainingMs = 5_000 - (Date.now() - pollStartedAt);
        if (remainingMs > 0) await sleep(remainingMs);
      }
      if (!collected.length) throw new Error("Video generation failed: no video URL in the batch");

      options.onPhase?.("finalizing");
      return collected;
    } catch (error) {
      if (error instanceof VideoRenderPendingError) throw error;
      lastError = error;
      // Once a batch exists server-side, never re-submit a duplicate job; and
      // stop retrying submit failures if we've burned > 90s of the turn budget.
      if (batchId || Date.now() - runStartedAt > 90_000) break;
    }
    if (attempt < attempts - 1) options.onRetry?.(attempt + 1, attempts);
  }

  throw new Error(`Video generation failed: ${String(lastError)}`);
}

/** Backward-compatible single-video helper (chat tool callers). */
export async function generateAndSaveVideo(
  prompt: string,
  metadata: Record<string, unknown> = {},
  options: GenerateVideoOptions = {},
): Promise<SavedVideoFile> {
  const files = await generateAndSaveVideos(prompt, metadata, options);
  const file = files[0]!;
  return file;
}
