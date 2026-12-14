/**
 * Direct image-edit route used by the in-chat Nano Banana editor.
 *
 * POST /image/edit  { prompt, sourceUrl? } -> { url, file_id }
 *
 * Calls the same image model as the chat tool but returns the result to the
 * caller instead of emitting chat packets, so the editor can keep its own
 * history and stay open.
 */
import { Hono } from "hono";
import { z } from "zod";
import { generateAndSaveImage } from "../../image-generation";
import type { NelthaiImageSource } from "../../imagine/nelthai";
import { getAuthContext } from "./chat";

const API_BASE_URL = process.env.VERCEL_URL
  ? `https://${process.env.VERCEL_URL}`
  : process.env.NEXT_PUBLIC_APP_URL ?? "https://nelth-ai.vercel.app";

export const imageEditRoutes = new Hono();

const editSchema = z.object({
  prompt: z.string().min(1).max(4000),
  sourceUrl: z.string().max(4000).optional(),
});

imageEditRoutes.post("/edit", async (c) => {
  await getAuthContext(c);

  let body: z.infer<typeof editSchema>;
  try {
    body = editSchema.parse(await c.req.json());
  } catch (err) {
    return c.json(
      { detail: `Invalid image edit request: ${err instanceof Error ? err.message : String(err)}` },
      400,
    );
  }

  let sourceImages: NelthaiImageSource[] = [];
  if (body.sourceUrl) {
    if (/^https?:\/\//i.test(body.sourceUrl)) {
      sourceImages = [{ kind: "url", url: body.sourceUrl }];
    } else {
      const match = body.sourceUrl.match(/\/api\/chat\/file\/([^/?#]+)/);
      if (match?.[1]) {
        const key = decodeURIComponent(match[1]);
        try {
          const res = await fetch(
            `${API_BASE_URL}/api/chat/file/${encodeURIComponent(key)}`,
            { signal: AbortSignal.timeout(30_000) },
          );
          if (res.ok) {
            const bytes = Buffer.from(await res.arrayBuffer());
            const contentType =
              (res.headers.get("content-type") ?? "image/png").split(";")[0]?.trim() ||
              "image/png";
            sourceImages = [
              {
                kind: "bytes",
                bytes,
                filename: `source${contentType.includes("webp") ? ".webp" : ".png"}`,
                contentType,
              },
            ];
          }
        } catch {
          // Fall through to text-to-image if the source cannot be read.
        }
      }
    }
  }

  try {
    const file = await generateAndSaveImage(body.prompt, 1, {}, { sourceImages });
    return c.json({ url: file.nelthaiUrl ?? file.url, file_id: file.id });
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    return c.json({ detail }, 500);
  }
});
