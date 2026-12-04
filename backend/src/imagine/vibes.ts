/**
 * Vibes gateway client — async video batches + polling.
 * Port of the TypeScript gateway layer for in-chat video generation.
 */
const VIBES_API_BASE = (
  process.env.VIBES_API_BASE_URL || "https://nelcia.space-z.ai"
).replace(/\/+$/, "");

const VIBES_PROJECT_ID =
  process.env.VIBES_PROJECT_ID || "nelth-ia-chat";

// The Vibes gateway requires a logged-in session. Server-side fetches carry
// no browser cookie, so the session must be supplied explicitly.
const VIBES_TOKEN =
  process.env.VIBES_API_KEY || process.env.VIBES_SESSION_TOKEN || "";
const VIBES_COOKIE = process.env.VIBES_COOKIE || "";

function vibesHeaders(json = true): Record<string, string> {
  return {
    ...(json ? { "content-type": "application/json" } : {}),
    ...(VIBES_TOKEN ? { Authorization: `Bearer ${VIBES_TOKEN}` } : {}),
    ...(VIBES_COOKIE ? { cookie: VIBES_COOKIE } : {}),
  };
}

export type VibesAspectRatio = "1:1" | "16:9" | "9:16";
export type VibesResolution = "480p" | "720p";

export interface VibesBatchItem {
  id?: string;
  isLoading?: boolean;
  videoUrl?: string | null;
  imageUrl?: string | null;
  thumbnailUrl?: string | null;
  error?: string | null;
}

export interface VibesBatch {
  id?: string;
  isComplete: boolean;
  hasError: boolean;
  needsPolling?: boolean;
  error?: string | null;
  content?: VibesBatchItem[];
}

function normalizeVibesAspectRatio(ratio: VibesAspectRatio | undefined): string {
  return ratio === "9:16" || ratio === "1:1" ? ratio : "16:9";
}

function normalizeVibesResolution(resolution: VibesResolution | undefined): string {
  return resolution === "720p" ? "720p" : "480p";
}

async function vibesFetch(path: string, body: unknown, timeoutMs: number): Promise<any> {
  const res = await fetch(`${VIBES_API_BASE}${path}`, {
    method: "POST",
    headers: vibesHeaders(),
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    throw new Error(
      `Vibes gateway error (HTTP ${res.status}): ${data?.error || data?.message || text.slice(0, 300)}`,
    );
  }
  return data;
}

/** TEXT→VIDEO. Our own poller drives the batch to completion. */
export async function vibesGenerateVideo(input: {
  prompt: string;
  aspectRatio?: VibesAspectRatio;
  resolution?: VibesResolution;
  variations?: number;
}): Promise<{ batchId: string }> {
  const data = await vibesFetch(
    "/api/vibes/videos/generate",
    {
      project_id: VIBES_PROJECT_ID,
      prompt: input.prompt.trim(),
      aspect_ratio: normalizeVibesAspectRatio(input.aspectRatio),
      resolution: normalizeVibesResolution(input.resolution),
      variations: Math.min(Math.max(input.variations ?? 1, 1), 4),
      poll: false,
    },
    60_000, // cold start observed ~20-25 s
  );
  if (!data?.batchId) throw new Error("No batchId returned by the video gateway");
  return { batchId: data.batchId };
}

/**
 * Upload the source image: the animate endpoint resolves
 * source_image.mediaEntId against this media store, so a bare URL fails
 * with MEDIA_GONE.
 */
export async function vibesUploadImage(input: {
  bytes: Buffer;
  filename?: string;
  contentType?: string;
}): Promise<{ mediaEntId: string; imageUrl: string }> {
  const filename = input.filename || "input.png";
  const contentType = input.contentType || "image/png";

  // 1. Multipart form upload to /api/vibes/upload/media
  const form = new FormData();
  form.append(
    "file",
    new File([new Uint8Array(input.bytes)], filename, { type: contentType }),
  );
  form.append("filename", filename);
  form.append("project_id", VIBES_PROJECT_ID);

  const multipartRes = await fetch(`${VIBES_API_BASE}/api/vibes/upload/media`, {
    method: "POST",
    headers: vibesHeaders(false),
    body: form,
    signal: AbortSignal.timeout(60_000),
  });
  const multipartText = await multipartRes.text();
  let multipartData: any = null;
  try {
    multipartData = multipartText ? JSON.parse(multipartText) : null;
  } catch {
    multipartData = null;
  }
  if (multipartRes.ok && multipartData?.mediaEntId) {
    return {
      mediaEntId: multipartData.mediaEntId,
      imageUrl: multipartData.imageUrl ?? "",
    };
  }

  // 2. Fallback: JSON base64 upload (used by newer Vibes client builds).
  const dataUri = `data:${contentType};base64,${input.bytes.toString("base64")}`;
  for (const path of ["/api/vibes/upload/media", "/api/vibes/upload/image"]) {
    const jsonRes = await fetch(`${VIBES_API_BASE}${path}`, {
      method: "POST",
      headers: vibesHeaders(true),
      body: JSON.stringify({
        image_base64: dataUri,
        filename,
        project_id: VIBES_PROJECT_ID,
      }),
      signal: AbortSignal.timeout(60_000),
    });
    const text = await jsonRes.text();
    let data: any = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }
    if (jsonRes.ok && data?.mediaEntId) {
      return { mediaEntId: data.mediaEntId, imageUrl: data.imageUrl ?? "" };
    }
  }

  throw new Error(
    `Vibes image upload failed (HTTP ${multipartRes.status}): ${multipartData?.error || multipartText.slice(0, 200)}`,
  );
}

/** IMAGE→VIDEO (animate). */
export async function vibesAnimateVideo(input: {
  source: { mediaEntId: string; imageUrl: string; prompt?: string };
  motion?: string;
}): Promise<{ batchId: string }> {
  const data = await vibesFetch(
    "/api/vibes/videos/animate",
    {
      project_id: VIBES_PROJECT_ID,
      prompt: (input.motion || "").trim() || undefined,
      poll: false,
      source_image: {
        id: input.source.mediaEntId,
        imageUrl: input.source.imageUrl,
        mediaEntId: input.source.mediaEntId,
        prompt: input.source.prompt ?? "Uploaded image",
      },
    },
    60_000,
  );
  if (!data?.batchId) throw new Error("No batchId returned by the video gateway");
  return { batchId: data.batchId };
}

/** Poll a batch — the gateway requires POST (GET returns 405).
 *  A short timeout (1 s) yields faster round-trips (~5 s) than the default
 *  long-poll (5 s → ~9-10 s), so the renderer completes sooner overall. */
export async function vibesPollBatch(batchId: string): Promise<VibesBatch> {
  return vibesFetch(
    `/api/vibes/batches/${encodeURIComponent(batchId)}/poll?timeout=1`,
    {},
    15_000,
  );
}

/** Download a clip — URLs are ephemeral; validate that it really is an MP4.
 *  Bounded to 2 short attempts: the CDN is often slow/unreachable from the
 *  server (Vercel) even though it works in the user's browser. A long retry
 *  loop here was the source of multi-minute "slow video generation". */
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
