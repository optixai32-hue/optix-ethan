/**
 * Nelthai / Meta AI gateway client — async jobs + polling.
 * Port of the TypeScript gateway layer for in-chat image generation.
 */
const NELTHAI_API_BASE = (
  process.env.NELTHAI_API_BASE_URL || "https://nelthai.space-z.ai"
).replace(/\/+$/, "");

export type NelthaiPhase = "sending" | "generating" | "image";

export type NelthaiImageSource =
  | { kind: "url"; url: string }
  | { kind: "bytes"; bytes: Buffer; filename: string; contentType: string };

interface NelthaiJob {
  status?: string;
  progress?: { phase?: string; image_urls?: string[]; text?: string; [key: string]: unknown };
  result?: {
    image_urls?: string[];
    error?: string;
    text?: string;
    response?: string;
    content?: string;
    message?: string;
    [key: string]: unknown;
  };
}

/** Extract the model's text answer when a job produced no image. The gateway
 *  uses different field names across versions, so check known text keys first,
 *  then walk the whole job for the first meaningful prose string. */
export function textResponseOf(job: NelthaiJob): string {
  const TEXT_KEYS = /^(text|response|content|message|answer|output|reply|caption|description|error|prompt_text)$/i;
  const looksLikeText = (value: unknown): value is string => {
    if (typeof value !== "string") return false;
    const trimmed = value.trim();
    return (
      trimmed.length > 12 &&
      !/^https?:\/\//i.test(trimmed) &&
      !/^(ok|done|success|true|false|null)$/i.test(trimmed) &&
      !/^[0-9a-f-]{16,}$/i.test(trimmed) && // ids / uuids
      !/^\d{4}-\d{2}-\d{2}T/.test(trimmed) && // timestamps
      /[a-zA-ZÀ-ÿ]{4,}/.test(trimmed) // real prose, not a raw code
    );
  };

  // 1. Known text keys anywhere in the job (result, progress, top-level).
  const findByKey = (value: unknown, depth: number): string => {
    if (depth > 4 || value == null) return "";
    if (Array.isArray(value)) {
      for (const item of value.slice(0, 8)) {
        const found = findByKey(item, depth + 1);
        if (found) return found;
      }
    } else if (typeof value === "object") {
      const record = value as Record<string, unknown>;
      for (const [key, nested] of Object.entries(record)) {
        if (TEXT_KEYS.test(key) && looksLikeText(nested)) {
          return String(nested).trim().slice(0, 800);
        }
      }
      for (const nested of Object.values(record).slice(0, 16)) {
        const found = findByKey(nested, depth + 1);
        if (found) return found;
      }
    }
    return "";
  };
  const byKey = findByKey(job, 0);
  if (byKey) return byKey;

  // 2. Fallback: first prose string in result / progress / job.
  const findProse = (value: unknown, depth: number): string => {
    if (depth > 3 || value == null) return "";
    if (looksLikeText(value)) return String(value).trim().slice(0, 800);
    if (Array.isArray(value)) {
      for (const item of value.slice(0, 5)) {
        const found = findProse(item, depth + 1);
        if (found) return found;
      }
    } else if (typeof value === "object") {
      for (const nested of Object.values(value as Record<string, unknown>).slice(0, 12)) {
        const found = findProse(nested, depth + 1);
        if (found) return found;
      }
    }
    return "";
  };
  return findProse(job.result, 0) || findProse(job.progress, 0) || findProse(job, 0);
}

async function parseError(res: Response, fallback: string): Promise<string> {
  try {
    const text = await res.text();
    if (!text) return fallback;
    try {
      const body = JSON.parse(text) as { error?: string; detail?: string; message?: string };
      return body.error || body.detail || body.message || text.slice(0, 300);
    } catch {
      return text.slice(0, 300);
    }
  } catch {
    return fallback;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** The job finished but the model answered with text instead of an image.
 *  Fatal for THIS job: the caller must submit a fresh one, not keep polling
 *  the same dead job (which is what left the UI stuck at 99%). */
export class NelthaiTextOnlyError extends Error {
  readonly text: string;
  constructor(jobId: string, text: string) {
    super(`Image job ${jobId} returned no image (text-only result)`);
    this.name = "NelthaiTextOnlyError";
    this.text = text;
  }
}

function normalizePhase(phase: string | undefined): NelthaiPhase | null {
  if (!phase) return null;
  const value = phase.toLowerCase();
  if (value.includes("send")) return "sending";
  if (value.includes("image") || value.includes("done") || value.includes("complete")) return "image";
  return "generating";
}

function imageUrlsOf(job: NelthaiJob): string[] {
  const urls = [...(job.result?.image_urls ?? []), ...(job.progress?.image_urls ?? [])];
  return urls.filter((url) => /^https?:\/\//i.test(url));
}

function resultImageUrls(job: NelthaiJob): string[] {
  return (job.result?.image_urls ?? []).filter((url) => /^https?:\/\//i.test(url));
}

function progressImageUrls(job: NelthaiJob): string[] {
  return (job.progress?.image_urls ?? []).filter((url) => /^https?:\/\//i.test(url));
}

/** TEXT→IMAGE: submit the async job. */
export async function submitNelthaiTextToImage(prompt: string): Promise<string> {
  const res = await fetch(`${NELTHAI_API_BASE}/api/metaai/image/async`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ prompt: prompt.trim(), mode: "instant" }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) {
    throw new Error(`Nelthai submit failed: ${await parseError(res, `HTTP ${res.status}`)}`);
  }
  const body = (await res.json()) as { job_id?: string };
  if (!body?.job_id) throw new Error("Nelthai submit failed: no job_id in response");
  return body.job_id;
}

/** IMAGE→IMAGE: multipart only (the endpoint rejects JSON). */
export async function submitNelthaiImageToImage(
  prompt: string,
  sources: NelthaiImageSource[],
): Promise<string> {
  const usable = (sources ?? []).filter(
    (source) =>
      source &&
      ((source.kind === "url" && /^https?:\/\//i.test(source.url)) ||
        (source.kind === "bytes" && source.bytes?.length)),
  );
  if (!usable.length) {
    throw new Error("Image-to-image requires at least one image (URL or file)");
  }

  const form = new FormData();
  form.append("prompt", prompt.trim());
  for (const source of usable) {
    if (source.kind === "url") {
      form.append("image_url", source.url);
    } else {
      form.append(
        "file",
        new File([new Uint8Array(source.bytes)], source.filename || "input.png", {
          type: source.contentType || "image/png",
        }),
      );
    }
  }
  form.append("mode", "instant");

  const res = await fetch(`${NELTHAI_API_BASE}/api/metaai/image-to-image/async`, {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) {
    throw new Error(`Nelthai submit failed: ${await parseError(res, `HTTP ${res.status}`)}`);
  }
  const body = (await res.json()) as { job_id?: string };
  if (!body?.job_id) throw new Error("Nelthai submit failed: no job_id in response");
  return body.job_id;
}

async function getNelthaiJob(jobId: string): Promise<NelthaiJob> {
  const res = await fetch(
    `${NELTHAI_API_BASE}/api/metaai/jobs/${encodeURIComponent(jobId)}`,
    { signal: AbortSignal.timeout(30_000) },
  );
  if (!res.ok) {
    throw new Error(`Nelthai job poll failed: ${await parseError(res, `HTTP ${res.status}`)}`);
  }
  return (await res.json()) as NelthaiJob;
}

/** Poll until a terminal state. A text-only (image-less) result and a job
 *  that never finishes both fail fast so the caller can submit a fresh job. */
export async function waitForNelthaiImages(
  jobId: string,
  options: {
    onPhase?: (phase: NelthaiPhase) => void;
    pollMs?: number;
    timeoutMs?: number;
  } = {},
): Promise<string[]> {
  const pollMs = Math.max(500, options.pollMs ?? 1_500);
  const deadline = Date.now() + Math.max(options.timeoutMs ?? 150_000, pollMs);
  let lastPhase: NelthaiPhase | null = null;
  let consecutiveErrors = 0;

  for (;;) {
    if (Date.now() > deadline) {
      throw new Error(`Image job ${jobId} timed out before producing an image`);
    }
    try {
      const job = await getNelthaiJob(jobId);
      consecutiveErrors = 0;

      const phase = normalizePhase(job.progress?.phase);
      if (phase && phase !== lastPhase) {
        lastPhase = phase;
        options.onPhase?.(phase);
      }

      if (
        phase === "image" &&
        progressImageUrls(job).length > 0
      ) {
        return progressImageUrls(job);
      }

      if (["done", "completed", "succeeded"].includes(job.status ?? "")) {
        const urls = resultImageUrls(job);
        if (!urls.length) throw new NelthaiTextOnlyError(jobId, textResponseOf(job));
        // Return ALL result URLs — each is a distinct variation for text-to-image.
        // For image-to-image, the first branch (phase === "image" with progress
        // URLs) already returned the single final URL earlier. If we reach here
        // for image-to-image it's an edge case; prefer keeping every variation
        // over silently dropping to a single image.
        if (lastPhase !== "image") options.onPhase?.("image");
        return urls;
      }
      if (["failed", "error", "cancelled"].includes(job.status ?? "")) {
        throw new Error(`Image generation failed: ${job.result?.error || job.status}`);
      }
    } catch (error) {
      // A text-only answer (or a timeout) is a real result, not a blip — fail
      // immediately so the caller can submit a fresh job instead of stalling.
      if (error instanceof NelthaiTextOnlyError) throw error;
      // Five consecutive polling blips mean the gateway is gone; isolated 5xx are tolerated.
      if (++consecutiveErrors >= 5) throw error;
    }
    await sleep(pollMs);
  }
}

/** Download a generated image — CDN URLs expire quickly. */
export async function downloadNelthaiImage(
  url: string,
): Promise<{ bytes: Buffer; contentType: string }> {
  const res = await fetch(url, {
    headers: { accept: "image/*" },
    redirect: "follow",
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) {
    throw new Error(`Failed to download the generated image (HTTP ${res.status})`);
  }
  const bytes = Buffer.from(await res.arrayBuffer());
  if (bytes.length < 1024) throw new Error("The image service returned an empty image");
  const contentType = (res.headers.get("content-type") || "").split(";")[0].trim();
  return {
    bytes,
    contentType: contentType.startsWith("image/") ? contentType : "image/png",
  };
}
