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
  vibesUploadImage,
  type VibesAspectRatio,
  type VibesResolution,
} from "./imagine/vibes";
import { putFile } from "./storage/file_store";
import type { NelthaiImageSource } from "./imagine/nelthai";

export type VideoPhase = "sending" | "rendering" | "finalizing";
export type VideoSourceImage = { bytes: Buffer; contentType?: string; filename?: string };

export interface GenerateVideoOptions {
  aspectRatio?: VibesAspectRatio;
  resolution?: VibesResolution;
  sourceImage?: VideoSourceImage;
  onPhase?: (phase: VideoPhase) => void;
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

/** Submit → poll → download → persist, with up to three safe retries. */
export async function generateAndSaveVideo(
  prompt: string,
  metadata: Record<string, unknown> = {},
  options: GenerateVideoOptions = {},
): Promise<SavedVideoFile> {
  const attempts = 3;
  let lastError: unknown = null;

  for (let attempt = 0; attempt < attempts; attempt++) {
    const startedAt = Date.now();
    try {
      options.onPhase?.("sending");
      let batchId: string;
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
          motion: prompt,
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

      options.onPhase?.("rendering");
      let videoUrl: string | null = null;
      let blips = 0;
      const pollDeadline = Date.now() + 210_000;
      for (;;) {
        if (Date.now() > pollDeadline) {
          throw new Error("Video generation timed out while waiting for rendering");
        }
        const pollStartedAt = Date.now();
        let batch: Awaited<ReturnType<typeof vibesPollBatch>>;
        try {
          batch = await vibesPollBatch(batchId);
          blips = 0;
        } catch (error) {
          if (++blips >= 4) throw error;
          const remainingMs = 5_000 - (Date.now() - pollStartedAt);
          if (remainingMs > 0) await sleep(remainingMs);
          continue;
        }
        if (batch.hasError) {
          throw new Error(batch.error || "Video generation failed");
        }
        if (batch.isComplete) {
          videoUrl = batch.content?.find((item) => item.videoUrl)?.videoUrl ?? null;
          break;
        }
        options.onPhase?.("rendering");
        // vibesPollBatch uses ?timeout=5 server-side long-poll; only sleep the
        // remainder to maintain a clean 5s polling cadence without doubling waits.
        const remainingMs = 5_000 - (Date.now() - pollStartedAt);
        if (remainingMs > 0) await sleep(remainingMs);
      }
      if (!videoUrl) throw new Error("Video generation failed: no video URL in the batch");

      options.onPhase?.("finalizing");
      const video = await downloadVibesVideo(videoUrl);
      const id = randomUUID();
      const key = `${id}.mp4`;
      const name = `generated-video-${Date.now()}.mp4`;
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
    } catch (error) {
      lastError = error;
      // A failure WITHOUT a batch id left no server job; a slow failure may have.
      if (Date.now() - startedAt > 20_000) break;
    }
    if (attempt < attempts - 1) options.onRetry?.(attempt + 1, attempts);
  }

  throw new Error(`Video generation failed: ${String(lastError)}`);
}
