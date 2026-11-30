import React, { useEffect, useMemo } from "react";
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
  const { videos, phase, isGenerating, isComplete } = constructCurrentVideoState(
    packets,
  );

  useEffect(() => {
    if (isComplete || videos.length > 0) onComplete();
  }, [isComplete, videos.length, onComplete]);

  const status = useMemo(() => {
    if (videos.length > 0) return "Generated video";
    const ratio = phase?.match(/\b(16:9|1:1|9:16)\b/)?.[1] ?? null;
    const ratioTag = ratio ? ` (${ratio})` : "";
    return `Generating video${ratioTag}${phase ? ` · ${phase}` : "…"}`;
  }, [videos.length, phase]);

  if (renderType === RenderType.FULL) {
    if (isGenerating || videos.length === 0) {
      return children([
        {
          icon: SvgImage,
          status,
          supportsCollapsible: false,
          content: <div className="flex flex-col" />,
        },
      ]);
    }
    const video = videos[0];
    return children([
      {
        icon: SvgImage,
        status,
        supportsCollapsible: false,
        content: (
          <div className="flex flex-col my-1 w-60 max-w-full sm:w-72">
            <video
              src={video?.url}
              aria-label={video?.title ?? "AI generated video"}
              controls
              loop
              muted
              playsInline
              preload="metadata"
              className="h-full w-full rounded-12"
            />
          </div>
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
