/**
 * Nelth-IA Images — workspace generation card.
 *
 * STRICT REUSE of the chat card: src/components/agents/image-generation.tsx
 * (ImageGeneration). Same sparkling pixel grid, same status line, same
 * cinematic reveal — no second visual implementation.
 */

import * as React from "react";
import { ImageGeneration } from "@/components/agents/image-generation";
import { isVideoItem, phaseLabel } from "@/images-app/ui";
import type { ImagineItem } from "@/lib/images/types";

/** "2:3" → "2 / 3" (valid CSS aspect-ratio). */
export function aspectRatioToCss(ratio: string | null | undefined): string {
  const [w, h] = (ratio ?? "1:1").split(":").map(Number);
  return w && h ? `${w} / ${h}` : "1 / 1";
}

export interface ImageGenerationCardProps {
  item?: ImagineItem;
  placeholderRatio?: string;
}

export function ImageGenerationCard({ item, placeholderRatio }: ImageGenerationCardProps) {
  const url = item && item.status === "completed" ? item.url : null;
  const pending = !item || item.status === "generating" || item.status === "processing";
  const label = item ? phaseLabel(item.phase ?? null) : "Sending…";
  const isVideo = isVideoItem(item);
  const ratio = aspectRatioToCss(item?.aspect_ratio ?? placeholderRatio ?? "1:1");

  return (
    <ImageGeneration
      status={pending ? "generating" : "complete"}
      label={item?.prompt ?? label}
      statusText={label}
      prompt={undefined}
      aspectRatio={ratio}
      size="fluid"
      showStatus
    >
      {url ? (
        isVideo ? (
          <video src={url} autoPlay loop muted playsInline aria-label={label} />
        ) : (
          <img src={url} alt={item?.name ?? item?.prompt ?? "Generated image"} />
        )
      ) : null}
    </ImageGeneration>
  );
}
