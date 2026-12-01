/**
 * Auto-detection of video requests in chat (layer ① of the media flow).
 * Deterministic only: no LLM classifier, so no 6-second wait before the chat
 * answers or before a generation job starts.
 */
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
const DRAW_WORD_RE =
  /\b(dessine|dessiner|peins|illustre|portrait|image de|photo de|logo|affiche|paint|draw|image of)\b/i;
const VIDEO_WORD_RE =
  /\b(vid[ée]o|clip|animer|anime|animation|reel|tiktok|short|bouger|bouge)\b/i;

/** Continuation: animating a visual already in the chat. */
const ANIMATE_RE =
  /\b(anime|animer|anime-la|anime le|anime cette|animate|animation|bouge|bouger|move)\b/i;

function latestUserText(messages: AutoChatMessage[]): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i]?.role === "user") return String(messages[i]?.content ?? "");
  }
  return "";
}

/** Deterministic aspect ratio from the phrasing (explicit wins). */
function aspectRatioOf(text: string): "16:9" | "1:1" | "9:16" {
  if (/\b(vertical|verticale|portrait|story|stories|reels?|tiktok|shorts?|9\s*[:x]\s*16)\b/i.test(text)) {
    return "9:16";
  }
  if (/\b(carr[ée]e?|square|1\s*[:x]\s*1)\b/i.test(text)) return "1:1";
  return "16:9";
}

export async function decideAutoVideoGeneration(
  messages: AutoChatMessage[],
  /** True when the conversation already contains a generated image. */
  hasPreviousImage = false,
): Promise<AutoVideoDecision | null> {
  const targetText = latestUserText(messages);
  if (!targetText) return null;

  if (SVG_REQUEST_RE.test(targetText) && !VIDEO_WORD_RE.test(targetText)) {
    return { video: false, animate: false };
  }
  if (CODE_DELIVERABLE_RE.test(targetText) && !VIDEO_WORD_RE.test(targetText)) {
    return { video: false, animate: false };
  }
  // A plain drawing request belongs to the image engine, not here.
  if (DRAW_WORD_RE.test(targetText) && !VIDEO_WORD_RE.test(targetText)) {
    return { video: false, animate: false };
  }

  if (hasPreviousImage && ANIMATE_RE.test(targetText)) {
    return { video: true, animate: true };
  }
  if (VIDEO_WORD_RE.test(targetText)) {
    return { video: true, animate: false, aspectRatio: aspectRatioOf(targetText) };
  }
  return null;
}
