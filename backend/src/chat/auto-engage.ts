/**
 * Deterministic continuation probes (fr/en) — port of auto-engage.ts.
 * No LLM call: decides whether the turn is an edit/animate iteration and
 * whether the visual is referenced as the user's own.
 */

/** Concrete visual nouns a derivation source can be. */
const SOURCE_VISUAL_NOUN =
  "(?:logos?|images?|photos?|photographie?s?|dessins?|illustrations?|avatars?|visuels?|ic[ôo]nes?|icones?|icons?|pictures?|artworks?|cr[ée]ations?|miniatures?|banni[èe]res?)";

const DETERMINER =
  "(?:(?:mon|ma|mes|ton|ta|tes|son|sa|ses|notre|votre|ce|cet|cette|ces|le|la|les|un|une|l['’ ]?|the|my|our|your|this|that|these|those|his|her|their)\\s*)?";

/** Derivation preposition + (optional determiner) + visual noun. */
export const SOURCE_REFERENCE_RE = new RegExp(
  [
    `(?:^|[\\s(])[àa][\\s]*partir\\s+(?:de\\s+la|des|du|de|d['’ ]?)\\s*${DETERMINER}${SOURCE_VISUAL_NOUN}`,
    `\\b(?:d['’]apr[èe]s|sur\\s+la\\s+base\\s+de|en\\s+partant\\s+de|bas[ée]e?s?\\s+sur|utilisant)\\s+${DETERMINER}${SOURCE_VISUAL_NOUN}`,
    `\\b(?:from|with|using|starting\\s+(?:from|with)|based\\s+on)\\s+(?:my|our|your|the|this|that|these|those|his|her|their)\\s+${SOURCE_VISUAL_NOUN}`,
    `\\b(?:avec|utilise[rz]?|reprends?|reprenant)\\s+(?:mon|ma|mes|ton|ta|tes|son|sa|ses|notre|votre|my|our|your|his|her|their)\\s+${SOURCE_VISUAL_NOUN}`,
  ].join("|"),
  "i",
);

const OWN_VISUAL_RE = new RegExp(
  `\\b(?:mon|ma|mes|my|our|notre)\\s+${SOURCE_VISUAL_NOUN}\\b`,
  "i",
);

/** True when the phrasing names the user's OWN visual ("mon logo", "my photo"). */
export function referencesOwnVisual(text: string): boolean {
  return !!text && OWN_VISUAL_RE.test(text);
}

export const EDIT_DIRECTIVE_RE =
  /\b(changer|change|modifier|modify|transforme|transform|fais-le|faire|m[êe]me chose|same but|en noir|in black|en bleu|in blue|ajoute|add|remplace|replace|ajuste|adapte|tenue|outfit|enl[èe]ve|remove|refine|another version|une autre version|bouger|move)\b/i;

const EDIT_QUESTION_RE = /\?\s*$|^(?:comment|pourquoi|what|how|why)\b/i;

/** Recent-generated-visual trace persisted as llm_content. */
const RECENT_IMAGE_TRACE_RE =
  /\bvoici\b[^\n]{0,80}?\b(?:image|images|photo|photos|vid[ée]o|vid[ée]os)\b|\bimages?\s+g[ée]n[ée]r[ée]e|\b(?:nouvelle|autre)\s+version\s+de\s+l['’]?image/i;

/** True when the recent conversation window carries a generated-visual trace. */
export function hasRecentImageTrace(
  messages: { role: string; content: string }[],
): boolean {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m?.role !== "assistant" && m?.role !== "user") continue;
    if (RECENT_IMAGE_TRACE_RE.test(String(m.content ?? ""))) return true;
  }
  return false;
}

function latestUserText(messages: { role: string; content: string }[]): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i]?.role === "user") return String(messages[i]?.content ?? "");
  }
  return "";
}

/**
 * True when THIS turn is an explicit image-edit iteration on a visual already
 * present — directive phrasing OR source-visual reference, with a recent
 * generated image in the conversation.
 */
export function isEditIterationOn(
  messages: { role: string; content: string }[],
  opts?: { attachedImage?: boolean },
): boolean {
  const targetText = latestUserText(messages);
  if (!targetText || EDIT_QUESTION_RE.test(targetText)) return false;
  const visualPresent = opts?.attachedImage === true || hasRecentImageTrace(messages);
  if (!visualPresent) return false;
  return EDIT_DIRECTIVE_RE.test(targetText) || SOURCE_REFERENCE_RE.test(targetText);
}
