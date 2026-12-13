import React, { useEffect, useMemo, useState } from "react";
import { ImageGeneration } from "@/components/agents/image-generation";
import { SvgImage } from "@opal/icons";
import {
  PacketType,
  VideoGenerationToolPacket,
  VideoGenerationToolStart,
  VideoGenerationToolDelta,
  VideoGenerationHeartbeat,
  GeneratedVideo,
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

  let ratio: string | null = null;
  let batchId: string | null = null;
  for (const hb of heartbeats) {
    if (hb.aspect_ratio === "16:9" || hb.aspect_ratio === "1:1" || hb.aspect_ratio === "9:16") {
      ratio = hb.aspect_ratio;
    } else if (hb.phase) {
      const m = hb.phase.match(/\b(16:9|1:1|9:16)\b/)?.[1];
      if (m) ratio = m;
    }
    if (typeof hb.batch_id === "string" && hb.batch_id) {
      batchId = hb.batch_id;
    }
  }

  return {
    videos: deltas.flatMap((delta) => delta?.videos || []),
    phase: heartbeats.at(-1)?.phase ?? null,
    ratio,
    batchId,
    isGenerating: !!start && !end,
    isComplete: !!start && !!end,
  };
}

/** Native video rendering: displays the animated card during `sending`/`rendering`
 * and seamlessly polls `/api/chat/video-status/:batchId` every 5s if the stream
 * finishes or disconnects while rendering is still in progress. */
export const VideoToolRenderer: MessageRenderer<
  VideoGenerationToolPacket,
  {}
> = ({ packets, onComplete, renderType, stopPacketSeen, children }) => {
  const { videos, phase, ratio, batchId, isComplete } = constructCurrentVideoState(
    packets,
  );
  const [polledVideo, setPolledVideo] = useState<GeneratedVideo | null>(null);
  const [polledError, setPolledError] = useState<string | null>(null);

  const errorText = packets
    .filter((packet) => packet.obj.type === PacketType.ERROR)
    .map((packet) => {
      const obj = packet.obj as { error?: string; detail?: string };
      return obj.error || obj.detail || "";
    })
    .filter(Boolean)
    .at(-1);

  const effectiveVideos = useMemo(
    () => (videos.length > 0 ? videos : polledVideo ? [polledVideo] : []),
    [videos, polledVideo],
  );
  const streamEndedWithoutVideo =
    (isComplete || stopPacketSeen) && effectiveVideos.length === 0 && !errorText;
  const effectiveError =
    errorText ||
    polledError ||
    (streamEndedWithoutVideo && !batchId
      ? "Video generation interrupted before completion."
      : "");

  // If the chat stream completed (handoff) or was cut off while a batchId exists,
  // poll the lightweight status endpoint every 5 seconds until completion.
  useEffect(() => {
    if (!streamEndedWithoutVideo || !batchId || polledVideo || polledError) {
      return;
    }
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let transientErrors = 0;
    let polls = 0;
    const maxPolls = 48; // ~4 minutes of extra 5s client polling

    const pollOnce = async () => {
      if (cancelled) return;
      if (polls >= maxPolls) {
        setPolledError("Video generation timed out while waiting for rendering");
        return;
      }
      polls += 1;
      try {
        const chatId =
          typeof window !== "undefined"
            ? new URLSearchParams(window.location.search).get("chatId")
            : null;
        const qs = chatId ? `?chat_session_id=${encodeURIComponent(chatId)}` : "";
        const res = await fetch(
          `/api/chat/video-status/${encodeURIComponent(batchId)}${qs}`,
          { credentials: "include" },
        );
        const data = (await res.json().catch(() => null)) as
          | {
              status?: string;
              video?: GeneratedVideo;
              error?: string;
            }
          | null;
        if (cancelled) return;
        if (res.ok && data?.status === "completed" && data.video) {
          setPolledVideo(data.video);
          return;
        }
        if (data?.status === "error") {
          setPolledError(data.error || "Video generation failed");
          return;
        }
        if (!res.ok || data?.status === "transient_error") {
          if (++transientErrors >= 6) {
            setPolledError(
              data?.error || `Video status check failed (HTTP ${res.status})`,
            );
            return;
          }
        } else {
          transientErrors = 0;
        }
      } catch (err) {
        if (cancelled) return;
        if (++transientErrors >= 6) {
          setPolledError(
            err instanceof Error ? err.message : "Video status polling failed",
          );
          return;
        }
      }
      if (!cancelled) {
        timer = setTimeout(() => void pollOnce(), 5_000);
      }
    };

    void pollOnce();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [streamEndedWithoutVideo, batchId, polledVideo, polledError]);

  useEffect(() => {
    if (isComplete || effectiveVideos.length > 0) onComplete();
  }, [isComplete, effectiveVideos.length, onComplete]);

  const status = useMemo(() => {
    if (effectiveVideos.length > 0) return "Generated video";
    if (effectiveError) return "Failed to generate video";
    const cleanPhase = phase
      ?.replace(/^(?:16:9|1:1|9:16)\s*·\s*/i, "")
      .trim();
    const ratioTag = ratio ? ` (${ratio})` : "";
    return `Generating video${ratioTag}${cleanPhase ? ` · ${cleanPhase}` : "…"}`;
  }, [effectiveVideos.length, effectiveError, phase, ratio]);

  if (renderType === RenderType.FULL) {
    const video = effectiveVideos[0];
    if (effectiveError && !video) {
      return children([
        {
          icon: SvgImage,
          status,
          supportsCollapsible: false,
          content: (
            <div className="w-60 max-w-full rounded-12 border border-status-error-02 bg-status-error-00 px-3 py-2 text-sm text-status-error-05 sm:w-72">
              {effectiveError}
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
        content: (
          <ImageGeneration
            status={effectiveError && !video ? "error" : video ? "complete" : "generating"}
            prompt={video?.title}
            resolution={ratio === "9:16" ? "720 × 1280" : ratio === "1:1" ? "1024 × 1024" : "1280 × 720"}
            aspectRatio={ratio === "9:16" ? "9 / 16" : ratio === "1:1" ? "1 / 1" : "16 / 9"}
            size="fluid"
            statusText={status}
          >
            {video ? (
              <video
                src={
                  video.url ||
                  (video.file_id
                    ? `/api/chat/file/${encodeURIComponent(video.file_id)}`
                    : undefined)
                }
                aria-label={video.title ?? "AI generated video"}
                controls
                loop
                muted
                playsInline
                autoPlay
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
      status,
      supportsCollapsible: false,
      content: <div />,
    },
  ]);
};
