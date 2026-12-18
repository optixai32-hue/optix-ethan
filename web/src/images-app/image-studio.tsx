/**
 * Nelth-IA Images — main "Image Studio" view.
 *
 * Default view: sticky header ("+ New Canvas", back-to-workspace pill),
 * centered title "What shall we imagine?", centered compact composer
 * (shared layoutId — it slides to the bottom on generation), attached media
 * panel, inspiration gallery.
 */

import * as React from "react";
import { motion } from "motion/react";
import { Sparkles } from "lucide-react";
import { Composer, type ComposerCategory, type ImageModel, type VideoResolution } from "@/images-app/composer";
import { MediaPanel, type PanelTab } from "@/images-app/mediapanel";
import { InspirationGallery } from "@/images-app/galleryview";
import { COMPOSER_TRANSITION } from "@/images-app/image-generation-composer";
import { cx } from "@/images-app/ui";
import type { GalleryEntry } from "@/lib/images/gallery";
import type { ImagineCapabilities, ImagineItem } from "@/lib/images/types";

const VIEW_TRANSITION = { duration: 0.3, ease: [0.22, 1, 0.36, 1] } as const;

export interface ImageStudioProps {
  onScroll(e: React.UIEvent<HTMLDivElement>): void;
  scrolled: boolean;
  canGenerate: boolean;
  capabilities: ImagineCapabilities | null;
  prompt: string;
  onPromptChange(value: string): void;
  ratio: string;
  onRatioChange(value: string): void;
  ratios: string[];
  ratioDisabled: boolean;
  ratioAuto: boolean;
  category: ComposerCategory;
  onCategoryChange(category: ComposerCategory): void;
  imageModel: ImageModel;
  onImageModelChange(model: ImageModel): void;
  resolution: VideoResolution;
  onResolutionChange(resolution: VideoResolution): void;
  variations: number;
  onVariationsChange(value: number): void;
  variationsLocked: boolean;
  variationsLockHint?: string;
  generating: boolean;
  onGenerate(): void;
  references: Array<{ id: string; label: string; url: string | null }>;
  onRemoveReference(id: string): void;
  panelOpen: boolean;
  onTogglePanel(): void;
  panelTab: PanelTab;
  onPanelTabChange(tab: PanelTab): void;
  items: ImagineItem[];
  onImportFiles(files: FileList | File[]): void;
  onDraw(): void;
  onPickReference(item: ImagineItem): void;
  onOpenDetail(item: ImagineItem): void;
  selectedIds: Set<string>;
  canAttach: boolean;
  onUseIdea(entry: GalleryEntry): void;
  onNewCanvas(): void;
  hasTurns: boolean;
  pendingCount: number;
  onOpenWorkspace(): void;
}

export function ImageStudio(props: ImageStudioProps) {
  return (
    <motion.div
      className="absolute inset-0 flex flex-col"
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      transition={VIEW_TRANSITION}
      role="region"
      aria-label="Image studio"
    >
      <div
        data-nelth-images-scroll="studio"
        onScroll={props.onScroll}
        className="images-scroll min-h-0 flex-1 overflow-y-auto overflow-x-hidden"
      >
        <div
          className={cx(
            "sticky top-0 z-30 bg-[var(--images-bg-translucent)] backdrop-blur-md",
            props.scrolled && "images-sticky-fade"
          )}
        >
          <div className="flex items-center justify-between gap-2 px-4 pt-4 pb-1 sm:px-6">
            {props.hasTurns && (
              <button
                type="button"
                onClick={props.onOpenWorkspace}
                className="flex items-center gap-1.5 rounded-full border border-[var(--images-line)] bg-[var(--images-surface)] px-3.5 py-1.5 text-[13px] font-medium text-[var(--images-ink)] shadow-[var(--images-shadow-sm)] transition-colors hover:bg-[var(--images-hover)]"
                aria-label="Resume the generation space"
                title="Resume the generation space — generations continue running"
              >
                <Sparkles
                  className={cx("size-3.5", props.pendingCount > 0 && "text-[var(--images-accent)]")}
                  strokeWidth={2}
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">Generation space</span>
                {props.pendingCount > 0 && (
                  <span className="flex min-w-[18px] items-center justify-center rounded-full bg-[var(--images-accent)] px-1 py-px text-[11px] font-semibold leading-4 text-[var(--images-on-accent)]">
                    {props.pendingCount}
                  </span>
                )}
              </button>
            )}
            <div className="min-w-0 flex-1" aria-hidden="true" />
            <button
              type="button"
              onClick={props.onNewCanvas}
              className="flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--images-line)] bg-[var(--images-surface)] px-3.5 py-1.5 text-[13px] font-medium text-[var(--images-ink)] shadow-[var(--images-shadow-sm)] transition-colors hover:bg-[var(--images-hover)]"
            >
              <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
              New Canvas
            </button>
          </div>

          <div
            className={cx(
              "overflow-hidden transition-[max-height,opacity,padding-top,padding-bottom] duration-300",
              props.scrolled ? "max-h-0 py-0 opacity-0" : "max-h-28 pt-8 pb-2 opacity-100"
            )}
            aria-hidden={props.scrolled}
          >
            <h1 className="px-4 text-center text-[22px] font-bold leading-8 tracking-[-0.015em] text-[var(--images-ink)] sm:text-[26px]">
              What shall we imagine?
            </h1>
          </div>

          <div className="px-4 pb-3 sm:px-6">
            <motion.div
              layoutId="images-composer"
              data-composer-glide="studio"
              transition={COMPOSER_TRANSITION}
              className="mx-auto w-full max-w-[680px]"
            >
              <Composer
                prompt={props.prompt}
                onPromptChange={props.onPromptChange}
                ratio={props.ratio}
                onRatioChange={props.onRatioChange}
                ratios={props.ratios}
                ratioDisabled={props.ratioDisabled}
                ratioAuto={props.ratioAuto}
                category={props.category}
                onCategoryChange={props.onCategoryChange}
                imageModel={props.imageModel}
                onImageModelChange={props.onImageModelChange}
                resolution={props.resolution}
                onResolutionChange={props.onResolutionChange}
                variations={props.variations}
                onVariationsChange={props.onVariationsChange}
                variationsLocked={props.variationsLocked}
                variationsLockHint={props.variationsLockHint}
                compact={props.scrolled}
                generating={props.generating}
                disabled={!props.canGenerate}
                panelOpen={props.panelOpen}
                onTogglePanel={props.onTogglePanel}
                onGenerate={props.onGenerate}
                references={props.references}
                onRemoveReference={props.onRemoveReference}
              />
            </motion.div>
          </div>
        </div>

        {props.panelOpen && (
          <div className="px-4 sm:px-6">
            <div className="mx-auto w-full max-w-[680px]">
              <MediaPanel
                items={props.items}
                tab={props.panelTab}
                onTabChange={props.onPanelTabChange}
                onImportFiles={props.onImportFiles}
                onDraw={props.onDraw}
                onPickReference={props.onPickReference}
                onOpenDetail={props.onOpenDetail}
                selectedIds={props.selectedIds}
                canAttach={props.canAttach}
              />
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-[1080px] px-4 pb-24 pt-10 sm:px-6">
          <InspirationGallery onUse={props.onUseIdea} />
        </main>
      </div>
    </motion.div>
  );
}
