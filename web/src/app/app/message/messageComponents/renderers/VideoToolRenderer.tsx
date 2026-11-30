import React, { useEffect, useMemo } from "react";
import { useTranslations } from "next-intl";
import { SvgImage } from "@opal/icons";
import {
  PacketType,
  VideoGenerationToolPacket,
  VideoGenerationToolStart,
  VideoGenerationToolDelta,
  SectionEnd,
} from "../../../services/streamingModels";
import {
  MessageRenderer,
  RenderType,
} from "@/app/app/message/messageComponents/types";
import AiImageCard from "../../../components/tools/AiImageCard";

function constructCurrentVideoState(packets: VideoGenerationToolPacket[]) {
  const start = packets.find(
    (packet) => packet.obj.type === PacketType.VIDEO_GENERATION_TOOL_START,
  )?.obj as VideoGenerationToolStart | null;
  const deltas = packets
    .filter(
      (packet) => packet.obj.type === PacketType.VIDEO_GENERATION_TOOL_DELTA,
    )
    .map((packet) => packet.obj as VideoGenerationToolDelta);
  const end = packets.find(
    (packet) =>
      packet.obj.type === PacketType.SECTION_END ||
      packet.obj.type === PacketType.ERROR,
  )?.obj as SectionEnd | null;
  const videos = deltas.flatMap((delta) => delta?.videos || []);
  return {
    videos,
    isGenerating: !!start && !end && videos.length === 0,
    isComplete: !!start && !!end,
  };
}

/** In-chat video generation: the same animated card, with a <video> reveal. */
export const VideoToolRenderer: MessageRenderer<
  VideoGenerationToolPacket,
  {}
> = ({ packets, onComplete, renderType, children }) => {
  const t = useTranslations("chat.messages.imageTool");
  const { videos, isGenerating, isComplete } = constructCurrentVideoState(packets);

  useEffect(() => {
    if (isComplete || videos.length > 0) onComplete();
  }, [isComplete, videos.length, onComplete]);

  const label = useMemo(
    () =>
      isComplete || videos.length > 0
        ? t("generatedStatus.text", { count: videos.length })
        : t("generatingStatus.text"),
    [isComplete, videos.length, t],
  );

  if (renderType === RenderType.FULL) {
    return children([
      {
        icon: SvgImage,
        status: label,
        supportsCollapsible: false,
        content: (
          <div className="flex flex-col">
            <div className="w-60 max-w-full sm:w-72">
              <AiImageCard
                video
                label={label}
                doneLabel={label}
                imageDone={videos.length > 0}
                imageSrc={videos[0]?.url}
                imageAlt={videos[0]?.title ?? "AI generated video"}
              />
            </div>
          </div>
        ),
      },
    ]);
  }

  return children([
    {
      icon: SvgImage,
      status: label,
      supportsCollapsible: false,
      content: <div />,
    },
  ]);
};
