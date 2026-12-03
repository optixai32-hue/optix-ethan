/**
 * Previous-visual candidates for in-chat continuation (edit / animate).
 * The local persistence stores generated files inside the packet stream, so
 * the message map is rebuilt with `files` extracted from those packets.
 */

export interface VisualFileRef {
  type?: string;
  url?: string;
  id?: string;
  name?: string;
}

export interface VisualMessage {
  role: string;
  parentId?: string | null;
  timestamp?: number;
  message_index?: number;
  message?: string;
  files?: VisualFileRef[];
}

/** Walk the parentId chain from the current user message, newest → oldest. */
export function getMessageList(
  messagesMap: Record<string, VisualMessage> | null | undefined,
  messageId: string | null | undefined,
): VisualMessage[] {
  if (!messagesMap) return [];
  let current = messageId != null ? messagesMap[messageId] : undefined;
  if (!current) return [];
  const messageList: VisualMessage[] = [];
  const visited = new Set<string>();
  let mid: string | null | undefined = messageId;
  while (current && mid != null && !visited.has(mid)) {
    visited.add(mid);
    messageList.push(current);
    mid = current.parentId ?? undefined;
    current = mid != null ? messagesMap[mid] : undefined;
  }
  return messageList;
}

/** True when a history message is an assistant turn carrying image files. */
export function hasImageFiles(m: VisualMessage | null | undefined): boolean {
  return (
    !!m &&
    m.role === "assistant" &&
    (Array.isArray(m.files) ? m.files : []).some(
      (file) => file?.type === "image" && (file.url || file.id),
    )
  );
}

/**
 * Candidate order (newest → oldest) for the previous-visual walks.
 * parentId chain first; chronological fallback for legacy parentless
 * histories.
 */
export function previousVisualCandidates(
  map: Record<string, VisualMessage>,
  userMessageId: string,
): VisualMessage[] {
  const chain = getMessageList(map, userMessageId);
  if (chain.some((message) => hasImageFiles(message))) return chain;
  const chronological = Object.values(map ?? {})
    .filter((message) => hasImageFiles(message))
    .sort(
      (a, b) =>
        (a.timestamp ?? a.message_index ?? 0) - (b.timestamp ?? b.message_index ?? 0),
    )
    .reverse();
  return chronological;
}

/** Extract generated image references from a persisted assistant packet list. */
export function imageFilesFromPackets(packets: unknown): VisualFileRef[] {
  const files: VisualFileRef[] = [];
  if (!Array.isArray(packets)) return files;
    for (const packet of packets) {
    try {
      const outer = packet as { type?: string; packet?: string };
      const raw = outer.packet;
      const obj = raw ? JSON.parse(raw) : packet;
      if ((outer.type ?? obj?.type) !== "image_generation_final") continue;
      for (const image of obj.images ?? []) {
        if (image?.url) {
          files.push({
            type: "image",
            url: image.url,
            id: image.file_id,
            name: image.revised_prompt,
          });
        }
      }
    } catch {
      // Ignore malformed history packets.
    }
  }
  return files;
}

/** Extract generated video references from a persisted assistant packet list. */
export function videoFilesFromPackets(packets: unknown): VisualFileRef[] {
  const files: VisualFileRef[] = [];
  if (!Array.isArray(packets)) return files;
  for (const packet of packets) {
    try {
      const outer = packet as { type?: string; packet?: string };
      const raw = outer.packet;
      const obj = raw ? JSON.parse(raw) : packet;
      if ((outer.type ?? obj?.type) !== "video_generation_final") continue;
      for (const video of obj.videos ?? []) {
        if (video?.url || video?.file_id) {
          files.push({
            type: "video",
            url: video.url,
            id: video.file_id,
            name: video.title,
          });
        }
      }
    } catch {
      // Ignore malformed history packets.
    }
  }
  return files;
}
