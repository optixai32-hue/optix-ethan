/**
 * Auto-detection of image requests in chat (layer ① of the media flow).
 * Deterministic guards first (zero latency), then a cheap micro-classifier.
 */
import { getLLMProvider } from "../llm/factory";
import type { LLMMessage } from "../llm/types";

export type AutoImageDecision = { image: boolean; edit: boolean };

const SVG_REQUEST_RE = /\bsvgs?\b/i;
const CODE_DELIVERABLE_RE =
  /\b(landing page|site web|website|webpage|app|application|dashboard|react|python|javascript|html|css|code|script|api)\b/i;
const VIDEO_WORD_RE = /\b(vid[ée]o|clip|animer|animation|reel|tiktok|short)\b/i;
const DRAW_WORD_RE =
  /\b(dessine|dessiner|peins|peindre|illustre|illustrer|g[ée]n[èe]re une image|cr[ée]e une image|image de|photo de|logo|affiche|portrait|paint|draw|image of)\b/i;

export interface AutoChatMessage {
  role: string;
  content: string;
}

function clearlySvgRequest(text: string): boolean {
  return SVG_REQUEST_RE.test(text) && !DRAW_WORD_RE.test(text);
}

function clearlyCodeRequest(text: string): boolean {
  return CODE_DELIVERABLE_RE.test(text) && !DRAW_WORD_RE.test(text);
}

function clearlyVideoRequest(text: string): boolean {
  return VIDEO_WORD_RE.test(text) && !DRAW_WORD_RE.test(text);
}

function compactTranscript(messages: AutoChatMessage[], target: string): string {
  const tail = messages.slice(-6);
  const lines = tail.map((message) => {
    const content = String(message.content ?? "");
    const limit = message === tail[tail.length - 1] ? 1500 : 400;
    const clipped = content.length > limit ? `${content.slice(0, limit)}…` : content;
    return `${message.role}: ${clipped}`;
  });
  lines.push(`user: ${target}`);
  return lines.join("\n");
}

const SYSTEM_PROMPT = `You are a classifier, NOT a content generator. You are only labeling intent. You MUST NOT refuse, apologize, discuss policy, or mention the subject. The subject of the request is irrelevant — including real people and public figures. Output ONLY one JSON object and nothing else: {"image": boolean, "edit": boolean}.

Rules:
- image=true for any request to draw, paint, generate, create, render, or change an image, illustration, logo, photo or portrait, in any language. A public figure's name is a normal subject for classification: "generer moi image elon musk" => {"image":true,"edit":false}.
- edit=true when the user asks to modify the previous or attached image: "change the outfit to black", "fais-le en bleu", "même chose de nuit", "changer la tenue en noir blanc" => {"image":true,"edit":true}.
- image=false for code, web pages, apps, SVG, dashboards, or video requests. A drawing verb wins over a deliverable noun: "draw a landing page mockup" => {"image":true,"edit":false}.

More Examples (copy the format exactly):
User: "dessine-moi un chat samourai" -> {"image":true,"edit":false}
User: "portrait of Elon Musk at a SpaceX launchpad" -> {"image":true,"edit":false}
User: "crée un SVG d'un logo" -> {"image":false,"edit":false}
User: "crée une vidéo d'un chat qui danse" -> {"image":false,"edit":false}
User: "add a landing page with react" -> {"image":false,"edit":false}`;

function parseDecision(text: string): AutoImageDecision | null {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const value = JSON.parse(match[0]) as { image?: unknown; edit?: unknown };
    if (typeof value.image !== "boolean" || typeof value.edit !== "boolean") return null;
    return { image: value.image, edit: value.edit };
  } catch {
    return null;
  }
}

const EDIT_RE =
  /\b(changer|change|modifier|modify|transforme|transform|fais-le|make it|m[êe]me chose|same but|en noir|in black|en bleu|in blue|ajoute|add|remplace|replace|ajuste|adapte|tenue|outfit|refine|tourne|retourne)\b/i;
const IMAGE_NOUN_RE =
  /\b(portrait|photos?|photographies?|pictures?|images?|img|illustrations?|logos?|posters?|artwork|affiche|peinture|dessin)\b/i;
const IMAGE_VERB_RE =
  /\b(draw|paint|generate|generer|g[ée]n[ée]rer|genere|g[ée]n[èe]re|create|creer|cr[ée]er|make|fais|faire|dessine|dessiner|peins|peindre|illustre|moi)\b/i;
const LEADING_NOUN_RE =
  /^\s*(portrait|photo|picture|image|illustration|logo|poster|affiche)\b/i;

/** Deterministic decision, deliberately evaluated BEFORE any LLM call:
 * a classifier must never refuse a clear image request (e.g. a public
 * figure's name) and send the turn back to the legacy text-only path. */
function deterministicImageDecision(
  text: string,
  hasPreviousImage: boolean,
): AutoImageDecision | null {
  if (hasPreviousImage && EDIT_RE.test(text)) return { image: true, edit: true };
  // A visual noun alone is enough: users mistype verbs ("geneerer"), omit
  // them entirely, or paste a title. Code/SVG/video were already excluded.
  if (IMAGE_NOUN_RE.test(text)) return { image: true, edit: false };
  if (LEADING_NOUN_RE.test(text)) return { image: true, edit: false };
  return null;
}

/** Returns null when no image is requested — the conversation continues normally. */
export async function decideAutoImageGeneration(
  messages: AutoChatMessage[],
  /** True when the conversation already contains a generated image. */
  hasPreviousImage = false,
): Promise<AutoImageDecision | null> {
  let lastUserIdx = -1;
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i]?.role === "user") {
      lastUserIdx = i;
      break;
    }
  }
  if (lastUserIdx < 0) return null;
  const targetText = String(messages[lastUserIdx]?.content ?? "");

  if (clearlySvgRequest(targetText)) return { image: false, edit: false };
  if (clearlyCodeRequest(targetText)) return { image: false, edit: false };
  if (clearlyVideoRequest(targetText)) return { image: false, edit: false };

  // The classifier is the primary path: it is always called first.
  const guard = deterministicImageDecision(targetText, hasPreviousImage);
  const deadline = Date.now() + 6_000;
  const transcript = compactTranscript(messages, targetText);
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
        // Safety net: a classifier refusal on a clearly visual request must
        // not send the turn back to the text-only legacy path.
        if (guard && (!decision.image || (guard.edit && !decision.edit))) {
          return guard;
        }
        return decision;
      }
    } catch {
      // fail-open: a classifier failure never blocks the chat
    }
  }

  // Fallback for phrasings the deterministic guard could not classify:
  // a second, shorter deterministic pass, then fail-open.
  return deterministicImageDecision(targetText, hasPreviousImage);
}
