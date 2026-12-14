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
  progress?: { phase?: string; image_urls?: string[] };
  result?: { image_urls?: string[]; error?: string };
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

/** Poll until a terminal state, with a hard deadline so a stuck gateway
 *  job can never consume the whole Vercel function budget. */
export async function waitForNelthaiImages(
  jobId: string,
  options: {
    onPhase?: (phase: NelthaiPhase) => void;
    pollMs?: number;
    timeoutMs?: number;
  } = {},
): Promise<string[]> {
  const pollMs = Math.max(500, options.pollMs ?? 1_500);
  const deadline = Date.now() + (options.timeoutMs ?? 75_000);
  let lastPhase: NelthaiPhase | null = null;
  let consecutiveErrors = 0;
  let waitingSince: number | null = null;

  for (;;) {
    if (Date.now() >= deadline) {
      throw new Error("Image generation timed out while waiting for the image service");
    }
    try {
      const job = await getNelthaiJob(jobId);
      consecutiveErrors = 0;

      const rawPhase = job.progress?.phase?.toLowerCase() ?? "";
      if (rawPhase.includes("wait")) {
        waitingSince ??= Date.now();
        if (Date.now() - waitingSince > 20_000) {
          throw new Error("Image service job is stuck in the queue (waiting)");
        }
      } else {
        waitingSince = null;
      }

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
        if (!urls.length) throw new Error("Image generation failed: no image URL in the job result");
        // Take ONLY the last URL — the final generated image. Nelthai may
        // return earlier placeholder/thinking URLs in result.image_urls;
        // the last one is the real result (image-to-image with source).
        const finalUrl = urls[urls.length - 1];
        if (lastPhase !== "image") options.onPhase?.("image");
        return [finalUrl];
      }
      if (["failed", "error", "cancelled"].includes(job.status ?? "")) {
        throw new Error(`Image generation failed: ${job.result?.error || job.status}`);
      }
    } catch (error) {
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
