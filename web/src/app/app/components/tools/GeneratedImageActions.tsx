"use client";

/** Overlay actions for a generated image: a "Modifier / ⋯" pill on the
 * card, a Télécharger/Copier/Partager menu, and a full-screen editor with
 * a blurred copy of the generated image as backdrop.
 */

import React, { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { useTranslations } from "next-intl";
import {
  SvgArrowLeft,
  SvgArrowUp,
  SvgCopy,
  SvgDownload,
  SvgImage,
  SvgLink,
  SvgMoreHorizontal,
  SvgPenSmall,
  SvgRefreshCw,
  SvgShare,
  SvgSparkle,
  SvgX,
} from "@opal/icons";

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
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState("");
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

  useEffect(() => {
    if (!editing) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setEditing(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editing]);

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
    const shareData = { title: alt, url: src };
    try {
      if (navigator.share) await navigator.share(shareData);
      else await navigator.clipboard.writeText(src);
    } catch {
      // User cancelled the native share sheet — nothing to do.
    }
  }

  function submitEdit() {
    const value = editText.trim();
    if (!value) return;
    window.dispatchEvent(new CustomEvent<string>("nelth:image-edit", { detail: value }));
    setEditText("");
    setEditing(false);
  }

  const editor = (
    <AnimatePresence>
      {editing && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden"
          onClick={() => setEditing(false)}
          role="dialog"
          aria-modal="true"
          aria-label={t("edit")}
        >
          {/* Blurred copy of the generated image as the backdrop */}
          <div
            aria-hidden
            className="absolute inset-0 scale-125 bg-cover bg-center blur-3xl"
            style={{ backgroundImage: `url("${src}")` }}
          />
          <div aria-hidden className="absolute inset-0 bg-black/65" />

          <button
            type="button"
            onClick={() => setEditing(false)}
            aria-label={t("close")}
            className="absolute left-4 top-4 z-10 flex size-9 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-md hover:bg-black/60"
          >
            <SvgArrowLeft size={18} />
          </button>

          <div className="absolute right-4 top-4 z-10 flex items-center gap-2">
            <button
              type="button"
              aria-label={t("undo")}
              onClick={() => setEditText("")}
              className="flex size-9 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-md hover:bg-black/60"
            >
              <SvgRefreshCw size={16} />
            </button>
            <button
              type="button"
              aria-label={t("redo")}
              className="flex size-9 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-md hover:bg-black/60"
            >
              <SvgRefreshCw size={16} className="scale-x-[-1]" />
            </button>
            <button
              type="button"
              aria-label={t("more")}
              onClick={handleShare}
              className="flex size-9 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-md hover:bg-black/60"
            >
              <SvgMoreHorizontal size={18} />
            </button>
          </div>

          <div className="absolute left-4 top-1/2 z-10 flex -translate-y-1/2 flex-col gap-3">
            {[SvgSparkle, SvgPenSmall, SvgLink, SvgImage].map((Icon, i) => (
              <button
                key={i}
                type="button"
                className="flex size-10 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-md hover:bg-black/60"
              >
                <Icon size={18} />
              </button>
            ))}
          </div>

          <motion.img
            key={src}
            src={src}
            alt={alt}
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.3 }}
            className="relative z-10 max-h-[78vh] max-w-[70vw] rounded-lg bg-white object-contain shadow-2xl"
          />

          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute bottom-8 left-1/2 z-10 flex w-[min(92vw,520px)] -translate-x-1/2 items-center gap-2 rounded-full bg-white/15 px-4 py-2 backdrop-blur-xl"
          >
            <input
              value={editText}
              onChange={(e) => setEditText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") submitEdit();
              }}
              placeholder={t("editPlaceholder")}
              aria-label={t("editPlaceholder")}
              className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-white/60"
            />
            <button
              type="button"
              onClick={submitEdit}
              aria-label={t("send")}
              className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white/20 text-white hover:bg-white/30"
            >
              <SvgArrowUp size={16} />
            </button>
          </div>
        </motion.div>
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
          onClick={() => setEditing(true)}
          className="rounded-full border border-white/40 bg-white/35 px-4 py-2 text-sm font-semibold text-[#1f2937] shadow-md backdrop-blur-md transition-colors hover:bg-white/50"
        >
          {t("edit")}
        </button>
        <button
          type="button"
          onClick={() => setMenuOpen((open) => !open)}
          aria-label={t("more")}
          className="flex size-10 items-center justify-center rounded-full border border-white/40 bg-white/20 text-[#1f2937] shadow-md backdrop-blur-md transition-colors hover:bg-white/35"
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
