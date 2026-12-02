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

const W_ACC = "(?:e|é|è|ê|ez|er|ons|ant)";
const EDIT_VERB =
  `(?:chang${W_ACC}+|modifi${W_ACC}+|[ée]dit${W_ACC}+|retouch${W_ACC}+|enl[èe]v${W_ACC}+|retir${W_ACC}+|ajout${W_ACC}+|mets?|mettre|fais|fait|refais|transform${W_ACC}+|convertis|passer|passe|r[ée]g[ée]n[èe]r${W_ACC}+|modify|edit${W_ACC}+|remov${W_ACC}+|add${W_ACC}*|make|turn|swap${W_ACC}*|replac${W_ACC}+|fix${W_ACC}*|updat${W_ACC}+|adjust${W_ACC}+)`;
const EDIT_ATTRIBUTE =
  '(?:v[êe]tements?|vetements?|robes?|chemises?|habits?|tenues?|pulls?|vestes?|pantalons?|jupes?|costumes?|chaussures?|couleurs?|teintes?|styles?|th[èe]mes?|fonds?|arri[èe]re-?plans?|d[ée]cors?|cheveux|coiffures?|chapeaux?|lunettes?|visages?|tailles?|poses?|lumi[èe]res?|textes?|format|ratios?|outfit|clothes|dress(?:es)?|shirts?|pants?|shoes?|hair|hats?|glasses|faces?|sizes?|poses?|backgrounds?|lightings?|colors?|colours?|styles?|themes?|texts?|formats?|ratios?)';

/** Explicit edit directive: verb + visual attribute nearby, a reiteration
 * idiom, or a conversion ("passe en noir et blanc"), fr + en. */
export const EDIT_DIRECTIVE_RE = new RegExp(
  [
    `(?:^|\\s)(?:${EDIT_VERB})(?:\\s|[-'])[^\\n]{0,40}?\\b${EDIT_ATTRIBUTE}\\b`,
    '\\b(?:une?\\s+autre\\s+(?:version|variante)|nouvelles?\\s+version|m[êe]me\\s+(?:chose|image|photo)\\s+mais|same\\s+(?:but|thing)|another\\s+(?:version|one|take))\\b',
    `\\b(?:passe|passes|passer|mets?|mettre|convertis|transform\\w+|fais|chang\\w+|modifi\\w+)\\b[^\\n]{0,30}?\\ben\\s+(?:noir\\s+et\\s+blanc|n[ée]gatif|s[ée]pia|vertical\\w*|horizontal\\w*|carr[ée]?)\\b`,
    `\\b(?:${EDIT_VERB})(?:\\s+|-)(?:le|la|les|l['’]?|it|this|that|moi|en)\\b`,
  ].join("|"),
  "i",
);

export const VIDEO_ENGAGE_RE =
  /\b(vid[ée]o|clip|reel|tiktok|animation|anime|gif|jif|movie|court[ -]?m[ée]trage)\b/i;
export const IMAGE_ENGAGE_RE =
  /\b(image|photo|dessin|draw|paint|illustration|logo|affiche|poster|portrait|imagine|render|mockup)\b/i;
export const SVG_REQUEST_RE = /\bsvgs?\b/i;
export const CODE_DELIVERABLE_RE =
  /\b(landing page|site web|website|webpage|app|application|dashboard|react|python|javascript|html|css|code|script|api)\b/i;

/** Deterministic engine probe — no LLM. 'edit' outranks fresh image, video
 * outranks both. Question phrasings never take the media path. */
export function deterministicMediaTurn(
  messages: { role: string; content: string }[],
  opts?: { attachedImage?: boolean },
): "video" | "image" | "edit" | null {
  const text = latestUserText(messages);
  if (!text || EDIT_QUESTION_RE.test(text)) return null;
  if (SVG_REQUEST_RE.test(text)) return null;
  const video = VIDEO_ENGAGE_RE.test(text);
  if (video) return "video";
  const recentVisual = opts?.attachedImage === true || hasRecentImageTrace(messages);
  if (
    recentVisual &&
    (EDIT_DIRECTIVE_RE.test(text) || SOURCE_REFERENCE_RE.test(text))
  ) {
    return "edit";
  }
  if (IMAGE_ENGAGE_RE.test(text) && !CODE_DELIVERABLE_RE.test(text)) return "image";
  return null;
}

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
