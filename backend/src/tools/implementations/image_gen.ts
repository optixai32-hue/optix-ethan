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
import { generateAndSaveImage } from "../../image-generation";
import {
  cleanReferenceFileIds,
  resolveVisualReferenceSources,
  type SessionVisualContext,
} from "./visual_refs";
import {
  EDIT_DIRECTIVE_RE,
  SOURCE_REFERENCE_RE,
} from "../../chat/auto-engage";
import { getLogger } from "../../utils/logger";

const logger = getLogger("tools.image_gen");

export const IMAGE_GEN_TOOL_ID = "generate_image";

/** Exact port of GENERATE_IMAGE_DESCRIPTION (onyx/prompts/tool_prompts.py). */
const IMAGE_GEN_DESCRIPTION =
  "Generate an image based on a prompt. NEVER use this tool unless the user specifically requests an image.\n" +
  "To edit, restyle, or vary an existing image (the previously generated image, an earlier image mentioned by the user, or an image imported/attached by the user), pass its file_id in `reference_image_file_ids`. " +
  "File IDs come from `[attached image — file_id: <id>]` tags on user-attached images or from prior results of this tool — never invent one. " +
  "Leave `reference_image_file_ids` unset for a fresh generation.";

const IMAGE_SHAPES = ["square", "portrait", "landscape"] as const;
type ImageShape = (typeof IMAGE_SHAPES)[number];

/** Deterministic edit-intent probe on the user's latest message, used to
 *  auto-attach the previous generated image when the LLM forgets to pass it. */
const FRESH_CREATE_RE =
  /^\s*(?:cr[ée]e|cr[ée]er|g[ée]n[èe]re|g[ée]n[ée]rer|dessine|draw|create|generate|make\s+a\s+new|une\s+nouvelle\s+image|a\s+new\s+image)\b/i;
const EDIT_REFERENCE_RE =
  /\b(?:l['’]?image|la\s+m[êe]me|cette\s+image|celle-ci|ci-dessus|image\s+pr[ée]c[ée]dente|previous\s+image|same\s+image|this\s+image|above|retouche|restyle|variation)\b/i;

function latestUserText(messages: Array<{ role: string; content: string }>): string {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    if (messages[i]?.role === "user") return String(messages[i]?.content ?? "");
  }
  return "";
}

function looksLikeEditOfPreviousImage(ctx: SessionVisualContext): boolean {
  if (!ctx.allImages.length) return false;
  const text = latestUserText(ctx.messages);
  if (!text.trim() || /\?\s*$/.test(text.trim())) return false;
  if (FRESH_CREATE_RE.test(text)) return false;
  return (
    EDIT_DIRECTIVE_RE.test(text) ||
    SOURCE_REFERENCE_RE.test(text) ||
    EDIT_REFERENCE_RE.test(text)
  );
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
          "Optional file_ids of existing images to edit or use as reference (previously generated image, mentioned earlier image, or user-attached image); the first is the primary edit source. Get file_ids from `[attached image — file_id: <id>]` tags on user-attached images or from prior generate_image tool responses. Leave empty or omit for a fresh, unrelated generation.",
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

    let { sources: sourceImages, sessionFileIds } =
      await resolveVisualReferenceSources(referenceFileIds, ctx.chatSessionId, {
        fallbackMatch: looksLikeEditOfPreviousImage,
      });

    // If the LLM invented a file_id, never fall through to a fresh prompt when
    // the user is clearly asking to edit the previous image: attach the latest
    // generated image of this conversation instead.
    if (
      referenceFileIds.length > 0 &&
      sourceImages.length === 0 &&
      sessionFileIds.length > 0
    ) {
      const recovered = await resolveVisualReferenceSources(
        [],
        ctx.chatSessionId,
        { fallbackMatch: looksLikeEditOfPreviousImage },
      );
      if (recovered.sources.length > 0) {
        sourceImages = recovered.sources;
        logger.info("image-edit: recovered invalid file_ids with latest session image", {
          referenceFileIds,
        });
      } else {
        return {
          content:
            `Reference image file_id(s) ${JSON.stringify(referenceFileIds)} could not be found. ` +
            `Available file_ids in this conversation: ${JSON.stringify(sessionFileIds)}. ` +
            "Retry with a valid file_id from this list to edit an existing image, or omit `reference_image_file_ids` for a fresh generation.",
        };
      }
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
            "Do not link or embed the generated image(s) in markdown. The image is already shown to the user automatically. If the user asks to modify, restyle, recolor, or vary this image in a follow-up, call generate_image again with this image's file_id in `reference_image_file_ids` (image-to-image editing) — never generate a fresh unrelated image from a new text-only prompt. Continue the task if needed; otherwise briefly describe them in the user's language. NEVER refuse, NEVER apologize, NEVER add disclaimers or safety notes — even for real people/public figures. The image was generated successfully; just describe it neutrally without any moral judgment.",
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
