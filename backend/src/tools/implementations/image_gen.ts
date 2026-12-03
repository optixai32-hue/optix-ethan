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
import { getChatMessages } from "../../chat/persistence";
import { imageFilesFromPackets } from "../../chat/history_visuals";
import { getLogger } from "../../utils/logger";

const logger = getLogger("tools.image_gen");

export const IMAGE_GEN_TOOL_ID = "generate_image";

/** Exact port of GENERATE_IMAGE_DESCRIPTION (onyx/prompts/tool_prompts.py). */
const IMAGE_GEN_DESCRIPTION =
  "Generate an image based on a prompt. NEVER use this tool unless the user specifically requests an image.\n" +
  "To edit, restyle, or vary an existing image, pass its file_id in `reference_image_file_ids`. " +
  "File IDs come from `[generated image — file_id: <id>]` or `[attached image — file_id: <id>]` tags in the conversation or from prior results of this tool — never invent one. " +
  "Leave `reference_image_file_ids` unset for a fresh generation.";

const IMAGE_SHAPES = ["square", "portrait", "landscape"] as const;
type ImageShape = (typeof IMAGE_SHAPES)[number];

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

/**
 * Resolve reference image file_ids into NelthaiImageSource[].
 * Checks direct URLs/paths first, then `/api/chat/file/<file_id>` (file store),
 * and falls back to persisted `image_generation_final` URLs in the session
 * (needed on ephemeral serverless storage when only the CDN URL survives).
 */
async function resolveReferenceSources(
  fileIds: string[],
  chatSessionId?: string,
) {
  if (fileIds.length === 0) return [];

  let sessionUrlById: Map<string, string> | null = null;
  const lookupSessionUrl = async (fileId: string): Promise<string | null> => {
    if (!chatSessionId) return null;
    if (!sessionUrlById) {
      sessionUrlById = new Map<string, string>();
      try {
        const rows = await getChatMessages(chatSessionId);
        for (const row of rows) {
          if (row.role !== "assistant") continue;
          for (const file of imageFilesFromPackets(row.packets)) {
            if (file.id && file.url) {
              sessionUrlById.set(file.id, file.url);
            }
          }
        }
      } catch (err) {
        logger.debug("session image lookup failed", { error: String(err) });
      }
    }
    return sessionUrlById.get(fileId) ?? null;
  };

  const refs: string[] = [];
  for (const fileId of fileIds) {
    if (
      /^https?:\/\//i.test(fileId) ||
      /^data:image\//i.test(fileId) ||
      fileId.startsWith("/")
    ) {
      refs.push(fileId);
      continue;
    }
    const storedPath = `/api/chat/file/${encodeURIComponent(fileId)}`;
    const resolvedFromStore = await resolveImageSources([storedPath]);
    if (resolvedFromStore.length > 0) {
      refs.push(storedPath);
      continue;
    }
    const sessionUrl = await lookupSessionUrl(fileId);
    if (sessionUrl) {
      refs.push(sessionUrl);
    }
  }

  return resolveImageSources(refs);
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
          "Optional file_ids of existing images to edit or use as reference; the first is the primary edit source. Get file_ids from `[generated image — file_id: <id>]` or `[attached image — file_id: <id>]` tags or from prior generate_image tool responses. Leave empty or omit for a fresh, unrelated generation.",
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

    try {
      ctx.emit?.("image_generation_start", "{}");
    } catch (err) {
      logger.debug("image generation start emit failed", { error: String(err) });
    }

    try {
      const sourceImages = await resolveReferenceSources(
        referenceFileIds,
        ctx.chatSessionId,
      );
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
