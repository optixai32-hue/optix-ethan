/**
 * Video generation orchestrator — text→video and image→video (animate).
 * Uses the Vibes gateway (see imagine/vibes.ts).
 */
import { randomUUID } from "node:crypto";
import {
  downloadVibesVideo,
  vibesAnimateVideo,
  vibesGenerateVideo,
  vibesPollBatch,
  vibesPollBatchShort,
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

function batchReadyVideoUrl(batch: Awaited<ReturnType<typeof vibesPollBatch>>): string | null {
  // Per the guide, the .mp4 URL for a "videos" batch lives in imageUrl
  // (legacy field name). Some versions also expose videoUrl — accept both.
  for (const item of batch.content ?? []) {
    if (item.type && item.type !== "videos") continue;
    const url = item.videoUrl || item.imageUrl;
    if (typeof url === "string" && url.length > 0 && !item.isLoading) {
      return url;
    }
  }
  // Even while isLoading, a completed batch with imageUrl is ready.
  for (const item of batch.content ?? []) {
    if (item.type && item.type !== "videos") continue;
    const url = item.videoUrl || item.imageUrl;
    if (batch.isComplete && typeof url === "string" && url.length > 0) {
      return url;
    }
  }
  return null;
}

/** Download the CDN video into Supabase Storage (background, after display). */
async function persistVideoBytes(videoUrl: string, key: string): Promise<void> {
  const video = await downloadVibesVideo(videoUrl);
  await putFile(key, video.bytes);
}

/**
 * Return a SavedVideoFile backed by the DIRECT CDN URL for immediate display.
 * The actual download + Supabase persistence is kicked off in the background
 * by the caller (fire-and-forget) so the viewer never waits for the CDN fetch.
 */
function immediateVideoFile(videoUrl: string): SavedVideoFile {
  return {
    id: randomUUID(),
    url: videoUrl,
    name: `generated-video-${Date.now()}.mp4`,
    type: "video",
    content_type: "video/mp4",
    size: 0,
  };
}

async function saveVibesVideoUrl(
  videoUrl: string,
  metadata: Record<string, unknown> = {},
): Promise<SavedVideoFile> {
  const name = `generated-video-${Date.now()}.mp4`;
  try {
    const video = await downloadVibesVideo(videoUrl);
    const id = randomUUID();
    const key = `${id}.mp4`;
    await putFile(key, video.bytes);
    void metadata;
    return {
      id: key,
      url: `/api/chat/file/${key}`,
      name,
      type: "video",
      content_type: "video/mp4",
      size: video.bytes.length,
    };
  } catch {
    void metadata;
    return {
      id: randomUUID(),
      url: videoUrl,
      name,
      type: "video",
      content_type: "video/mp4",
      size: 0,
    };
  }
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
  const readyUrl = batchReadyVideoUrl(batch);
  if (batch.isComplete || readyUrl) {
    if (!readyUrl) {
      throw new Error("Video generation failed: no video URL in the batch");
    }
    // Immediate display: return the CDN URL right away, persist to Supabase in
    // the background (same as the main generation path).
    const key = `${randomUUID()}.mp4`;
    void persistVideoBytes(readyUrl, key).catch((err) => {
      logger.warning("background video persistence failed", { error: String(err) });
    });
    void metadata;
    return {
      status: "completed",
      file: {
        id: key,
        url: readyUrl,
        name: `generated-video-${Date.now()}.mp4`,
        type: "video",
        content_type: "video/mp4",
        size: 0,
      },
    };
  }
  return { status: "rendering" };
}

/** Submit → poll → download → persist, with safe retries and soft handoff before serverless cutoff. */
export async function generateAndSaveVideo(
  prompt: string,
  metadata: Record<string, unknown> = {},
  options: GenerateVideoOptions = {},
): Promise<SavedVideoFile> {
  const attempts = 3;
  const runStartedAt = Date.now();
  // Keep total tool wait safely inside Vercel's 300s maxDuration so the SSE
  // stream and LLM wrap-up never collide with a hard serverless kill.
  const serverDeadline = runStartedAt + 235_000;
  let lastError: unknown = null;

  for (let attempt = 0; attempt < attempts; attempt++) {
    let batchId: string | null = null;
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
            mediaEntId: uploaded.mediaEntId,
            imageUrl: uploaded.imageUrl,
            prompt,
          },
          prompt,
        });
        batchId = result.batchId;
      } else {
        const result = await vibesGenerateVideo({
          prompt,
          aspectRatio: options.aspectRatio,
          resolution: options.resolution,
        });
        batchId = result.batchId;
      }

      options.onBatchId?.(batchId);
      options.onPhase?.("rendering");

      let videoUrl: string | null = null;
      let blips = 0;
      let pollCount = 0;
      // Follow the guide: try the recommended long-poll (?timeout=180) first —
      // it returns in ONE request as soon as the video is ready. Some runtimes
      // have a proxy that caps connections (~35s) and returns HTML; in that
      // case fall back to short polls (?timeout=5) with a 5s cadence.
      let useLongPoll = true;
      for (;;) {
        if (Date.now() > serverDeadline) {
          throw new VideoRenderPendingError(batchId, pollCount);
        }
        const pollStartedAt = Date.now();
        let batch: Awaited<ReturnType<typeof vibesPollBatch>>;
        try {
          batch = useLongPoll
            ? await vibesPollBatch(batchId, 180)
            : await vibesPollBatchShort(batchId);
          blips = 0;
          pollCount += 1;
        } catch (error) {
          const text = String(error);
          // HTML/proxy response → switch to short polls and retry immediately.
          if (useLongPoll && /non-JSON|HTML/i.test(text)) {
            useLongPoll = false;
            continue;
          }
          if (++blips >= 6) throw error;
          const remainingMs = 5_000 - (Date.now() - pollStartedAt);
          if (remainingMs > 0) await sleep(remainingMs);
          continue;
        }
        const errMsg = batchErrorMessage(batch);
        if (errMsg) {
          throw new Error(errMsg);
        }
        const readyUrl = batchReadyVideoUrl(batch);
        if (batch.isComplete || readyUrl) {
          if (!readyUrl) throw new Error("Video generation failed: no video URL in the batch");
          videoUrl = readyUrl;
          break;
        }
        options.onPhase?.("rendering");
        // Short polls: sleep the remainder of a 5s cadence, never double wait.
        // Long polls already block until completion, so no sleep needed.
        if (!useLongPoll) {
          const remainingMs = 5_000 - (Date.now() - pollStartedAt);
          if (remainingMs > 0) await sleep(remainingMs);
        }
      }
      if (!videoUrl) throw new Error("Video generation failed: no video URL in the batch");

      options.onPhase?.("finalizing");
      // Immediate display: return the direct CDN URL right away (no server-side
      // download wait). Kick off download + Supabase persistence in the
      // background so the video card appears instantly and the saved copy is
      // ready shortly after. The id is the future storage key so the card's
      // fallback URL resolves once persistence completes.
      const key = `${randomUUID()}.mp4`;
      void persistVideoBytes(videoUrl, key).catch((err) => {
        logger.warning("background video persistence failed", { error: String(err) });
      });
      return {
        id: key,
        url: videoUrl,
        name: `generated-video-${Date.now()}.mp4`,
        type: "video",
        content_type: "video/mp4",
        size: 0,
      };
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
