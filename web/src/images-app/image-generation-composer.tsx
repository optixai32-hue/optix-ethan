/**
 * Nelth-IA Images — generation workspace composer (anchored at bottom).
 *
 * THE SAME composer as the studio: shared layoutId "images-composer"
 * (framer-motion) ensures the smooth transition from the central studio
 * position to the bottom of the workspace.
 */

import * as React from "react";
import { motion } from "motion/react";
import { Composer, type ComposerCategory, type ImageModel, type VideoResolution } from "@/images-app/composer";
import { MediaPanel, type PanelTab } from "@/images-app/mediapanel";
import type { ImagineItem } from "@/lib/images/types";

/** Composer slide transition (studio → bottom of workspace). */
export const COMPOSER_TRANSITION = { duration: 0.5, ease: [0.22, 1, 0.36, 1] } as const;

export interface ImageGenerationComposerProps {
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
  disabled: boolean;
  onGenerate(): void;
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
  editReference: ImagineItem | null;
  onRemoveEditReference(): void;
}

export function ImageGenerationComposer(props: ImageGenerationComposerProps) {
  const references = props.editReference
    ? [
        {
          id: props.editReference.id,
          label: props.editReference.name ?? props.editReference.prompt?.slice(0, 26) ?? "Reference",
          url: props.editReference.url ?? null,
        },
      ]
    : [];

  return (
    <div
      data-nelth-composer=""
      className="relative z-30 shrink-0 bg-[var(--images-bg)] px-4 pt-2 pb-[max(env(safe-area-inset-bottom),10px)] sm:px-6"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-8 h-8 bg-gradient-to-b from-transparent to-[var(--images-bg)]"
      />

      {props.panelOpen && (
        <div className="images-pop absolute inset-x-4 bottom-full z-40 mb-3 sm:inset-x-6">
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

      <motion.div
        layoutId="images-composer"
        data-composer-glide="dock"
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
          compact={false}
          generating={props.generating}
          disabled={props.disabled}
          panelOpen={props.panelOpen}
          onTogglePanel={props.onTogglePanel}
          onGenerate={props.onGenerate}
          references={references}
          onRemoveReference={props.onRemoveEditReference}
        />
      </motion.div>
    </div>
  );
}
