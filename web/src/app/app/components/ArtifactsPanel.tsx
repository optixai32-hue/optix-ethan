"use client";

/** Right-hand Artifacts panel — iframe sandbox / SVG preview of html & svg
 *  fenced code blocks, with version navigation across the conversation.
 *  Next.js port of the Svelte Artifacts.svelte + Code.svelte preview flow. */
import React, { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { SvgX, SvgDownload, SvgChevronLeft, SvgChevronRight } from "@opal/icons";
import { useArtifactsStore } from "@/lib/artifacts/store";

export function ArtifactsPanel() {
  const t = useTranslations("chat.artifacts");
  const showArtifacts = useArtifactsStore((s) => s.showArtifacts);
  const artifactCode = useArtifactsStore((s) => s.artifactCode);
  const contents = useArtifactsStore((s) => s.contents);
  const closeArtifacts = useArtifactsStore((s) => s.closeArtifacts);
  const [manualIndex, setManualIndex] = useState<number | null>(null);

  const focusedIndex = useMemo(() => {
    if (manualIndex !== null && manualIndex >= 0 && manualIndex < contents.length) {
      return manualIndex;
    }
    if (!artifactCode) return 0;
    const found = contents.findIndex((item) => item.content.includes(artifactCode));
    return found >= 0 ? found : 0;
  }, [contents, artifactCode, manualIndex]);

  useEffect(() => setManualIndex(null), [artifactCode]);

  if (!showArtifacts || !contents.length) return null;

  const active = contents[focusedIndex];
  if (!active) return null;

  const download = () => {
    const ext = active.type === "svg" ? "svg" : "html";
    const blob = new Blob([active.content], {
      type: active.type === "svg" ? "image/svg+xml" : "text/html",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `artifact-${focusedIndex + 1}.${ext}`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const svgSrc = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(active.content)}`;

  return (
    <div
      className="fixed inset-y-0 end-0 z-40 flex w-full max-w-[560px] flex-col border-s border-border-01 bg-background-neutral-00 shadow-2xl"
      role="dialog"
      aria-label={t("title")}
    >
      <div className="flex h-12 shrink-0 items-center gap-2 border-b border-border-01 px-3">
        <span className="min-w-0 flex-1 truncate text-sm font-semibold text-text-05">
          {t("title")} · {active.label}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setManualIndex(Math.max(0, focusedIndex - 1))}
            disabled={focusedIndex <= 0}
            aria-label={t("previousVersion")}
            className="rounded-lg p-1.5 text-text-04 hover:bg-background-tint-00 disabled:opacity-40"
          >
            <SvgChevronLeft height={16} width={16} stroke="currentColor" />
          </button>
          <span className="px-1 text-xs tabular-nums text-text-03">
            {focusedIndex + 1} / {contents.length}
          </span>
          <button
            type="button"
            onClick={() => setManualIndex(Math.min(contents.length - 1, focusedIndex + 1))}
            disabled={focusedIndex >= contents.length - 1}
            aria-label={t("nextVersion")}
            className="rounded-lg p-1.5 text-text-04 hover:bg-background-tint-00 disabled:opacity-40"
          >
            <SvgChevronRight height={16} width={16} stroke="currentColor" />
          </button>
          <button
            type="button"
            onClick={download}
            aria-label={t("download")}
            title={t("download")}
            className="rounded-lg p-1.5 text-text-04 hover:bg-background-tint-00"
          >
            <SvgDownload height={16} width={16} stroke="currentColor" />
          </button>
          <button
            type="button"
            onClick={closeArtifacts}
            aria-label={t("close")}
            className="rounded-lg p-1.5 text-text-04 hover:bg-background-tint-00"
          >
            <SvgX height={16} width={16} stroke="currentColor" />
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-auto bg-background-neutral-00">
        {active.type === "iframe" ? (
          <iframe
            key={active.id}
            title={`${t("title")} ${focusedIndex + 1}`}
            srcDoc={active.content}
            sandbox="allow-scripts allow-forms allow-modals allow-popups"
            className="h-full w-full border-0 bg-white"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center p-4">
            <img src={svgSrc} alt={active.label} className="max-h-full max-w-full object-contain" />
          </div>
        )}
      </div>
    </div>
  );
}
