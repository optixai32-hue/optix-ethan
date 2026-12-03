import React, { useEffect, useMemo } from "react";
import AiImageCard from "../../../components/tools/AiImageCard";
import { SvgImage } from "@opal/icons";
import {
  PacketType,
  VideoGenerationToolPacket,
  VideoGenerationToolStart,
  VideoGenerationToolDelta,
  VideoGenerationHeartbeat,
  SectionEnd,
} from "../../../services/streamingModels";
import {
  MessageRenderer,
  RenderType,
} from "@/app/app/message/messageComponents/types";

function constructCurrentVideoState(packets: VideoGenerationToolPacket[]) {
  const start = packets.find(
    (packet) => packet.obj.type === PacketType.VIDEO_GENERATION_TOOL_START,
  )?.obj as VideoGenerationToolStart | null;
  const deltas = packets
    .filter(
      (packet) => packet.obj.type === PacketType.VIDEO_GENERATION_TOOL_DELTA,
    )
    .map((packet) => packet.obj as VideoGenerationToolDelta);
  const heartbeats = packets
    .filter(
      (packet) => packet.obj.type === PacketType.VIDEO_GENERATION_HEARTBEAT,
    )
    .map((packet) => packet.obj as VideoGenerationHeartbeat);
  const end = packets.find(
    (packet) =>
      packet.obj.type === PacketType.SECTION_END ||
      packet.obj.type === PacketType.ERROR,
  )?.obj as SectionEnd | null;
  return {
    videos: deltas.flatMap((delta) => delta?.videos || []),
    phase: heartbeats.at(-1)?.phase ?? null,
    isGenerating: !!start && !end,
    isComplete: !!start && !!end,
  };
}

/** Native video rendering: the DOM scanner attaches the animated card to the
 * live "Generating video (ratio) · phase" status and reveals the clip. */
export const VideoToolRenderer: MessageRenderer<
  VideoGenerationToolPacket,
  {}
> = ({ packets, onComplete, renderType, children }) => {
  const { videos, phase, isComplete } = constructCurrentVideoState(
    packets,
  );

  const errorText = packets
    .filter((packet) => packet.obj.type === PacketType.ERROR)
    .map((packet) => {
      const obj = packet.obj as { error?: string; detail?: string };
      return obj.error || obj.detail || "";
    })
    .filter(Boolean)
    .at(-1);

  useEffect(() => {
    if (isComplete || videos.length > 0) onComplete();
  }, [isComplete, videos.length, onComplete]);

  const status = useMemo(() => {
    if (videos.length > 0) return "Generated video";
    if (errorText) return "Failed to generate video";
    const ratio = phase?.match(/\b(16:9|1:1|9:16)\b/)?.[1] ?? null;
    const ratioTag = ratio ? ` (${ratio})` : "";
    return `Generating video${ratioTag}${phase ? ` · ${phase}` : "…"}`;
  }, [videos.length, errorText, phase]);

  if (renderType === RenderType.FULL) {
    const video = videos[0];
    if (errorText && !video) {
      return children([
        {
          icon: SvgImage,
          status,
          supportsCollapsible: false,
          content: (
            <div className="w-60 max-w-full rounded-12 border border-status-error-02 bg-status-error-00 px-3 py-2 text-sm text-status-error-05 sm:w-72">
              {errorText}
            </div>
          ),
        },
      ]);
    }
    const ratio = phase?.match(/\b(16:9|1:1|9:16)\b/)?.[1] ?? null;
    return children([
      {
        icon: SvgImage,
        status,
        supportsCollapsible: false,
        content: (
          <AiImageCard
            video
            imageDone={!!video}
            imageSrc={video?.url}
            fallbackSrc={
              video?.file_id
                ? `/api/chat/file/${encodeURIComponent(video.file_id)}`
                : undefined
            }
            imageAlt={video?.title ?? "AI generated video"}
            label={status}
            doneLabel="Generated"
            ratio={ratio}
          />
        ),
      },
    ]);
  }

  return children([
    {
      icon: SvgImage,
      status,
      supportsCollapsible: false,
      content: <div />,
    },
  ]);
};
