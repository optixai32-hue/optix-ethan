import React, { useEffect } from "react";
import { useTranslations } from "next-intl";
import { SvgImage } from "@opal/icons";
import {
  PacketType,
  ImageGenerationToolPacket,
  ImageGenerationToolStart,
  ImageGenerationToolDelta,
  SectionEnd,
} from "../../../services/streamingModels";
import {
  MessageRenderer,
  RenderType,
} from "@/app/app/message/messageComponents/types";
import { ImageGeneration } from "@/components/agents/image-generation";

function constructCurrentImageState(packets: ImageGenerationToolPacket[]) {
  const imageStart = packets.find(
    (packet) => packet.obj.type === PacketType.IMAGE_GENERATION_TOOL_START,
  )?.obj as ImageGenerationToolStart | null;
  const imageDeltas = packets
    .filter(
      (packet) => packet.obj.type === PacketType.IMAGE_GENERATION_TOOL_DELTA,
    )
    .map((packet) => packet.obj as ImageGenerationToolDelta);
  const imageEnd = packets.find(
    (packet) =>
      packet.obj.type === PacketType.SECTION_END ||
      packet.obj.type === PacketType.ERROR,
  )?.obj as SectionEnd | null;
  const images = imageDeltas.flatMap((delta) => delta?.images || []);
  // Take the LAST image — the final result of image-to-image generation, not
  // an earlier intermediate (e.g. thinking/model placeholder) image.
  const lastImage = images.length > 0 ? images[images.length - 1] : null;
  return {
    images,
    hasStart: !!imageStart,
    isGenerating: !!imageStart && !imageEnd,
    isComplete: !!imageStart && !!imageEnd,
    lastImage,
  };
}

/** Native image rendering: the DOM scanner attaches the animated card to the
 * live "Generating image…" status and reveals the real image on arrival. */
export const ImageToolRenderer: MessageRenderer<
  ImageGenerationToolPacket,
  {}
> = ({ packets, onComplete, renderType, children }) => {
  const t = useTranslations("chat.messages");
  const { images, hasStart, isComplete, lastImage } = constructCurrentImageState(packets);
  const firstImage = lastImage;
  const errorText = packets
    .filter((packet) => packet.obj.type === PacketType.ERROR)
    .map((packet) => {
      const obj = packet.obj as { error?: string; detail?: string };
      return obj.error || obj.detail || "";
    })
    .filter(Boolean)
    .at(-1);

  useEffect(() => {
    if (isComplete || images.length > 0) onComplete();
  }, [isComplete, images.length, onComplete]);

  const doneLabel = t("imageTool.generatedStatus.text", { count: images.length });
  const generatingLabel = t("imageTool.generatingStatus.text");
  const phase = packets
    .filter((packet) => packet.obj.type === PacketType.IMAGE_GENERATION_HEARTBEAT)
    .map((packet) => (packet.obj as { phase?: string }).phase ?? "")
    .filter(Boolean)
    .at(-1);
  const liveLabel =
    phase === "sending"
      ? "Sending"
      : phase === "generating"
        ? "Generating"
        : phase === "image"
          ? "Finalizing"
          : generatingLabel;

  if (renderType === RenderType.FULL && hasStart) {
    if (errorText && !firstImage) {
      return children([
        {
          icon: SvgImage,
          status: t("imageTool.failedStatus.text"),
          supportsCollapsible: false,
          content: (
            <div className="w-60 max-w-full rounded-12 border border-status-error-02 bg-status-error-00 px-3 py-2 text-sm text-status-error-05 sm:w-72">
              {errorText}
            </div>
          ),
        },
      ]);
    }
    return children([
      {
        icon: SvgImage,
        status: firstImage ? doneLabel : generatingLabel,
        supportsCollapsible: false,
        content: (
          <ImageGeneration
            size="fluid"
            className="max-w-xs sm:max-w-sm"
            status={errorText && !firstImage ? "error" : firstImage ? "complete" : phase === "image" ? "refining" : "generating"}
            prompt={firstImage?.revised_prompt}
            resolution={
              firstImage?.shape === "portrait"
                ? "1024 × 1792"
                : firstImage?.shape === "landscape"
                  ? "1792 × 1024"
                  : "1024 × 1024"
            }
            aspectRatio={
              firstImage?.shape === "portrait"
                ? "9 / 16"
                : firstImage?.shape === "landscape"
                  ? "16 / 9"
                  : "1 / 1"
            }
            statusText={firstImage ? doneLabel : liveLabel}
            onRetry={undefined}
          >
            {firstImage ? (
              <img
                src={
                  firstImage.url ||
                  (firstImage.file_id
                    ? `/api/chat/file/${encodeURIComponent(firstImage.file_id)}`
                    : undefined)
                }
                alt={firstImage.revised_prompt || generatingLabel}
              />
            ) : null}
          </ImageGeneration>
        ),
      },
    ]);
  }

  return children([
    {
      icon: SvgImage,
      status: firstImage ? doneLabel : generatingLabel,
      supportsCollapsible: false,
      content: <div />,
    },
  ]);
};
