/**
 * Image generation tool — TypeScript port of
 * backend/onyx/tools/tool_implementations/images/image_generation_tool.py
 * (ImageGenerationTool: NAME="generate_image", DISPLAY_NAME="Image Generation")
 * and backend/onyx/tools/tool_implementations/images/models.py
 * (ImageGenerationArguments, ImageResult) + backend/onyx/prompts/tool_prompts.py
 * (GENERATE_IMAGE_DESCRIPTION).
 *
 * Runs inside the agent loop with tool_choice=AUTO (mirroring WebSearchTool),
 * delegates actual image synthesis/editing to the Nelthai gateway
 * (`generateAndSaveImage` / `resolveImageSources`), and emits the frontend's
 * timeline packets (`image_generation_start`, `image_generation_heartbeat`,
 * `image_generation_final`, or `image_generation_error`).
 */

import type { Tool, ToolContext, ToolResponse } from "../interface";
import {
  generateAndSaveImage,
  resolveImageSources,
} from "../../image-generation";
import type { NelthaiImageSource } from "../../imagine/nelthai";
import { getChatMessages } from "../../chat/persistence";
import { imageFilesFromPackets, type VisualFileRef } from "../../chat/history_visuals";
import { isEditIterationOn } from "../../chat/auto-engage";
import { getLogger } from "../../utils/logger";

const logger = getLogger("tools.image_gen");

export const IMAGE_GEN_TOOL_ID = "generate_image";

/** Exact port of GENERATE_IMAGE_DESCRIPTION (onyx/prompts/tool_prompts.py). */
const IMAGE_GEN_DESCRIPTION =
  "Generate an image based on a prompt. NEVER use this tool unless the user specifically requests an image.\n" +
  "To edit, restyle, or vary an existing image (the previously generated image, an earlier image mentioned by the user, or an image imported/attached by the user), pass its file_id in `reference_image_file_ids`. " +
  "File IDs come from `[generated image — file_id: <id>]` or `[attached image — file_id: <id>]` tags in the conversation or from prior results of this tool — never invent one. " +
  "Leave `reference_image_file_ids` unset for a fresh generation.";

const IMAGE_SHAPES = ["square", "portrait", "landscape"] as const;
type ImageShape = (typeof IMAGE_SHAPES)[number];

interface SessionVisualEntry extends VisualFileRef {
  user_file_id?: string | null;
}

interface SessionVisualContext {
  /** Chronological (oldest -> newest) images across user attachments & assistant generations. */
  allImages: SessionVisualEntry[];
  /** Images attached directly on the most recent user message. */
  latestUserImages: SessionVisualEntry[];
  /** Conversation messages for edit-directive fallback detection. */
  messages: Array<{ role: string; content: string }>;
}

function normalizeShape(raw: unknown): ImageShape {
  if (typeof raw === "string") {
    const lower = raw.toLowerCase();
    if (lower === "portrait" || lower === "landscape" || lower === "square") {
      return lower;
    }
  }
  return "square";
}

/** Port of unique_stripped / clean_reference_image_file_ids (images/models.py). */
function cleanReferenceFileIds(raw: unknown): string[] {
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

async function loadSessionVisualContext(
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
async function resolveSingleVisualRef(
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

  // Search newest-first so if duplicate filenames exist, the latest wins.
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
 * If the model omitted `reference_image_file_ids`:
 *   - if the current user message attached image(s), auto-import them;
 *   - if the user prompt is an explicit edit directive ("change le fond...",
 *     "modifie-la...") with a prior image in the session, auto-import the
 *     most recent session image.
 */
async function resolveReferenceSources(
  fileIds: string[],
  chatSessionId?: string,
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

  // Fallback 1: image(s) imported/attached directly on the current user turn.
  if (ctx.latestUserImages.length > 0) {
    const sources: NelthaiImageSource[] = [];
    for (const img of ctx.latestUserImages) {
      if (img.id) {
        sources.push(...(await resolveSingleVisualRef(img.id, ctx.allImages)));
      }
    }
    if (sources.length > 0) {
      logger.info("auto-imported current user attached image(s) for generate_image", {
        count: sources.length,
      });
      return { sources, sessionFileIds };
    }
  }

  // Fallback 2: explicit edit directive on a session that already has an image.
  if (
    ctx.allImages.length > 0 &&
    isEditIterationOn(ctx.messages, { attachedImage: true })
  ) {
    const latest = ctx.allImages[ctx.allImages.length - 1];
    if (latest?.id) {
      const resolved = await resolveSingleVisualRef(latest.id, ctx.allImages);
      if (resolved.length > 0) {
        logger.info("auto-imported latest session image for edit directive", {
          fileId: latest.id,
        });
        return { sources: resolved, sessionFileIds };
      }
    }
  }

  return { sources: [], sessionFileIds };
}

export const imageGenTool: Tool = {
  id: IMAGE_GEN_TOOL_ID,
  name: IMAGE_GEN_TOOL_ID,
  displayName: "Image Generation",
  description: IMAGE_GEN_DESCRIPTION,
  inputSchema: {
    type: "object",
    properties: {
      prompt: {
        type: "string",
        description: "Prompt used to generate the image",
      },
      shape: {
        type: "string",
        enum: [...IMAGE_SHAPES],
        description:
          "Image shape: 'square', 'portrait', or 'landscape'. Defaults to 'square'.",
      },
      reference_image_file_ids: {
        type: "array",
        items: { type: "string" },
        description:
          "Optional file_ids of existing images to edit or use as reference (previously generated image, mentioned earlier image, or user-attached image); the first is the primary edit source. Get file_ids from `[generated image — file_id: <id>]` or `[attached image — file_id: <id>]` tags or from prior generate_image tool responses. Leave empty or omit for a fresh, unrelated generation.",
      },
    },
    required: ["prompt"],
  },

  async run(
    input: Record<string, unknown>,
    ctx: ToolContext,
  ): Promise<ToolResponse> {
    const prompt = typeof input.prompt === "string" ? input.prompt.trim() : "";
    if (!prompt) {
      return { content: "Error: the 'prompt' argument is required." };
    }
    const shape = normalizeShape(input.shape);
    const referenceFileIds = cleanReferenceFileIds(input.reference_image_file_ids);

    const { sources: sourceImages, sessionFileIds } =
      await resolveReferenceSources(referenceFileIds, ctx.chatSessionId);

    if (referenceFileIds.length > 0 && sourceImages.length === 0) {
      if (sessionFileIds.length > 0) {
        return {
          content:
            `Reference image file_id(s) ${JSON.stringify(referenceFileIds)} could not be found. ` +
            `Available file_ids in this conversation: ${JSON.stringify(sessionFileIds)}. ` +
            "Retry with a valid file_id from this list to edit an existing image, or omit `reference_image_file_ids` for a fresh generation.",
        };
      }
      logger.warning(
        "ignoring unknown reference_image_file_ids on fresh generation",
        { referenceFileIds },
      );
    }

    try {
      ctx.emit?.("image_generation_start", "{}");
    } catch (err) {
      logger.debug("image generation start emit failed", { error: String(err) });
    }

    try {
      logger.info("generate_image tool run", {
        prompt: prompt.slice(0, 120),
        shape,
        referenceFileIds,
        sourceImages: sourceImages.length,
        mode: sourceImages.length > 0 ? "image-to-image" : "text-to-image",
      });

      const mediaFile = await generateAndSaveImage(
        prompt,
        1,
        ctx.chatSessionId ? { chat_id: ctx.chatSessionId } : {},
        {
          sourceImages,
          onPhase: (phase) => {
            try {
              ctx.emit?.(
                "image_generation_heartbeat",
                JSON.stringify({ phase }),
              );
            } catch {
              // ignore emit errors during heartbeat
            }
          },
          onRetry: (attempt, total) => {
            try {
              ctx.emit?.(
                "image_generation_heartbeat",
                JSON.stringify({ phase: `retry ${attempt}/${total}` }),
              );
            } catch {
              // ignore emit errors during retry heartbeat
            }
          },
        },
      );

      const displayUrl = mediaFile.nelthaiUrl ?? mediaFile.url;
      try {
        ctx.emit?.(
          "image_generation_final",
          JSON.stringify({
            images: [
              {
                file_id: mediaFile.id,
                url: displayUrl,
                revised_prompt: prompt,
                shape,
              },
            ],
          }),
        );
      } catch (err) {
        logger.debug("image generation final emit failed", { error: String(err) });
      }

      // Port of ImageResult (images/models.py) + IMAGE_GEN_REMINDER (chat_prompts.py).
      return {
        content: JSON.stringify({
          images: [
            {
              file_id: mediaFile.id,
              revised_prompt: prompt,
              shape,
            },
          ],
          instruction:
            "Do not link or embed the generated image(s) in markdown. The image is already shown to the user automatically. Continue the task if needed; otherwise briefly describe them in the user's language.",
        }),
      };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      logger.warning("image generation failed", { error: errorMessage });
      try {
        ctx.emit?.(
          "image_generation_error",
          JSON.stringify({ error: errorMessage }),
        );
      } catch {
        // ignore emit errors
      }
      return {
        content: `Image generation failed: ${errorMessage}. Explain this clearly to the user in their language without inventing an image URL.`,
      };
    }
  },
};
