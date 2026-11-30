"use client";

/**
 * In-chat generation card (DOM-attached implementation).
 *
 * The card is injected next to the live "Generating image…" / "Generating
 * video…" status line, then reveals the real media when it appears in the
 * message DOM. Port of the reference implementation; only the selectors
 * (.opal-text-loader) and the file URL shape (/api/chat/file/) are adapted
 * to this app.
 */
import { useEffect } from "react";

const IMAGE_CSS = [
  ".nelth-imgc{position:relative;width:min(100%,384px);aspect-ratio:1/1;border-radius:1rem;",
  "overflow:hidden;background:#fff;border:1px solid #e5e5e5;",
  "transition:border-color .3s ease,width .55s cubic-bezier(.22,1,.36,1),",
  "aspect-ratio .55s cubic-bezier(.22,1,.36,1);isolation:isolate;cursor:default}",
  "html.dark .nelth-imgc{background:#171717;border-color:#262626}",
  ".nelth-imgc-grid{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;",
  "transition:opacity 1s cubic-bezier(.22,1,.36,1),transform 1s cubic-bezier(.22,1,.36,1),",
  "filter 1s cubic-bezier(.22,1,.36,1)}",
  ".nelth-imgc-grid canvas{width:100%;height:100%;display:block}",
  ".nelth-imgc.nelth-imgc-done .nelth-imgc-grid{opacity:0;transform:scale(1.08);",
  "filter:blur(14px);pointer-events:none}",
  ".nelth-imgc-photo{position:absolute;inset:0;opacity:0;filter:blur(20px);",
  "transition:opacity .9s cubic-bezier(.22,1,.36,1),filter .9s cubic-bezier(.22,1,.36,1)}",
  ".nelth-imgc.nelth-imgc-done .nelth-imgc-photo{opacity:1;filter:blur(0)}",
  ".nelth-imgc-photo img{width:100%;height:100%;object-fit:cover;display:block}",
  ".nelth-imgc-sweep{position:absolute;inset:0;overflow:hidden;pointer-events:none}",
  ".nelth-imgc-sweep-bar{position:absolute;top:0;bottom:0;left:0;width:33.333%;",
  "background:linear-gradient(90deg,transparent,rgba(255,255,255,.35),transparent);",
  "transform:translateX(-115%) skewX(-12deg)}",
  ".nelth-imgc.nelth-imgc-done .nelth-imgc-sweep-bar{",
  "animation:nelth-imgc-sweep 1.1s cubic-bezier(.65,0,.35,1) .3s 1 both}",
  "@keyframes nelth-imgc-sweep{from{transform:translateX(-115%) skewX(-12deg)}",
  "to{transform:translateX(345%) skewX(-12deg)}}",
  ".nelth-imgc-flash{position:absolute;inset:0;pointer-events:none;background:#fff;opacity:0}",
  ".nelth-imgc.nelth-imgc-done .nelth-imgc-flash{",
  "animation:nelth-imgc-flash .7s ease-out .05s 1 both}",
  "@keyframes nelth-imgc-flash{0%{opacity:0}25%{opacity:.18}100%{opacity:0}}",
  ".nelth-imgc-footer{position:absolute;left:0;right:0;bottom:0;height:96px;",
  "background:rgba(255,255,255,.4);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);",
  "-webkit-mask-image:linear-gradient(to top,black 0%,transparent 100%);",
  "mask-image:linear-gradient(to top,black 0%,transparent 100%);pointer-events:none}",
  "html.dark .nelth-imgc-footer{background:rgba(0,0,0,.5)}",
  ".nelth-imgc-row{position:absolute;bottom:12px;left:20px;right:20px;display:flex;",
  "align-items:center;justify-content:space-between;gap:8px}",
  ".nelth-imgc-label,.nelth-imgc-seconds{font-size:.875rem;font-weight:500;color:#171717;",
  "font-variant-numeric:tabular-nums;line-height:1.25}",
  "html.dark .nelth-imgc-label,html.dark .nelth-imgc-seconds{color:#fff;",
  "text-shadow:0 1px 2px rgba(0,0,0,.25)}",
  ".nelth-imgc-seconds{opacity:.9}",
  ".nelth-imgc-hide{display:none !important}",
  ".nelth-imgc.nelth-imgc-instant .nelth-imgc-grid{transition:none}",
  ".nelth-imgc.nelth-imgc-instant .nelth-imgc-photo{transition:none}",
  ".nelth-imgc.nelth-imgc-instant{transition:border-color .3s ease !important}",
  ".nelth-imgc.nelth-imgc-instant .nelth-imgc-sweep-bar{animation:none;opacity:0}",
  ".nelth-imgc.nelth-imgc-instant .nelth-imgc-flash{animation:none;opacity:0}",
  "@media (prefers-reduced-motion:reduce){.nelth-imgc-sweep-bar{animation:none !important;opacity:0}",
  ".nelth-imgc-flash{animation:none !important}",
  ".nelth-imgc{transition:border-color .3s ease !important}}",
].join("");

// The video card is the exact twin of the image card.
const VIDEO_CSS = IMAGE_CSS.replace(/\.nelth-imgc\b/g, ".nelth-vidc")
  .replace(/nelth-imgc-/g, "nelth-vidc-")
  .replace(
    ".nelth-vidc-photo img{width:100%;height:100%;object-fit:cover;display:block}",
    ".nelth-vidc-photo video{width:100%;height:100%;object-fit:cover;display:block}",
  )
  .concat(
    ".nelth-vidc.nelth-vidc-done .nelth-vidc-footer{",
    "animation:nelth-vidc-footer 1.6s ease-out .9s 1 both}",
    "@keyframes nelth-vidc-footer{to{opacity:0}}",
  );

type CardState = {
  card: HTMLElement;
  statusBox: HTMLElement;
  labelEl: HTMLElement | null;
  secondsEl: HTMLElement | null;
  startedAt: number;
  seconds: number;
  label: string;
  revealed: boolean;
  finishedAt: number | null;
  ratioApplied: boolean;
  ratio: string | null;
  preImg: HTMLImageElement | null;
  stopGrid: () => void;
  timerId: number | null;
  kind: "image" | "video";
};

const cards = new Map<HTMLElement, CardState>();
const reduceMotionMq =
  typeof window !== "undefined"
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : null;

const IMG_STATUS_RE = /^Generating image/i;
const VID_STATUS_RE = /^Generating video/i;
const IMG_PHASE_RE = /Generating image\s*[·—–-]\s*([a-z]+)/i;
const VID_PHASE_RE = /Generating video\s*(?:\((\d{1,2}:\d{1,2})\))?\s*[·—–-]\s*([a-z]+)/i;
const RATIO_RE = /\((\d{1,2}:\d{1,2})\)/;
const MEDIA_URL_RE = /\/api\/(?:v1\/files|chat\/file)\//;

function startGrid(canvas: HTMLCanvasElement): () => void {
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return () => undefined;
  let raf = 0;
  let width = 0;
  let height = 0;
  const size = 4;
  const gap = 2;
  const step = size + gap;
  let cols = 0;
  let rows = 0;
  let offsets: number[][] = [];
  let speeds: number[][] = [];

  const resize = () => {
    const parent = canvas.parentElement;
    if (!parent) return;
    width = parent.clientWidth;
    height = parent.clientHeight;
    canvas.width = width;
    canvas.height = height;
    cols = Math.ceil(width / step);
    rows = Math.ceil(height / step);
    offsets = Array.from({ length: cols }, () =>
      Array.from({ length: rows }, () => Math.random() * Math.PI * 2),
    );
    speeds = Array.from({ length: cols }, () =>
      Array.from({ length: rows }, () => 0.35 + Math.random() * 0.95),
    );
  };
  window.addEventListener("resize", resize);
  resize();

  const draw = () => {
    ctx.clearRect(0, 0, width, height);
    const time = Date.now() * 0.001;
    const isDark = document.documentElement.classList.contains("dark");
    const r = isDark ? 129 : 110;
    const g = isDark ? 129 : 110;
    const b = isDark ? 137 : 120;
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const wave = Math.sin(time * (speeds[i]?.[j] ?? 0.5) + (offsets[i]?.[j] ?? 0));
        let opacity = 0.02;
        if (wave > 0.9) opacity = 0.1 + (wave - 0.9) * 3;
        else if (wave > 0.7) opacity = 0.05 + (wave - 0.7) * 0.5;
        ctx.fillStyle = `rgba(${r},${g},${b},${opacity})`;
        ctx.fillRect(i * step, j * step, size, size);
      }
    }
    raf = requestAnimationFrame(draw);
  };
  draw();

  return () => {
    window.removeEventListener("resize", resize);
    cancelAnimationFrame(raf);
  };
}

function setLabel(state: CardState, label: string): void {
  state.label = label;
  if (state.labelEl) state.labelEl.textContent = label;
}

function stopTimer(state: CardState): void {
  if (state.timerId !== null) {
    window.clearInterval(state.timerId);
    state.timerId = null;
  }
}

function messageElementOf(state: CardState): HTMLElement | null {
  return (
    state.statusBox.closest('[id^="message-"]') as HTMLElement | null
  ) ?? state.card.parentElement;
}

function hideNativeMedia(state: CardState, src: string): void {
  const messageEl = messageElementOf(state);
  if (!messageEl) return;
  const selector = state.kind === "image" ? "img" : "video";
  messageEl.querySelectorAll<HTMLMediaElement | HTMLImageElement>(selector).forEach((node) => {
    if (state.card.contains(node)) return;
    const nodeSrc = node.getAttribute("src") ?? "";
    if (MEDIA_URL_RE.test(nodeSrc)) node.classList.add("nelth-imgc-hide");
  });
  void src;
}

function applyImageRatio(state: CardState): void {
  if (state.ratioApplied) return;
  let width = 0;
  let height = 0;
  const cardImg = state.card.querySelector<HTMLImageElement>(".nelth-imgc-photo img");
  const sources = [state.preImg, cardImg];
  for (const source of sources) {
    if (source && source.naturalWidth > 0 && source.naturalHeight > 0) {
      width = source.naturalWidth;
      height = source.naturalHeight;
      break;
    }
  }
  if (!width || !height) return;
  state.ratioApplied = true;
  let maxWidth = 384;
  const parent = state.card.parentElement;
  if (parent && parent.clientWidth > 0) maxWidth = Math.min(parent.clientWidth, 384);
  const maxHeight = 512;
  const scale = Math.min(maxWidth / width, maxHeight / height, 1);
  state.card.style.width = `min(100%, ${Math.round(width * scale)}px)`;
  state.card.style.aspectRatio = `${width} / ${height}`;
}

function applyPlaceholderRatio(state: CardState): void {
  if (state.ratioApplied || !state.ratio || state.ratio === "16:9") return;
  const tall = state.ratio === "9:16";
  const width = tall ? 288 : 420;
  const height = tall ? 512 : 420;
  state.card.style.width = `min(100%, ${width}px)`;
  state.card.style.aspectRatio = `${width} / ${height}`;
}

function applyVideoRatio(state: CardState): void {
  if (state.ratioApplied) return;
  const video = state.card.querySelector<HTMLVideoElement>(".nelth-vidc-photo video");
  if (!video || !video.videoWidth || !video.videoHeight) return;
  state.ratioApplied = true;
  let maxWidth = 420;
  const parent = state.card.parentElement;
  if (parent && parent.clientWidth > 0) maxWidth = Math.min(parent.clientWidth, 420);
  const maxHeight = 512;
  const scale = Math.min(maxWidth / video.videoWidth, maxHeight / video.videoHeight, 1);
  state.card.style.width = `min(100%, ${Math.round(video.videoWidth * scale)}px)`;
  state.card.style.aspectRatio = `${video.videoWidth} / ${video.videoHeight}`;
}

function applyStatusText(state: CardState, text: string): void {
  if (state.kind === "video") {
    const phaseMatch = text.match(VID_PHASE_RE);
    const ratioMatch = text.match(RATIO_RE);
    if (ratioMatch?.[1]) state.ratio = ratioMatch[1];
    applyPlaceholderRatio(state);
    let label = phaseMatch?.[2]?.toLowerCase() ?? "Generating video";
    if (state.ratio) label += ` · ${state.ratio}`;
    setLabel(state, label);
    return;
  }
  const phaseMatch = text.match(IMG_PHASE_RE);
  setLabel(state, phaseMatch?.[1]?.toLowerCase() ?? "Generating image");
}

function revealImage(state: CardState, src: string): void {
  if (state.revealed) return;
  state.revealed = true;
  stopTimer(state);
  if (state.secondsEl) state.secondsEl.textContent = `${state.seconds}s`;
  setLabel(state, "Generated");

  const img = state.card.querySelector<HTMLImageElement>(".nelth-imgc-photo img");
  if (img) {
    img.addEventListener("load", () => applyImageRatio(state));
    if (!img.src) img.src = src;
  }
  const show = () => {
    applyImageRatio(state);
    state.card.classList.add("nelth-imgc-done");
    if (reduceMotionMq?.matches) state.card.classList.add("nelth-imgc-instant");
  };
  const pre = new Image();
  state.preImg = pre;
  pre.onload = show;
  pre.onerror = show;
  pre.src = src;
  window.setTimeout(show, 1200);

  state.stopGrid();
  hideNativeMedia(state, src);
}

function revealVideo(state: CardState, src: string): void {
  if (state.revealed) return;
  state.revealed = true;
  stopTimer(state);
  if (state.secondsEl) state.secondsEl.textContent = `${state.seconds}s`;
  setLabel(state, "Generated");

  const video = state.card.querySelector<HTMLVideoElement>(".nelth-vidc-photo video");
  const show = () => {
    applyVideoRatio(state);
    state.card.classList.add("nelth-vidc-done");
    if (reduceMotionMq?.matches) state.card.classList.add("nelth-vidc-instant");
    if (video && !video.src) {
      try {
        video.src = src;
        video.load();
        void video.play().catch(() => undefined);
      } catch {
        // Autoplay may be blocked; controls remain available.
      }
    }
  };
  if (video) {
    video.addEventListener("loadedmetadata", () => applyVideoRatio(state));
    try {
      video.src = src;
      video.load();
    } catch {
      // Ignore invalid source.
    }
    video.addEventListener("loadeddata", show, { once: true });
  }
  window.setTimeout(show, 1200);

  state.stopGrid();
  hideNativeMedia(state, src);
}

function checkReveal(state: CardState): void {
  if (state.revealed || !state.card.isConnected) return;
  const messageEl = messageElementOf(state);
  if (!messageEl) return;
  const selector = state.kind === "image" ? "img" : "video";
  const nodes = Array.from(messageEl.querySelectorAll<HTMLImageElement | HTMLVideoElement>(selector));
  for (const node of nodes) {
    if (state.card.contains(node)) continue;
    const src = node.getAttribute("src") ?? "";
    if (MEDIA_URL_RE.test(src)) {
      if (state.kind === "video") revealVideo(state, src);
      else revealImage(state, src);
      return;
    }
  }
}

function buildCard(kind: "image" | "video"): HTMLElement {
  const prefix = kind === "image" ? "nelth-imgc" : "nelth-vidc";
  const media = kind === "video" ? "<video controls loop muted playsinline></video>" : "<img alt=\"AI generated image\" />";
  const card = document.createElement("div");
  card.className = prefix;
  card.setAttribute("role", "img");
  card.setAttribute("aria-label", `Generating ${kind}`);
  card.innerHTML =
    `<div class="${prefix}-grid"><canvas aria-hidden="true"></canvas></div>` +
    `<div class="${prefix}-photo">${media}` +
    `<div class="${prefix}-sweep" aria-hidden="true"><div class="${prefix}-sweep-bar"></div></div></div>` +
    `<div class="${prefix}-flash" aria-hidden="true"></div>` +
    `<div class="${prefix}-footer" aria-hidden="true"><div class="${prefix}-row">` +
    `<span class="${prefix}-label">Generating ${kind}</span>` +
    `<span class="${prefix}-seconds">0s</span></div></div>`;
  return card;
}

function dropCard(state: CardState): void {
  state.stopGrid();
  stopTimer(state);
  state.card.remove();
  state.statusBox.classList.remove("nelth-imgc-hide");
  delete state.statusBox.dataset.nelthImgCard;
}

function createCard(statusBox: HTMLElement, kind: "image" | "video"): CardState {
  const card = buildCard(kind);
  statusBox.parentElement?.insertBefore(card, statusBox.nextSibling);
  statusBox.classList.add("nelth-imgc-hide");
  statusBox.dataset.nelthImgCard = "1";

  const prefix = kind === "image" ? "nelth-imgc" : "nelth-vidc";
  const state: CardState = {
    card,
    statusBox,
    labelEl: card.querySelector<HTMLElement>(`.${prefix}-label`),
    secondsEl: card.querySelector<HTMLElement>(`.${prefix}-seconds`),
    startedAt: Date.now(),
    seconds: 0,
    label: `Generating ${kind}`,
    revealed: false,
    finishedAt: null,
    ratioApplied: false,
    ratio: null,
    preImg: null,
    stopGrid: startGrid(card.querySelector("canvas") as HTMLCanvasElement),
    timerId: null,
    kind,
  };
  cards.set(statusBox, state);

  state.timerId = window.setInterval(() => {
    if (state.revealed) return;
    const elapsed = Math.floor((Date.now() - state.startedAt) / 1000);
    if (elapsed !== state.seconds) {
      state.seconds = elapsed;
      if (state.secondsEl) state.secondsEl.textContent = `${elapsed}s`;
    }
  }, 250);

  const messageEl = messageElementOf(state);
  if (messageEl) {
    const observer = new MutationObserver(() => checkReveal(state));
    observer.observe(messageEl, { childList: true, subtree: true });
  }
  return state;
}

function scan(): void {
  for (const [box, state] of Array.from(cards.entries())) {
    if (!state.card.isConnected || !box.isConnected) {
      dropCard(state);
      cards.delete(box);
    }
  }

  const statusEls = Array.from(
    document.querySelectorAll<HTMLElement>(".opal-text-loader, .shimmer"),
  );
  for (const el of statusEls) {
    const text = (el.textContent ?? "").trim();
    const kind = IMG_STATUS_RE.test(text) ? "image" : VID_STATUS_RE.test(text) ? "video" : null;
    if (!kind) continue;
    const button = el.closest("button");
    const statusBox = button?.parentElement ?? el;
    if (!statusBox?.parentElement) continue;
    if (statusBox.dataset.nelthImgCard) continue;
    createCard(statusBox, kind);
  }

  for (const state of Array.from(cards.values())) {
    if (!state.card.isConnected) continue;
    const live = state.statusBox.querySelector<HTMLElement>(".opal-text-loader, .shimmer");
    if (live && !state.revealed) {
      applyStatusText(state, (live.textContent ?? "").trim());
    }
    checkReveal(state);
    if (!state.revealed && !live) {
      if (state.finishedAt === null) state.finishedAt = Date.now();
      if (Date.now() - state.finishedAt > 2500) {
        dropCard(state);
        cards.delete(state.statusBox);
      }
    } else if (state.revealed) {
      hideNativeMedia(state, "");
    }
  }
}

let installed = false;
let observer: MutationObserver | null = null;
let scanTimer: number | null = null;

function scheduleScan(): void {
  if (scanTimer !== null) window.clearTimeout(scanTimer);
  scanTimer = window.setTimeout(scan, 250);
}

function install(): void {
  if (installed) return;
  installed = true;
  if (!document.getElementById("nelth-imgc-style")) {
    const style = document.createElement("style");
    style.id = "nelth-imgc-style";
    style.textContent = IMAGE_CSS;
    document.head.appendChild(style);
  }
  if (!document.getElementById("nelth-vidc-style")) {
    const style = document.createElement("style");
    style.id = "nelth-vidc-style";
    style.textContent = VIDEO_CSS;
    document.head.appendChild(style);
  }
  observer = new MutationObserver(scheduleScan);
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  scan();
}

/** Mount once in the chat surface; renders nothing itself. */
export default function AiImageCard() {
  useEffect(() => {
    install();
    return () => {
      observer?.disconnect();
      observer = null;
      installed = false;
      for (const state of Array.from(cards.values())) dropCard(state);
      cards.clear();
    };
  }, []);
  return null;
}
