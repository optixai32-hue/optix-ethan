/**
 * Nelth-IA Images — API client adapted to the Next.js app.
 *
 * No Open WebUI / Python backend: the generation calls go to our own Node
 * routes (`/api/image/edit`, `/api/video/generate`) and the item library is
 * persisted in localStorage (safe on Vercel serverless — no in-memory store).
 * The public exports keep the same shape as the original bundle so the whole
 * Images UI works unchanged.
 */

import type { ImagineCapabilities, ImagineItem } from "@/lib/images/types";

export type MediaKind = "image" | "video" | "gif";
export type ImagineModel = "v2" | "v3";
export type VideoResolutionChoice = "480p" | "720p";

const STORAGE_KEY = "nelth-images-items-v1";

/** Open WebUI token helper kept for API compatibility — our auth is Firebase/cookie. */
export function getToken(): string | null {
  return null;
}

export class ImagesApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `item-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function readStore(): ImagineItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ImagineItem[]) : [];
  } catch {
    return [];
  }
}

function writeStore(items: ImagineItem[]): void {
  if (typeof window === "undefined") return;
  try {
    // Keep the store small: data URLs from imports can be large.
    const trimmed = items.slice(0, 160);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    /* quota exceeded — keep the in-memory list for this session */
  }
}

function mergeItems(items: ImagineItem[]): void {
  const map = new Map(readStore().map((i) => [i.id, i]));
  for (const item of items) map.set(item.id, item);
  writeStore([...map.values()].sort((a, b) => (b.created_at ?? 0) - (a.created_at ?? 0)));
}

export const IMAGINE_CAPABILITIES: ImagineCapabilities = {
  engine: "nelth-v3",
  features: {
    textToImage: true,
    imageToImage: true,
    variations: true,
    editing: true,
    uploads: true,
  },
  aspectRatioMode: "exact",
  aspectRatios: ["1:1", "3:2", "2:3", "4:3", "3:4", "16:9", "9:16", "21:9"],
  maxCount: 4,
};

export async function fetchCapabilities(): Promise<ImagineCapabilities> {
  return IMAGINE_CAPABILITIES;
}

export async function fetchItems(_limit = 120): Promise<ImagineItem[]> {
  return readStore();
}

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    let detail = `Error ${response.status}`;
    try {
      const payload = (await response.json()) as { detail?: unknown; message?: unknown };
      if (typeof payload?.detail === "string") detail = payload.detail;
      else if (typeof payload?.message === "string") detail = payload.message;
    } catch {
      /* non-JSON */
    }
    throw new ImagesApiError(response.status, detail);
  }
  return (await response.json()) as T;
}

export interface GenerateInput {
  prompt: string;
  kind?: MediaKind;
  model?: ImagineModel;
  resolution?: VideoResolutionChoice;
  aspectRatio?: string;
  style?: string;
  n?: number;
  sourceImages?: Array<{ id?: string; url?: string; name?: string; type?: string }>;
}

export async function generate(input: GenerateInput): Promise<ImagineItem[]> {
  const kind = input.kind ?? "image";
  const count = Math.max(1, Math.min(input.n ?? 1, 4));
  const prompt = input.prompt.trim();
  const sourceUrls = (input.sourceImages ?? [])
    .map((source) => source.url)
    .filter((url): url is string => Boolean(url));

  let urls: string[];
  let fileIds: string[] = [];

  if (kind === "video") {
    const result = await postJson<{
      url?: string;
      urls?: string[];
      file_id?: string;
      file_ids?: string[];
      detail?: string;
    }>("/api/video/generate", {
      prompt,
      aspectRatio: input.aspectRatio ?? "16:9",
      resolution: input.resolution ?? "480p",
      variations: count,
      sourceUrl: sourceUrls[0],
    });
    urls = Array.isArray(result.urls) && result.urls.length
      ? result.urls
      : result.url
        ? [result.url]
        : [];
    fileIds = result.file_ids ?? (result.file_id ? [result.file_id] : []);
  } else {
    const result = await postJson<{
      url?: string;
      urls?: string[];
      file_id?: string;
      file_ids?: string[];
      reply?: string;
      detail?: string;
    }>("/api/image/edit", {
      prompt,
      sourceUrls,
      count,
      aspectRatio: input.aspectRatio,
    });
    urls = Array.isArray(result.urls) && result.urls.length
      ? result.urls
      : result.url
        ? [result.url]
        : [];
    fileIds = result.file_ids ?? (result.file_id ? [result.file_id] : []);
    if (!urls.length && result.reply) {
      throw new ImagesApiError(502, result.reply);
    }
  }

  if (!urls.length) {
    throw new ImagesApiError(502, "Unexpected server response — no media queued.");
  }

  const now = Math.floor(Date.now() / 1000);
  const items: ImagineItem[] = urls.map((url, index) => ({
    id: newId(),
    prompt: input.prompt,
    url,
    status: "completed",
    phase: "image",
    aspect_ratio: input.aspectRatio ?? "1:1",
    source: "generate",
    meta: { kind, model: input.model ?? "v3", file_id: fileIds[index] },
    created_at: now,
  }));
  mergeItems(items);
  return items;
}

async function editWithSource(
  source: ImagineItem,
  prompt: string,
  sourceKind: "edit" | "variation",
): Promise<ImagineItem> {
  const kind = (source.meta as Record<string, unknown> | null)?.kind;
  if (kind === "video") {
    throw new ImagesApiError(400, "Videos cannot be edited here.");
  }
  const result = await postJson<{
    url?: string;
    urls?: string[];
    file_id?: string;
    reply?: string;
    detail?: string;
  }>("/api/image/edit", {
    prompt,
    sourceUrls: source.url ? [source.url] : [],
    count: 1,
    // Keep the source framing: without it the gateway defaults to 1:1 and
    // every edit comes back square even when the original was portrait/wide.
    aspectRatio: source.aspect_ratio,
  });
  if (!result.urls?.length && !result.url && result.reply) {
    throw new ImagesApiError(502, result.reply);
  }
  const url = result.urls?.[0] ?? result.url;
  if (!url) throw new ImagesApiError(502, "Unexpected server response — edit not queued.");
  const item: ImagineItem = {
    id: newId(),
    prompt,
    url,
    status: "completed",
    phase: "image",
    aspect_ratio: source.aspect_ratio ?? "1:1",
    source: sourceKind,
    meta: { kind: "image", file_id: result.file_id },
    created_at: Math.floor(Date.now() / 1000),
  };
  mergeItems([item]);
  return item;
}

export async function editItem(itemId: string, prompt: string): Promise<ImagineItem> {
  const source = readStore().find((item) => item.id === itemId);
  if (!source) throw new ImagesApiError(404, "Source image not found.");
  return editWithSource(source, prompt, "edit");
}

export async function variationItem(itemId: string): Promise<ImagineItem> {
  const source = readStore().find((item) => item.id === itemId);
  if (!source) throw new ImagesApiError(404, "Source image not found.");
  return editWithSource(source, source.prompt ?? "Variation of the image", "variation");
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error(`Unable to read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

export async function uploadImage(file: File): Promise<ImagineItem> {
  const url = await readAsDataUrl(file);
  const item: ImagineItem = {
    id: newId(),
    name: file.name,
    prompt: file.name,
    url,
    status: "completed",
    source: "upload",
    aspect_ratio: "1:1",
    meta: { kind: "image", name: file.name },
    created_at: Math.floor(Date.now() / 1000),
  };
  mergeItems([item]);
  return item;
}

export async function patchItem(
  id: string,
  body: { name?: string; favorite?: boolean },
): Promise<ImagineItem> {
  const current = readStore().find((item) => item.id === id);
  if (!current) throw new ImagesApiError(404, "Not found.");
  const patched: ImagineItem = { ...current, ...body };
  mergeItems([patched]);
  return patched;
}

export async function deleteItem(id: string): Promise<void> {
  writeStore(readStore().filter((item) => item.id !== id));
}

// ---------------------------------------------------------------------------
// Media bytes — direct URLs (our generated files are publicly reachable).
// ---------------------------------------------------------------------------

export function peekImage(path: string): string | null {
  return path || null;
}

export async function authImageUrl(path: string): Promise<string | null> {
  return path || null;
}

export async function downloadImage(path: string, filename: string): Promise<boolean> {
  if (!path) return false;
  try {
    const response = await fetch(path);
    if (!response.ok) return false;
    const blob = await response.blob();
    if (!blob.size) return false;
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename || "image.png";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return true;
  } catch {
    return false;
  }
}
