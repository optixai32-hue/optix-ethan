/**
 * Shared visual-reference helpers for `generate_image` and `generate_video`:
 * resolves prior generated images, user-mentioned images, and user-uploaded
 * images across conversation history into NelthaiImageSource[].
 */

import { resolveImageSources } from "../../image-generation";
import type { NelthaiImageSource } from "../../imagine/nelthai";
import { getChatMessages } from "../../chat/persistence";
import { imageFilesFromPackets, type VisualFileRef } from "../../chat/history_visuals";
import { isEditIterationOn } from "../../chat/auto-engage";
import { getLogger } from "../../utils/logger";

const logger = getLogger("tools.visual_refs");

export interface SessionVisualEntry extends VisualFileRef {
  user_file_id?: string | null;
}

export interface SessionVisualContext {
  /** Chronological (oldest -> newest) images across user attachments & assistant generations. */
  allImages: SessionVisualEntry[];
  /** Images attached directly on the most recent user message. */
  latestUserImages: SessionVisualEntry[];
  /** Conversation messages for directive fallback detection. */
  messages: Array<{ role: string; content: string }>;
}

/** Port of unique_stripped / clean_reference_image_file_ids (images/models.py). */
export function cleanReferenceFileIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    cleaned.push(trimmed);
  }
  return cleaned;
}

export async function loadSessionVisualContext(
  chatSessionId?: string,
): Promise<SessionVisualContext> {
  if (!chatSessionId) {
    return { allImages: [], latestUserImages: [], messages: [] };
  }
  const allImages: SessionVisualEntry[] = [];
  let latestUserImages: SessionVisualEntry[] = [];
  const messages: Array<{ role: string; content: string }> = [];

  try {
    const rows = await getChatMessages(chatSessionId);
    for (const row of rows) {
      messages.push({ role: row.role, content: row.message });
      if (row.role === "user") {
        const attached: SessionVisualEntry[] = (row.files ?? [])
          .filter((f) => f.type === "image" && f.id)
          .map((f) => ({
            type: "image",
            id: f.id,
            url: `/api/chat/file/${encodeURIComponent(f.id)}`,
            name: f.name ?? undefined,
            user_file_id: f.user_file_id ?? null,
          }));
        allImages.push(...attached);
        latestUserImages = attached;
      } else if (row.role === "assistant") {
        const generated = imageFilesFromPackets(row.packets);
        allImages.push(...generated);
      }
    }
  } catch (err) {
    logger.debug("session image lookup failed", { error: String(err) });
  }
  return { allImages, latestUserImages, messages };
}

/**
 * Resolve a single file_id / user_file_id / filename / URL into NelthaiImageSource[].
 * Supports direct URLs/paths, stored `/api/chat/file/<file_id>` keys (including
 * extensionless UUIDs, user_file_ids, and filenames matched against the session),
 * and persisted `image_generation_final` CDN URLs as fallback.
 */
export async function resolveSingleVisualRef(
  ref: string,
  allImages: SessionVisualEntry[],
): Promise<NelthaiImageSource[]> {
  if (
    /^https?:\/\//i.test(ref) ||
    /^data:image\//i.test(ref) ||
    ref.startsWith("/")
  ) {
    return resolveImageSources([ref]);
  }

  const reversed = [...allImages].reverse();
  const matched =
    reversed.find((f) => f.id === ref) ??
    reversed.find((f) => (f.id ? f.id.startsWith(`${ref}.`) : false)) ??
    reversed.find((f) => f.user_file_id === ref) ??
    reversed.find(
      (f) => f.name && f.name.toLowerCase() === ref.toLowerCase(),
    );

  const candidateKeys =
    matched?.id && matched.id !== ref ? [matched.id, ref] : [ref];

  for (const key of candidateKeys) {
    const storedPath = `/api/chat/file/${encodeURIComponent(key)}`;
    const resolved = await resolveImageSources([storedPath]);
    if (resolved.length > 0) return resolved;
  }

  if (matched?.url && !matched.url.startsWith("/api/chat/file/")) {
    return resolveImageSources([matched.url]);
  }
  return [];
}

/**
 * Resolve reference image file_ids into NelthaiImageSource[].
 * When `fileIds` is empty:
 *   - if the current user turn attached image(s), auto-imports them;
 *   - if `fallbackEditMatch` (default: `isEditIterationOn`) matches on a
 *     session with prior images, auto-imports the latest session image.
 */
export async function resolveVisualReferenceSources(
  fileIds: string[],
  chatSessionId?: string,
  opts?: {
    fallbackMatch?: (ctx: SessionVisualContext) => boolean;
  },
): Promise<{
  sources: NelthaiImageSource[];
  sessionFileIds: string[];
}> {
  const ctx = await loadSessionVisualContext(chatSessionId);
  const sessionFileIds = ctx.allImages
    .map((f) => f.id)
    .filter((id): id is string => typeof id === "string" && id.length > 0);

  if (fileIds.length > 0) {
    const sources: NelthaiImageSource[] = [];
    for (const fileId of fileIds) {
      sources.push(...(await resolveSingleVisualRef(fileId, ctx.allImages)));
    }
    return { sources, sessionFileIds };
  }

  if (ctx.latestUserImages.length > 0) {
    const sources: NelthaiImageSource[] = [];
    for (const img of ctx.latestUserImages) {
      if (img.id) {
        sources.push(...(await resolveSingleVisualRef(img.id, ctx.allImages)));
      }
    }
    if (sources.length > 0) {
      return { sources, sessionFileIds };
    }
  }

  const shouldFallback = opts?.fallbackMatch
    ? opts.fallbackMatch(ctx)
    : ctx.allImages.length > 0 &&
      isEditIterationOn(ctx.messages, { attachedImage: true });

  if (shouldFallback && ctx.allImages.length > 0) {
    const latest = ctx.allImages[ctx.allImages.length - 1];
    if (latest?.id) {
      const resolved = await resolveSingleVisualRef(latest.id, ctx.allImages);
      if (resolved.length > 0) {
        return { sources: resolved, sessionFileIds };
      }
    }
  }

  return { sources: [], sessionFileIds };
}
