/** Direct video generation for the Imagen studio.
 * POST /video/generate { prompt, aspectRatio?, resolution?, variations?, sourceUrl? }
 */
import { Hono } from "hono";
import { z } from "zod";
import {
  generateAndSaveVideos,
  type VideoSourceImage,
} from "../../video-generation";
import type { VibesAspectRatio, VibesResolution } from "../../imagine/vibes";
import { getAuthContext } from "./chat";

const API_BASE_URL = process.env.VERCEL_URL
  ? `https://${process.env.VERCEL_URL}`
  : process.env.NEXT_PUBLIC_APP_URL ?? "https://nelth-ai.vercel.app";

export const videoGenerateRoutes = new Hono();

const schema = z.object({
  prompt: z.string().min(1).max(4000),
  aspectRatio: z.enum(["16:9", "1:1", "9:16"]).optional(),
  resolution: z.enum(["480p", "720p"]).optional(),
  variations: z.number().int().min(1).max(4).optional(),
  sourceUrl: z.string().max(4000).optional(),
});

async function sourceImageFrom(url: string | undefined): Promise<VideoSourceImage | undefined> {
  if (!url) return undefined;
  try {
    if (url.startsWith("data:image/")) {
      const [, meta, base64] = url.match(/^data:([^;,]+);base64,(.*)$/) ?? [];
      if (!meta || !base64) return undefined;
      return {
        bytes: Buffer.from(base64, "base64"),
        contentType: meta,
        filename: `source${meta.includes("webp") ? ".webp" : ".png"}`,
      };
    }
    const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
    if (!res.ok) return undefined;
    const bytes = Buffer.from(await res.arrayBuffer());
    const contentType =
      (res.headers.get("content-type") ?? "image/png").split(";")[0]?.trim() ||
      "image/png";
    return {
      bytes,
      contentType,
      filename: `source${contentType.includes("webp") ? ".webp" : ".png"}`,
    };
  } catch {
    return undefined;
  }
}

videoGenerateRoutes.post("/generate", async (c) => {
  await getAuthContext(c);

  let body: z.infer<typeof schema>;
  try {
    body = schema.parse(await c.req.json());
  } catch (err) {
    return c.json(
      {
        detail: `Invalid video request: ${err instanceof Error ? err.message : String(err)}`,
      },
      400,
    );
  }

  try {
    const files = await generateAndSaveVideos(body.prompt, {}, {
      aspectRatio: body.aspectRatio as VibesAspectRatio | undefined,
      resolution: body.resolution as VibesResolution | undefined,
      variations: body.variations ?? 1,
      sourceImage: await sourceImageFrom(body.sourceUrl),
    });
    const urls = files.map((file) => file.url);
    return c.json({
      url: urls[0] ?? "",
      urls,
      file_id: files[0]?.id ?? "",
      file_ids: files.map((file) => file.id),
    });
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    return c.json({ detail }, 500);
  }
});
