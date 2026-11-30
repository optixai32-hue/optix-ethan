import React, { useEffect, useMemo } from "react";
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
import { InMessageImage } from "../../../components/files/images/InMessageImage";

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
  return {
    images,
    isGenerating: !!imageStart && !imageEnd,
    isComplete: !!imageStart && !!imageEnd,
  };
}

/** Native image rendering: the DOM scanner attaches the animated card to the
 * live "Generating image…" status and reveals the real image on arrival. */
export const ImageToolRenderer: MessageRenderer<
  ImageGenerationToolPacket,
  {}
> = ({ packets, onComplete, renderType, children }) => {
  const t = useTranslations("chat.messages");
  const { images, isGenerating, isComplete } = constructCurrentImageState(packets);

  useEffect(() => {
    if (isComplete || images.length > 0) onComplete();
  }, [isComplete, images.length, onComplete]);

  const status = useMemo(() => {
    if (isComplete || images.length > 0) {
      return t("imageTool.generatedStatus.text", { count: images.length });
    }
    if (isGenerating) return t("imageTool.generatingStatus.text");
    return null;
  }, [isComplete, isGenerating, images.length, t]);

  if (renderType === RenderType.FULL) {
    if (isGenerating || images.length === 0) {
      return children([
        {
          icon: SvgImage,
          status: t("imageTool.generatingStatus.text"),
          supportsCollapsible: false,
          content: <div className="flex flex-col" />,
        },
      ]);
    }
    return children([
      {
        icon: SvgImage,
        status: status ?? t("imageTool.generatedStatus.text", { count: images.length }),
        supportsCollapsible: false,
        content: (
          <div className="flex flex-col my-1">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {images.map((image, index: number) => (
                <div key={image.file_id || index} className="transition-all group">
                  {image.file_id && (
                    <InMessageImage fileId={image.file_id} shape={image.shape} />
                  )}
                </div>
              ))}
            </div>
          </div>
        ),
      },
    ]);
  }

  return children([
    {
      icon: SvgImage,
      status: status ?? t("imageTool.defaultStatus.text"),
      supportsCollapsible: false,
      content: <div />,
    },
  ]);
};
