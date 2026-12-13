"use client";

/** Overlay actions for a generated image: a glass "Modifier / ⋯" pill,
 * a Télécharger/Copier/Partager menu, and the full Nano Banana 3 editor.
 */

import React, { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { useTranslations } from "next-intl";
import { SvgCopy, SvgDownload, SvgMoreHorizontal, SvgShare } from "@opal/icons";
import { NanoBananaImageEditor } from "@/app/app/components/NanoBananaImageEditor";

export interface GeneratedImageActionsProps {
  src: string;
  alt: string;
  children: ReactNode;
}

export function GeneratedImageActions({
  src,
  alt,
  children,
}: GeneratedImageActionsProps) {
  const t = useTranslations("chat.imageActions");
  const [menuOpen, setMenuOpen] = useState(false);
  const [editorTarget, setEditorTarget] = useState<{
    src: string;
    prompt: string;
  } | null>(null);
  const [mounted, setMounted] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menuOpen]);

  function handleDownload() {
    setMenuOpen(false);
    const link = document.createElement("a");
    link.href = src;
    link.download = "generated-image";
    link.target = "_blank";
    link.click();
  }

  async function handleCopy() {
    setMenuOpen(false);
    try {
      const response = await fetch(src);
      const blob = await response.blob();
      await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
    } catch {
      await navigator.clipboard.writeText(src).catch(() => undefined);
    }
  }

  async function handleShare() {
    setMenuOpen(false);
    try {
      if (navigator.share) await navigator.share({ title: alt, url: src });
      else await navigator.clipboard.writeText(src);
    } catch {
      // Native share sheet cancelled — nothing to do.
    }
  }

  const editor = (
    <AnimatePresence>
      {editorTarget && (
        <NanoBananaImageEditor
          initialSrc={editorTarget.src}
          initialPrompt={editorTarget.prompt}
          mockMode={false}
          onClose={() => setEditorTarget(null)}
          onSaveToChat={(_editedSrc, editSummary) => {
            window.dispatchEvent(
              new CustomEvent<string>("nelth:image-edit", {
                detail: `Modifie l'image générée précédemment : ${editSummary}`,
              }),
            );
            setEditorTarget(null);
          }}
        />
      )}
    </AnimatePresence>
  );

  return (
    <div className="relative size-full">
      {children}

      <div
        ref={menuRef}
        className="absolute right-2 top-2 z-20 flex items-center gap-2"
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setEditorTarget({ src, prompt: alt });
          }}
          className="rounded-full border border-white/25 bg-white/25 px-4 py-2 text-sm font-semibold text-[#1f2937] shadow-sm backdrop-blur-sm transition-colors hover:bg-white/40"
        >
          {t("edit")}
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setMenuOpen((open) => !open);
          }}
          aria-label={t("more")}
          className="flex size-10 items-center justify-center rounded-full border border-white/25 bg-white/15 text-[#1f2937] shadow-sm backdrop-blur-sm transition-colors hover:bg-white/30"
        >
          <SvgMoreHorizontal size={20} />
        </button>

        <AnimatePresence>
          {menuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.15 }}
              className="absolute right-0 top-full mt-2 w-40 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl"
            >
              <button
                type="button"
                onClick={handleDownload}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm text-slate-800 hover:bg-slate-100"
              >
                <SvgDownload size={16} />
                {t("download")}
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm text-slate-800 hover:bg-slate-100"
              >
                <SvgCopy size={16} />
                {t("copy")}
              </button>
              <button
                type="button"
                onClick={handleShare}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm text-slate-800 hover:bg-slate-100"
              >
                <SvgShare size={16} />
                {t("share")}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {mounted && createPortal(editor, document.body)}
    </div>
  );
}
