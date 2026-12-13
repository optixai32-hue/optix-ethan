"use client";

/**
 * Animated "generating image" placeholder from 21st.dev (kvnkld/image-generation),
 * adapted without the registry (an API key is required to install it from
 * 21st.dev). Used as the generating state of the in-chat image/video card.
 */

import React from "react";

const IG_CSS = [
  ".igWrap{position:relative;display:flex;flex-direction:column;gap:12px;width:100%;height:100%}",
  ".igCanvas{position:relative;flex:1;min-height:160px;overflow:hidden;border-radius:1rem;",
  "background:radial-gradient(ellipse at 50% 40%,#eff6ff 0%,#e0e7ff 45%,#f8fafc 100%);",
  "border:1px solid rgba(148,163,184,.35);isolation:isolate}",
  ".igDots{position:absolute;inset:0;background-image:radial-gradient(rgba(100,116,139,.35) 1px,transparent 1px);",
  "background-size:14px 14px;opacity:.35;animation:ig-dots-shift 3s linear infinite}",
  "@keyframes ig-dots-shift{from{background-position:0 0}to{background-position:14px 14px}}",
  ".igGlow{position:absolute;left:18%;top:18%;width:64%;height:64%;border-radius:50%;",
  "background:radial-gradient(circle,rgba(59,130,246,.42),rgba(147,197,253,.18) 45%,transparent 72%);",
  "filter:blur(18px);animation:ig-glow 4.5s ease-in-out infinite alternate;will-change:transform,opacity}",
  "@keyframes ig-glow{0%{transform:translate3d(-6px,4px,0) scale(.9) rotate(-8deg);opacity:.65}",
  "50%{transform:translate3d(8px,-10px,0) scale(1.1) rotate(10deg);opacity:1}",
  "100%{transform:translate3d(-4px,10px,0) scale(1) rotate(-6deg);opacity:.8}}",
  ".igRes{position:absolute;right:10px;top:10px;z-index:1;border-radius:999px;padding:3px 9px;",
  "background:rgba(255,255,255,.78);color:#334155;font-size:11px;font-weight:500;",
  "-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);box-shadow:0 1px 3px rgba(15,23,42,.08)}",
  ".igMeta{display:flex;flex-direction:column;gap:2px;padding:0 2px}",
  ".igLabel{font-size:13px;font-weight:600;color:#0f172a;animation:ig-label 2.2s ease-in-out infinite}",
  "@keyframes ig-label{0%,100%{opacity:.55}50%{opacity:1}}",
  ".igPrompt{font-size:12px;line-height:1.4;color:#64748b;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
  "@media(prefers-reduced-motion:reduce){.igDots,.igGlow,.igLabel{animation:none!important}}",
].join("");

function ensureIgStyles(): void {
  if (typeof document === "undefined") return;
  if (document.getElementById("ig-style")) return;
  const style = document.createElement("style");
  style.id = "ig-style";
  style.textContent = IG_CSS;
  document.head.appendChild(style);
}

export interface ImageGenerationProps {
  prompt?: string;
  resolution?: string;
  label?: string;
}

export function ImageGeneration({
  prompt = "a calm mountain lake at dawn",
  resolution = "1024 × 1024",
  label = "Generating image",
}: ImageGenerationProps) {
  ensureIgStyles();
  return (
    <div className="igWrap">
      <div className="igCanvas" role="img" aria-label={label}>
        <span className="igDots" aria-hidden />
        <span className="igGlow" aria-hidden />
        <span className="igRes">{resolution}</span>
      </div>
      <div className="igMeta">
        <span className="igLabel">{label}</span>
        <span className="igPrompt">“{prompt}”</span>
      </div>
    </div>
  );
}

export default ImageGeneration;
