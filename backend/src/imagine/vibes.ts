/**
 * Vibes gateway client — following the official API guide at
 * https://nelcia.space-z.ai/ (all routes are public; auth is handled
 * server-side by a vibes.ai cookie configured in the gateway's environment).
 *
 * Routes:
 *   GET  /api/vibes/projects            -> list projects (UUIDs)
 *   GET  /api/vibes/media               -> list library images
 *   POST /api/vibes/upload/media        -> multipart upload (image-to-video)
 *   POST /api/vibes/videos/generate     -> text-to-video
 *   POST /api/vibes/videos/animate      -> image-to-video
 *   POST /api/vibes/batches/{id}/poll   -> poll a batch (long-poll via timeout)
 *   GET  /api/vibes/health              -> gateway health
 */
const VIBES_API_BASE = (
  process.env.VIBES_API_BASE_URL || "https://nelcia.space-z.ai"
).replace(/\/+$/, "");

// The guide requires a real project UUID. Default to the known project from
// the guide; override via VIBES_PROJECT_ID if needed.
const VIBES_PROJECT_ID =
  process.env.VIBES_PROJECT_ID?.trim() ||
  "9811afc6-01c8-4443-8eb5-a6507f047475";

// No API key / auth header — the gateway authenticates with its own server-side cookie.
function jsonHeaders(): Record<string, string> {
  return { "content-type": "application/json" };
}

export type VibesAspectRatio = "1:1" | "16:9" | "9:16";
export type VibesResolution = "480p" | "720p";
export type VibesVideoModel = "midjen-short" | "midjen-extend" | "midjen-video-edit";

export interface VibesBatchItem {
  id?: string;
  type?: string;
  isLoading?: boolean;
  /** Per the guide this field holds the .mp4 URL for videos batches. */
  imageUrl?: string | null;
  /** Some gateway versions also expose a dedicated videoUrl field. */
  videoUrl?: string | null;
  thumbnailUrl?: string | null;
  prompt?: string | null;
  error?: string | null;
}

export interface VibesBatch {
  id?: string;
  isComplete: boolean;
  hasError?: boolean;
  needsPolling?: boolean;
  error?: string | null;
  content?: VibesBatchItem[];
}

export interface VibesHealth {
  status?: string;
  user?: string;
}

function normalizeVibesAspectRatio(ratio: VibesAspectRatio | undefined): string {
  return ratio === "9:16" || ratio === "1:1" ? ratio : "16:9";
}

function normalizeVibesResolution(resolution: VibesResolution | undefined): string {
  return resolution === "720p" ? "720p" : "480p";
}

async function postJson(path: string, body: unknown, timeoutMs: number): Promise<any> {
  const res = await fetch(`${VIBES_API_BASE}${path}`, {
    method: "POST",
    headers: jsonHeaders(),
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // A non-JSON body (HTML error/proxy page) — surface a clear error.
    throw new Error(
      `Vibes gateway returned non-JSON (HTTP ${res.status}): ${text.slice(0, 120)}`,
    );
  }
  if (!res.ok) {
    throw new Error(
      `Vibes gateway error (HTTP ${res.status}): ${data?.error || data?.message || text.slice(0, 300)}`,
    );
  }
  return data;
}

/** GET /api/vibes/health — verify the server-side cookie is still valid. */
export async function vibesHealth(): Promise<VibesHealth> {
  const res = await fetch(`${VIBES_API_BASE}/api/vibes/health`, {
    signal: AbortSignal.timeout(15_000),
  });
  return (await res.json()) as VibesHealth;
}

/** GET /api/vibes/projects?limit=10 — list project UUIDs. */
export async function vibesListProjects(): Promise<Array<{ id: string; name?: string }>> {
  const res = await fetch(`${VIBES_API_BASE}/api/vibes/projects?limit=10`, {
    signal: AbortSignal.timeout(15_000),
  });
  const data = (await res.json()) as { projects?: Array<{ id: string; name?: string }> };
  return data.projects ?? [];
}

/** TEXT→VIDEO — poll:false, returns batchId immediately. */
export async function vibesGenerateVideo(input: {
  prompt: string;
  aspectRatio?: VibesAspectRatio;
  resolution?: VibesResolution;
  variations?: number;
  videoModel?: VibesVideoModel;
}): Promise<{ batchId: string }> {
  const data = await postJson(
    "/api/vibes/videos/generate",
    {
      project_id: VIBES_PROJECT_ID,
      prompt: input.prompt.trim(),
      aspect_ratio: normalizeVibesAspectRatio(input.aspectRatio),
      resolution: normalizeVibesResolution(input.resolution),
      variations: Math.min(Math.max(input.variations ?? 1, 1), 4),
      video_model: input.videoModel ?? "midjen-short",
      poll: false,
    },
    60_000,
  );
  if (!data?.batchId) throw new Error("No batchId returned by the video gateway");
  return { batchId: data.batchId };
}

/** Upload a new image (multipart) for image-to-video — Option B of the guide. */
export async function vibesUploadImage(input: {
  bytes: Buffer;
  filename?: string;
  contentType?: string;
}): Promise<{ mediaEntId: string; imageUrl: string }> {
  const filename = input.filename || "input.png";
  const contentType = input.contentType || "image/png";
  const form = new FormData();
  form.append("file", new File([new Uint8Array(input.bytes)], filename, { type: contentType }));
  form.append("filename", filename);
  form.append("project_id", VIBES_PROJECT_ID);

  const res = await fetch(`${VIBES_API_BASE}/api/vibes/upload/media`, {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(60_000),
  });
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    throw new Error(`Vibes upload returned non-JSON (HTTP ${res.status}): ${text.slice(0, 120)}`);
  }
  if (!res.ok || !data?.mediaEntId) {
    throw new Error(
      `Vibes image upload failed (HTTP ${res.status}): ${data?.error || text.slice(0, 200)}`,
    );
  }
  return {
    mediaEntId: data.mediaEntId,
    imageUrl: data.imageUrl ?? "",
  };
}

/**
 * IMAGE→VIDEO — Option B (uploaded image): source_image { mediaEntId, imageUrl }.
 * Option A (library image): batch_id + content_id.
 */
export async function vibesAnimateVideo(input: {
  /** Option B — uploaded image */
  source?: { id?: string; mediaEntId: string; imageUrl: string; prompt?: string };
  /** Option A — image already in the Vibes library */
  batchId?: string;
  contentId?: string;
  prompt?: string;
  variations?: number;
}): Promise<{ batchId: string }> {
  const body: Record<string, unknown> = {
    project_id: VIBES_PROJECT_ID,
    prompt: input.prompt?.trim() || undefined,
    variations: input.variations
      ? Math.min(Math.max(input.variations, 1), 4)
      : undefined,
    poll: false,
  };
  if (input.source) {
    body.source_image = {
      ...(input.source.id ? { id: input.source.id } : {}),
      mediaEntId: input.source.mediaEntId,
      imageUrl: input.source.imageUrl,
      prompt: input.source.prompt ?? "Uploaded image",
    };
  } else if (input.batchId) {
    body.batch_id = input.batchId;
    if (input.contentId) body.content_id = input.contentId;
  } else {
    throw new Error("vibesAnimateVideo requires either source_image or batch_id");
  }
  const data = await postJson("/api/vibes/videos/animate", body, 60_000);
  if (!data?.batchId) throw new Error("No batchId returned by the video gateway");
  return { batchId: data.batchId };
}

/**
 * Poll a batch — EXACTLY as the guide: POST /batches/{id}/poll?timeout=5.
 * A long timeout (180) returns 502 via the load balancer (~107s); poll short
 * and re-poll manually. A batch is truly ready only when isComplete AND
 * content[0].isLoading === false.
 */
export async function vibesPollBatch(batchId: string): Promise<VibesBatch> {
  const data = await postJson(
    `/api/vibes/batches/${encodeURIComponent(batchId)}/poll?timeout=5`,
    {},
    25_000,
  );
  return data as VibesBatch;
}

/** Download the finished video via the gateway's own route (more reliable
 *  than the ephemeral fbcdn URL): GET /media/{itemId}/download?type=video */
export async function vibesDownloadVideo(
  itemId: string,
): Promise<{ bytes: Buffer; contentType: string }> {
  const res = await fetch(
    `${VIBES_API_BASE}/api/vibes/media/${encodeURIComponent(itemId)}/download?type=video`,
    { signal: AbortSignal.timeout(90_000) },
  );
  if (!res.ok) {
    throw new Error(`Vibes video download failed (HTTP ${res.status})`);
  }
  const bytes = Buffer.from(await res.arrayBuffer());
  if (bytes.length < 20_000) throw new Error("The video service returned an empty video");
  return { bytes, contentType: "video/mp4" };
}

/** Download a clip — URLs are ephemeral; validate that it really is an MP4.
 *  Bounded to 2 short attempts: the CDN is often slow/unreachable from the
 *  server (Vercel) even though it works in the user's browser. */
export async function downloadVibesVideo(
  url: string,
): Promise<{ bytes: Buffer; contentType: string }> {
  let res: Response | null = null;
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      res = await fetch(url, {
        headers: { accept: "video/*" },
        redirect: "follow",
        signal: AbortSignal.timeout(20_000),
      });
      break;
    } catch (error) {
      lastError = error;
      if (attempt < 1) await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
  if (!res) throw new Error(`Failed to download the generated video: ${String(lastError)}`);
  if (!res.ok) {
    throw new Error(`Failed to download the generated video (HTTP ${res.status})`);
  }
  const bytes = Buffer.from(await res.arrayBuffer());
  if (bytes.length < 20_000) throw new Error("The video service returned an empty video");
  const head = bytes.subarray(0, 64).toString("latin1");
  if (!head.includes("ftyp")) throw new Error("The video service returned a non-MP4 payload");
  return { bytes, contentType: "video/mp4" };
}
