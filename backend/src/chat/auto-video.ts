/**
 * Auto-detection of video requests in chat (layer ① of the media flow).
 */
import { getLLMProvider } from "../llm/factory";
import type { LLMMessage } from "../llm/types";
import type { AutoChatMessage } from "./auto-image";

export type AutoVideoDecision = {
  video: boolean;
  /** "anime cette image" → image→video. */
  animate: boolean;
  aspectRatio?: "16:9" | "1:1" | "9:16";
};

const SVG_REQUEST_RE = /\bsvgs?\b/i;
const CODE_DELIVERABLE_RE =
  /\b(landing page|site web|website|webpage|app|application|dashboard|react|python|javascript|html|css|code|script|api)\b/i;
const VIDEO_WORD_RE = /\b(vid[ée]o|clip|animer|anime|animation|reel|tiktok|short)\b/i;
const DRAW_WORD_RE =
  /\b(dessine|dessiner|peins|peindre|illustre|illustrer|image de|photo de|logo|affiche|portrait|paint|draw|image of)\b/i;

function clearlySvgRequest(text: string): boolean {
  return SVG_REQUEST_RE.test(text) && !VIDEO_WORD_RE.test(text);
}

function clearlyCodeRequest(text: string): boolean {
  return CODE_DELIVERABLE_RE.test(text) && !VIDEO_WORD_RE.test(text);
}

function clearlyImageRequest(text: string): boolean {
  return DRAW_WORD_RE.test(text) && !VIDEO_WORD_RE.test(text);
}

const SYSTEM_PROMPT = `You classify the last user message in a chat. Answer with strict JSON only: {"video": boolean, "animate": boolean, "aspectRatio": "16:9" | "1:1" | "9:16"}.
video = true only when the user asks to create or animate a video/clip/reel.
animate = true only when an existing image should be animated ("anime cette image").
aspectRatio is chosen from the content: 9:16 for vertical/portrait/story/TikTok, 1:1 for a centered subject/product/loop, 16:9 by default for landscape/cinema.
Never set video=true for code, web pages, SVG, or a plain image request.`;

function parseDecision(text: string): AutoVideoDecision | null {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const value = JSON.parse(match[0]) as {
      video?: unknown;
      animate?: unknown;
      aspectRatio?: unknown;
    };
    if (typeof value.video !== "boolean" || typeof value.animate !== "boolean") return null;
    const ratio =
      value.aspectRatio === "9:16" || value.aspectRatio === "1:1" || value.aspectRatio === "16:9"
        ? value.aspectRatio
        : undefined;
    return { video: value.video, animate: value.animate, aspectRatio: ratio };
  } catch {
    return null;
  }
}

const ANIMATE_RE =
  /\b(anime|animer|anime-la|anime le|anime cette|animate|animation|bouge|bouger|move)\b/i;

/** Continuation path (layer ② SOURCE 2): animating an image already in the
 * chat is always an image→video job, even if the classifier misses it. */
function deterministicVideoDecision(
  text: string,
  hasPreviousImage: boolean,
): AutoVideoDecision | null {
  if (hasPreviousImage && ANIMATE_RE.test(text)) {
    return { video: true, animate: true };
  }
  return null;
}

export async function decideAutoVideoGeneration(
  messages: AutoChatMessage[],
  /** True when the conversation already contains a generated image. */
  hasPreviousImage = false,
): Promise<AutoVideoDecision | null> {
  let lastUserIdx = -1;
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i]?.role === "user") {
      lastUserIdx = i;
      break;
    }
  }
  if (lastUserIdx < 0) return null;
  const targetText = String(messages[lastUserIdx]?.content ?? "");

  if (clearlySvgRequest(targetText)) return { video: false, animate: false };
  if (clearlyCodeRequest(targetText)) return { video: false, animate: false };
  if (clearlyImageRequest(targetText)) return { video: false, animate: false };

  const guard = deterministicVideoDecision(targetText, hasPreviousImage);
  const tail = messages.slice(-6);
  const transcript = tail
    .map((message) => {
      const content = String(message.content ?? "");
      const limit = message === tail[tail.length - 1] ? 1500 : 400;
      return `${message.role}: ${content.length > limit ? `${content.slice(0, limit)}…` : content}`;
    })
    .concat(`user: ${targetText}`)
    .join("\n");

  const deadline = Date.now() + 6_000;
  for (let attempt = 0; attempt < 3; attempt++) {
    const remaining = deadline - Date.now();
    if (remaining < 1_200) break;
    try {
      const provider = await getLLMProvider();
      const response: LLMMessage = await provider.complete(
        [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: transcript },
        ],
        {
          temperature: 0,
          maxTokens: 100,
          signal: AbortSignal.timeout(Math.min(remaining, 5_000)),
        },
      );
      const decision = parseDecision(response.content ?? "");
      if (decision) {
        if (guard && (!decision.video || (guard.animate && !decision.animate))) {
          return guard;
        }
        return decision;
      }
    } catch {
      // fail-open
    }
  }
  return guard;
}
