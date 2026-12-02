"use client";

/**
 * Word-by-word streaming fade (Streamdown fadeIn spec):
 * CSS gives each .fade-in-token a 260ms ease-out opacity fade with fill:both;
 * this bridge sets a 24ms stagger on newly inserted tokens, per SSE batch.
 * Tokens exist only while streaming, so chat history never re-animates.
 */
import { useEffect } from "react";

const STYLE_ID = "nelth-stream-fade-style";
const STAGGER_MS = 24;

const CSS = [
  "@keyframes nelth-word-fade{from{opacity:0}to{opacity:1}}",
  ".fade-in-token.fade-in-token{",
  "animation:nelth-word-fade 260ms ease-out both;",
  "}",
  "@media (prefers-reduced-motion:reduce){",
  ".fade-in-token.fade-in-token{animation:none}",
  "}",
].join("");

declare global {
  interface Window {
    __nelthStreamFadeBridge?: boolean;
  }
}

export default function StreamFadeBridge() {
  useEffect(() => {
    if (!document.getElementById(STYLE_ID)) {
      const style = document.createElement("style");
      style.id = STYLE_ID;
      style.textContent = CSS;
      document.head.appendChild(style);
    }
    if (window.__nelthStreamFadeBridge) return;
    window.__nelthStreamFadeBridge = true;

    const observer = new MutationObserver((records) => {
      const fresh = new Set<HTMLElement>();
      for (const record of records) {
        for (const node of Array.from(record.addedNodes)) {
          if (node.nodeType !== Node.ELEMENT_NODE) continue;
          const element = node as HTMLElement;
          if (element.classList.contains("fade-in-token")) {
            fresh.add(element);
            continue;
          }
          element
            .querySelectorAll<HTMLElement>(".fade-in-token")
            .forEach((token) => fresh.add(token));
        }
      }
      if (fresh.size === 0) return;
      const ordered = Array.from(fresh).sort((a, b) =>
        a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
      );
      ordered.forEach((token, index) => {
        token.style.animationDelay = `${index * STAGGER_MS}ms`;
      });
    });

    const start = () =>
      observer.observe(document.body, { childList: true, subtree: true });
    if (document.body) start();
    else window.addEventListener("DOMContentLoaded", start, { once: true });

    return () => observer.disconnect();
  }, []);

  return null;
}
