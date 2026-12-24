/**
 * Direct image generation/edit route used by the Imagen studio.
 *
 * POST /image/edit  { prompt, sourceUrls?: string[], count?: number }
 *   -> { url, file_id, urls, file_ids }
 */
import { Hono } from "hono";
import { z } from "zod";
import { generateAndSaveImages, ImageAgentReplyError } from "../../image-generation";
import type { NelthaiImageSource } from "../../imagine/nelthai";
import { getAuthContext } from "./chat";

const API_BASE_URL = process.env.VERCEL_URL
  ? `https://${process.env.VERCEL_URL}`
  : process.env.NEXT_PUBLIC_APP_URL ?? "https://nelth-ai.vercel.app";

export const imageEditRoutes = new Hono();

const editSchema = z.object({
  prompt: z.string().min(1).max(4000),
  // Imported images from the Images studio are sent as data URLs.
  sourceUrl: z.string().max(25_000_000).optional(),
  sourceUrls: z.array(z.string().max(25_000_000)).max(8).optional(),
  count: z.number().int().min(1).max(4).optional(),
  aspectRatio: z.string().max(16).optional(),
});

async function toSource(url: string): Promise<NelthaiImageSource | null> {
  if (/^data:image\/[^;,]+;base64,/i.test(url)) {
    const match = /^data:([^;,]+);base64,(.*)$/i.exec(url);
    if (!match?.[1] || !match[2]) return null;
    return {
      kind: "bytes",
      bytes: Buffer.from(match[2], "base64"),
      filename: `source${match[1].includes("webp") ? ".webp" : ".png"}`,
      contentType: match[1],
    };
  }
  if (/^https?:\/\//i.test(url)) return { kind: "url", url };
  const match = url.match(/\/api\/chat\/file\/([^/?#]+)/);
  if (!match?.[1]) return null;
  const key = decodeURIComponent(match[1]);
  try {
    const res = await fetch(
      `${API_BASE_URL}/api/chat/file/${encodeURIComponent(key)}`,
      { signal: AbortSignal.timeout(30_000) },
    );
    if (!res.ok) return null;
    const bytes = Buffer.from(await res.arrayBuffer());
    const contentType =
      (res.headers.get("content-type") ?? "image/png").split(";")[0]?.trim() ||
      "image/png";
    return {
      kind: "bytes",
      bytes,
      filename: `source${contentType.includes("webp") ? ".webp" : ".png"}`,
      contentType,
    };
  } catch {
    return null;
  }
}

imageEditRoutes.post("/edit", async (c) => {
  await getAuthContext(c);

  let body: z.infer<typeof editSchema>;
  try {
    body = editSchema.parse(await c.req.json());
  } catch (err) {
    return c.json(
      {
        detail: `Invalid image edit request: ${err instanceof Error ? err.message : String(err)}`,
      },
      400,
    );
  }

  const urls = [...(body.sourceUrls ?? []), ...(body.sourceUrl ? [body.sourceUrl] : [])]
    .slice(0, 8);
  const sourceImages = (
    await Promise.all(urls.map(toSource))
  ).filter((s): s is NelthaiImageSource => s !== null);

  try {
    const files = await generateAndSaveImages(
      body.prompt,
      body.count ?? 1,
      {},
      { sourceImages, aspectRatio: body.aspectRatio },
    );
    const urlsOut = files.map((file) => file.nelthaiUrl ?? file.url);
    return c.json({
      url: urlsOut[0] ?? "",
      urls: urlsOut,
      file_id: files[0]?.id ?? "",
      file_ids: files.map((file) => file.id),
    });
  } catch (err) {
    // The image model kept replying in text: return the live AI agent's
    // discussion instead of a bare generation error.
    if (err instanceof ImageAgentReplyError) {
      return c.json({ reply: err.reply, urls: [], detail: err.reply });
    }
    const detail = err instanceof Error ? err.message : String(err);
    return c.json({ detail }, 500);
  }
});
