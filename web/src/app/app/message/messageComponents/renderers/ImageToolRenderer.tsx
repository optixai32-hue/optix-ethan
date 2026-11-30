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
import AiImageCard from "../../../components/tools/AiImageCard";

// Helper function to construct current image state
function constructCurrentImageState(packets: ImageGenerationToolPacket[]) {
  const imageStart = packets.find(
    (packet) => packet.obj.type === PacketType.IMAGE_GENERATION_TOOL_START
  )?.obj as ImageGenerationToolStart | null;
  const imageDeltas = packets
    .filter(
      (packet) => packet.obj.type === PacketType.IMAGE_GENERATION_TOOL_DELTA
    )
    .map((packet) => packet.obj as ImageGenerationToolDelta);
  const imageEnd = packets.find(
    (packet) =>
      packet.obj.type === PacketType.SECTION_END ||
      packet.obj.type === PacketType.ERROR
  )?.obj as SectionEnd | null;

  const prompt = ""; // Image generation tools don't have a main description
  const images = imageDeltas.flatMap((delta) => delta?.images || []);
  const isGenerating = imageStart && !imageEnd;
  const isComplete = imageStart && imageEnd;

  return {
    prompt,
    images,
    isGenerating,
    isComplete,
    error: false, // For now, we don't have error state in the packets
  };
}

export const ImageToolRenderer: MessageRenderer<
  ImageGenerationToolPacket,
  {}
> = ({ packets, onComplete, renderType, children }) => {
  const t = useTranslations("chat.messages");
  const { images, isComplete } = constructCurrentImageState(packets);

  useEffect(() => {
    if (isComplete || images.length > 0) {
      onComplete();
    }
  }, [isComplete, images.length, onComplete]);

  // The SAME card instance goes from the live shimmer grid to the media reveal.
  const phase = packets
    .filter(
      (packet) => packet.obj.type === PacketType.IMAGE_GENERATION_HEARTBEAT,
    )
    .map((packet) => (packet.obj as { phase?: string }).phase ?? "")
    .filter(Boolean)
    .at(-1);
  const phaseLabel =
    phase === "sending"
      ? "Sending"
      : phase === "generating"
        ? "Generating"
        : phase === "image"
          ? "Finalizing"
          : t("imageTool.generatingStatus.text");
  const firstImage = images[0];

  if (renderType === RenderType.FULL) {
    return children([
      {
        icon: SvgImage,
        status: firstImage
          ? t("imageTool.generatedStatus.text", { count: images.length })
          : t("imageTool.generatingImagesStatus.text"),
        supportsCollapsible: false,
        content: (
          <div className="w-60 max-w-full sm:w-72">
            <AiImageCard
              generateDuration={9999}
              imageDone={!!firstImage}
              imageSrc={firstImage?.url}
              imageAlt={firstImage?.revised_prompt || t("imageTool.generatingImagesStatus.text")}
              label={phaseLabel}
              doneLabel={t("imageTool.generatedStatus.text", {
                count: images.length,
              })}
            />
          </div>
        ),
      },
    ]);
  }

  if (isComplete && images.length > 0) {
    return children([
      {
        icon: SvgImage,
        status: t("imageTool.generatedStatus.text", { count: images.length }),
        supportsCollapsible: false,
        content: (
          <div className="text-sm text-muted-foreground">
            {t("imageTool.generatedStatus.text", { count: images.length })}
          </div>
        ),
      },
    ]);
  }

  return children([
    {
      icon: SvgImage,
      status: t("imageTool.defaultStatus.text"),
      supportsCollapsible: false,
      content: (
        <div className="text-sm text-muted-foreground">
          {t("imageTool.defaultStatus.text")}
        </div>
      ),
    },
  ]);
};
