/**
 * Nelth-IA Images — shared types (standalone bundle, adapted to Next.js).
 */

export type ImagineStatus = "generating" | "processing" | "completed" | "failed";
export type ImaginePhase = "sending" | "generating" | "image" | null;
export type ImagineSource = "generate" | "edit" | "variation" | "upload";

export interface ImagineItem {
  id: string;
  prompt?: string | null;
  name?: string | null;
  url?: string | null;
  status: ImagineStatus;
  phase?: ImaginePhase | null;
  aspect_ratio?: string | null;
  source?: ImagineSource | null;
  meta?: Record<string, unknown> | null;
  favorite?: boolean;
  width?: number;
  height?: number;
  created_at?: number;
  error?: string | null;
}

export interface ImagineCapabilities {
  engine: string;
  features: {
    textToImage: boolean;
    imageToImage: boolean;
    variations: boolean;
    editing: boolean;
    uploads: boolean;
  };
  aspectRatioMode: "exact" | "creative-hint" | "none";
  aspectRatios: string[];
  maxCount: number;
}
