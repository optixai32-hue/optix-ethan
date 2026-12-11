"use client";

/**
 * React wrapper for the official `chatgpt-model-selector` Web Component by
 * zanwei (https://github.com/zanwei/chatgpt-model-selector), loaded from
 * /chatgpt-model-selector.js in public/.
 */
import React, { useEffect, useRef } from "react";

export interface ChatGPTModelSelectorProps {
  modelName?: string;
  value?: number;
  onChange?: (detail: { index: number; tier: string; model: string }) => void;
}

export default function ChatGPTModelSelector({
  modelName = "Nelth-3.5-Thinking",
  value = 1,
  onChange,
}: ChatGPTModelSelectorProps) {
  const ref = useRef<HTMLElement | null>(null);
  const cbRef = useRef(onChange);
  cbRef.current = onChange;

  useEffect(() => {
    // The Web Component uses fixed light-mode colors inside its Shadow DOM.
    // Inject CSS variables overrides into a <style> inside the shadow root so
    // it stays legible in dark mode (the host exposes CSS custom properties).
    const applyTheme = () => {
      const el = ref.current;
      const root = el?.shadowRoot;
      if (!root) return;
      const dark = document.documentElement.classList.contains("dark");
      let style = root.querySelector<HTMLStyleElement>("style[data-nelth-theme]");
      if (!style) {
        style = document.createElement("style");
        style.setAttribute("data-nelth-theme", "");
        root.appendChild(style);
      }
      style.textContent = dark
        ? `:host { --pill-bg:#2a2a2c; --pill-bg-hover:#3a3a3c; --ink:#f5f5f5; --ink-2:#a1a1a6; --ink-3:#6b6b70; --card:#1c1c1e; --hairline:#3a3a3c; --track:#3a3a3c; }`
        : ``;
    };
    const themeObserver = new MutationObserver(applyTheme);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    const SCRIPT_SRC = "/chatgpt-model-selector.js";
    let script = document.querySelector<HTMLScriptElement>(
      `script[src^="${SCRIPT_SRC}"]`,
    );
    if (!script) {
      script = document.createElement("script");
      script.src = `${SCRIPT_SRC}?v=3`;
      script.async = true;
      document.head.appendChild(script);
    }
    const attach = () => {
      const el = ref.current;
      if (!el) return;
      el.addEventListener("change", ((event: Event) => {
        const detail = (event as CustomEvent).detail;
        cbRef.current?.(detail);
      }) as EventListener);
      // Shadow DOM is attached in the constructor; apply theme once ready.
      window.setTimeout(applyTheme, 0);
    };
    if (customElements.get("chatgpt-model-selector")) {
      attach();
    } else {
      script.addEventListener("load", attach, { once: true });
    }
    return () => {
      themeObserver.disconnect();
      const el = ref.current;
      if (!el) return;
      el.removeEventListener("change", attach as EventListener);
    };
  }, []);

  // createElement avoids needing a global JSX.IntrinsicElements augmentation.
  return React.createElement("chatgpt-model-selector", {
    ref,
    "model-name": modelName,
    value: String(value),
  });
}
