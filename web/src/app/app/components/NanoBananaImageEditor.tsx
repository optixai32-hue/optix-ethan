"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowLeft,
  ArrowUp,
  Check,
  ChevronRight,
  Download,
  MoreHorizontal,
  Plus,
  Redo2,
  RotateCcw,
  Square,
  Undo2,
  X,
} from "lucide-react";
import {
  ASPECT_RATIO_OPTIONS,
  type AspectRatioOption,
  DEFAULT_DETECTED_SEGMENTS,
  type DetectedSegment,
  EDITOR_TOOLS,
  type EditHistoryState,
  type EditorToolId,
  STYLE_PRESETS,
  type StylePreset,
  canRedoHistory,
  canUndoHistory,
  createInitialHistory,
  deriveAmbientBackdropFromRgb,
  getAspectClassForRatio,
  getBrushRadiusFromSlider,
  pushEditHistory,
  redoEditHistory,
  undoEditHistory,
} from "@/utils/nanoBananaEditor";
import {
  applyMockDescribeEdit,
  applyMockEraseMask,
  applyMockResizeEdit,
  applyMockStyleEdit,
  sampleDominantRgb,
} from "@/utils/nanoBananaCanvasEdit";

interface NanoBananaImageEditorProps {
  initialSrc: string;
  initialPrompt?: string;
  mockMode: boolean;
  onClose: () => void;
  onSaveToChat: (editedSrc: string, editSummary: string) => void;
}

const DESCRIBE_QUICK_IDEAS = [
  "Changer le fond en noir",
  "Ajouter une lumière dorée chaleureuse",
  "Passer en style noir et blanc",
  "Ajouter une aura bleu ciel",
];

function GeminiEditorToolIcon({ id }: { id: EditorToolId }) {
  switch (id) {
    case "describe":
      return (
        <svg viewBox="0 0 24 24" fill="none" className="h-[19px] w-[19px]" aria-hidden="true">
          <rect x="4" y="5" width="14" height="14" rx="4" stroke="currentColor" strokeWidth="1.75" />
          <path d="M17.5 2.5 C17.9 5.2, 19.3 6.6, 22 7 C19.3 7.4, 17.9 8.8, 17.5 11.5 C17.1 8.8, 15.7 7.4, 13 7 C15.7 6.6, 17.1 5.2, 17.5 2.5 Z" fill="currentColor" />
          <circle cx="9.2" cy="10.2" r="1.3" fill="currentColor" />
          <path d="M6.2 16.2 L10 12.6 L12.5 14.8 L14.5 13.2 L16.2 16.2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "style":
      return (
        <svg viewBox="0 0 24 24" fill="none" className="h-[19px] w-[19px]" aria-hidden="true">
          <path d="M18.6 3.6 C19.6 4.6, 19.6 6.2, 18.6 7.2 L10.4 15.4 L6.8 11.8 L15 3.6 C16 2.6, 17.6 2.6, 18.6 3.6 Z" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M7 12.2 C5 12.8, 4.2 14.6, 4.2 16.4 C4.2 17.8, 3.2 18.8, 2.5 19.2 C4.6 19.9, 7.6 19.5, 9.2 17.9 C10.1 17, 10.4 15.8, 10.2 15" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "select":
      return (
        <svg viewBox="0 0 24 24" fill="none" className="h-[19px] w-[19px]" aria-hidden="true">
          <circle cx="11" cy="11" r="7.2" stroke="currentColor" strokeWidth="1.75" strokeDasharray="2.5 2.5" />
          <path d="M12.5 12.5 L20 15.6 L16.5 16.8 L15.3 20.3 Z" fill="currentColor" />
        </svg>
      );
    case "resize":
      return (
        <svg viewBox="0 0 24 24" fill="none" className="h-[19px] w-[19px]" aria-hidden="true">
          <rect x="4" y="6" width="16" height="12" rx="4.5" stroke="currentColor" strokeWidth="1.75" />
          <path d="M8 9.5 L8 14.5 M16 9.5 L16 14.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.55" />
        </svg>
      );
    case "erase":
      return (
        <svg viewBox="0 0 24 24" fill="none" className="h-[19px] w-[19px]" aria-hidden="true">
          <rect x="6" y="4.5" width="12" height="5.5" rx="1.5" stroke="currentColor" strokeWidth="1.65" />
          <path d="M9.5 4.8 V9.7 M14.5 4.8 V9.7 M6.5 7.2 H17.5" stroke="currentColor" strokeWidth="1.2" opacity="0.7" />
          <path d="M7.2 10 L5 18.2 C4.8 18.9, 5.4 19.5, 6.2 19.5 H17.8 C18.6 19.5, 19.2 18.9, 19 18.2 L16.8 10" stroke="currentColor" strokeWidth="1.65" strokeLinejoin="round" />
          <path d="M10 14.5 V19 M14 14.5 V19" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
  }
}

function RatioShapeIcon({ id }: { id: AspectRatioOption["id"] }) {
  switch (id) {
    case "16:9":
      return <span aria-hidden="true" className="inline-block h-[11px] w-[20px] rounded-[3px] border-[1.5px] border-current" />;
    case "4:3":
      return <span aria-hidden="true" className="inline-block h-[13px] w-[18px] rounded-[3px] border-[1.5px] border-current" />;
    case "1:1":
      return <span aria-hidden="true" className="inline-block h-[15px] w-[15px] rounded-[3px] border-[1.5px] border-current" />;
    case "3:4":
      return <span aria-hidden="true" className="inline-block h-[18px] w-[13px] rounded-[3px] border-[1.5px] border-current" />;
    case "9:16":
      return <span aria-hidden="true" className="inline-block h-[20px] w-[11px] rounded-[3px] border-[1.5px] border-current" />;
  }
}

interface HorizontalScrollStripProps {
  as?: "div" | "nav";
  ariaLabel?: string;
  className?: string;
  children: React.ReactNode;
}

function HorizontalScrollStrip({
  as = "div",
  ariaLabel,
  className = "",
  children,
}: HorizontalScrollStripProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const suppressClickRef = useRef(false);
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => () => cleanupRef.current?.(), []);

  const handleMouseDown = (e: React.MouseEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    const el = containerRef.current;
    if (!el) return;
    cleanupRef.current?.();
    const startX = e.clientX;
    const startScrollLeft = el.scrollLeft;
    let moved = false;
    const onMouseMove = (moveEvent: MouseEvent) => {
      const dx = moveEvent.clientX - startX;
      if (Math.abs(dx) > 5) {
        moved = true;
        suppressClickRef.current = true;
        el.scrollLeft = startScrollLeft - dx;
      }
    };
    const cleanup = () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      cleanupRef.current = null;
    };
    const onMouseUp = () => {
      cleanup();
      if (moved) window.setTimeout(() => { suppressClickRef.current = false; }, 60);
    };
    cleanupRef.current = cleanup;
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLElement>) => {
    if (suppressClickRef.current) {
      e.preventDefault();
      e.stopPropagation();
      suppressClickRef.current = false;
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLElement>) => {
    const el = containerRef.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) el.scrollLeft += e.deltaY;
  };

  const Tag = as;
  return (
    <Tag
      ref={containerRef as React.RefObject<never>}
      aria-label={ariaLabel}
      onMouseDown={handleMouseDown}
      onClickCapture={handleClickCapture}
      onWheel={handleWheel}
      className={`nb-no-scrollbar overflow-x-auto touch-pan-x overscroll-x-contain cursor-grab active:cursor-grabbing ${className}`}
    >
      {children}
    </Tag>
  );
}

/** The live AI agent discussed the image model's text reply instead of
 *  producing an image — show the discussion, don't swap in the old picture. */
class AgentTextError extends Error {
  constructor(public readonly reply: string) {
    super(reply);
    this.name = "AgentTextError";
  }
}

const DITHER_GAP = 10;
const TWO_PI = Math.PI * 2;

/**
 * The chat ImageGeneration dither field (same Lissajous lap + travelling
 * wave + proximity displacement), drawn in white across the whole image over
 * the blurred source. Drawn directly on a canvas so no CSS mask or theme class
 * can hide it.
 */
function FrameDitherOverlay() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    let frame = 0;
    let width = 0;
    let height = 0;
    const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width || canvas.clientWidth || 280;
      height = rect.height || canvas.clientHeight || 420;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      pointer.x = width / 2;
      pointer.y = height / 2;
    };

    const draw = (time: number) => {
      context.clearRect(0, 0, width, height);
      const angle = time / 1800;
      pointer.targetX = width / 2 + Math.cos(angle) * width * 0.42;
      pointer.targetY = height / 2 + Math.sin(angle * 2) * height * 0.42;
      pointer.x += (pointer.targetX - pointer.x) * 0.08;
      pointer.y += (pointer.targetY - pointer.y) * 0.08;

      const radius = Math.min(width, height) * 0.55;
      const columns = Math.ceil(width / DITHER_GAP) + 1;
      const rows = Math.ceil(height / DITHER_GAP) + 1;
      const offsetX = (width - (columns - 1) * DITHER_GAP) / 2;
      const offsetY = (height - (rows - 1) * DITHER_GAP) / 2;
      context.fillStyle = "#ffffff";
      context.shadowColor = "rgba(0, 0, 0, 0.5)";
      context.shadowBlur = 3;

      for (let row = 0; row < rows; row += 1) {
        for (let column = 0; column < columns; column += 1) {
          const anchorX = offsetX + column * DITHER_GAP;
          const anchorY = offsetY + row * DITHER_GAP;
          const wave = Math.sin(time / 1400 + column * 0.28 + row * 0.22);
          const ax = anchorX + wave * 1.4;
          const ay = anchorY - wave * 1.2;
          const deltaX = ax - pointer.x;
          const deltaY = ay - pointer.y;
          const distance = Math.hypot(deltaX, deltaY);
          const proximity = Math.max(0, 1 - distance / radius);
          const influence = proximity * proximity * (3 - 2 * proximity);
          const displacement = influence * influence * 9;
          const x = ax + (distance > 0 ? deltaX / distance : 0) * displacement;
          const y = ay + (distance > 0 ? deltaY / distance : 0) * displacement;
          const dotRadius = Math.max(0.9, 0.65 + influence * 0.85 + wave * 0.08);

          // Visible all around the frame, with a subtle brighter travelling
          // cluster (as in the chat animation) instead of one-sided dots.
          context.globalAlpha = Math.max(
            0,
            Math.min(1, 0.72 + influence * 0.28),
          );
          context.beginPath();
          context.arc(x, y, dotRadius, 0, TWO_PI);
          context.fill();
        }
      }
      context.globalAlpha = 1;
      frame = window.requestAnimationFrame(draw);
    };

    resize();
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(resize);
    observer?.observe(canvas);
    draw(0);

    return () => {
      window.cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-20 h-full w-full rounded-[32px]"
    />
  );
}

export function NanoBananaImageEditor({
  initialSrc,
  initialPrompt = "",
  mockMode,
  onClose,
  onSaveToChat,
}: NanoBananaImageEditorProps) {
  const reducedMotion = Boolean(useReducedMotion());
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(min-width: 768px)").matches
      : true,
  );
  const mobileTabRefs = useRef<Partial<Record<EditorToolId, HTMLButtonElement | null>>>({});
  const stageSwipeStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(min-width: 768px)");
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  const [history, setHistory] = useState<EditHistoryState>(() => createInitialHistory(initialSrc));
  const currentEntry =
    history.entries[history.index] ??
    ({ src: initialSrc, aspectClass: "aspect-square", ratioId: "1:1", label: "Original" } as const);

  // Detect the real dimensions of the currently displayed image (original AND
  // edited result) so the preview never falls back to a cropped 1:1 square.
  // Only an explicit ratio change (pendingRatioId) overrides this.
  const [naturalAspect, setNaturalAspect] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    const image = new Image();
    image.onload = () => {
      if (alive && image.naturalWidth > 0 && image.naturalHeight > 0) {
        setNaturalAspect(`${image.naturalWidth} / ${image.naturalHeight}`);
      }
    };
    image.src = currentEntry.src;
    return () => {
      alive = false;
    };
  }, [currentEntry.src]);
  const [activeTool, setActiveTool] = useState<EditorToolId>("describe");
  const [hoveredTool, setHoveredTool] = useState<EditorToolId | null>(null);
  const [describeInput, setDescribeInput] = useState("");
  const [showDescribeIdeas, setShowDescribeIdeas] = useState(false);
  const [ambientColors, setAmbientColors] = useState<{
    primary: string;
    secondary: string;
    glow: string;
  }>({ primary: "rgb(74, 24, 24)", secondary: "rgb(20, 8, 8)", glow: "rgba(180, 72, 68, 0.36)" });
  const [isDrawerLoading, setIsDrawerLoading] = useState(false);
  const [processingKind, setProcessingKind] = useState<null | "describe" | "style" | "scan" | "resize" | "erase">(null);
  const [processingLabel, setProcessingLabel] = useState("");
  const [styleWashHex, setStyleWashHex] = useState<string>("#3B82F6");
  const [selectedStyleId, setSelectedStyleId] = useState<StylePreset["id"] | null>(null);
  const [detectedSegments, setDetectedSegments] = useState<DetectedSegment[]>([]);
  const [focusedSegment, setFocusedSegment] = useState<DetectedSegment | null>(null);
  const [hoveredSegmentId, setHoveredSegmentId] = useState<string | null>(null);
  const [segmentPrompt, setSegmentPrompt] = useState("");
  const [pendingRatioId, setPendingRatioId] = useState<AspectRatioOption["id"] | null>(null);
  const [brushSlider, setBrushSlider] = useState(52);
  const brushRadius = getBrushRadiusFromSlider(brushSlider);
  const [hasEraseStrokes, setHasEraseStrokes] = useState(false);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const solidMaskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [agentReply, setAgentReply] = useState<string | null>(null);
  const isBusy = processingKind !== null;

  useEffect(() => {
    let cancelled = false;
    void sampleDominantRgb(currentEntry.src).then(([r, g, b]) => {
      if (!cancelled) setAmbientColors(deriveAmbientBackdropFromRgb(r, g, b));
    });
    return () => { cancelled = true; };
  }, [currentEntry.src]);

  const handleBackOrSave = useCallback(() => {
    if (history.index > 0) onSaveToChat(currentEntry.src, currentEntry.label);
    else onClose();
  }, [currentEntry.label, currentEntry.src, history.index, onClose, onSaveToChat]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (moreMenuOpen) setMoreMenuOpen(false);
        else handleBackOrSave();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleBackOrSave, moreMenuOpen]);

  const clearEraseCanvas = useCallback(() => {
    for (const canvas of [maskCanvasRef.current, solidMaskCanvasRef.current]) {
      if (canvas) canvas.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
    }
    setHasEraseStrokes(false);
    lastPointRef.current = null;
    isDrawingRef.current = false;
  }, []);

  const handleSelectTool = (tool: EditorToolId) => {
    if (isBusy) return;
    setEditorError(null);
    setHoveredTool(null);
    setFocusedSegment(null);
    setShowDescribeIdeas(false);
    if (tool !== "erase") clearEraseCanvas();
    setActiveTool(tool);
    if (!isDesktop) {
      mobileTabRefs.current[tool]?.scrollIntoView?.({
        behavior: "smooth",
        inline: "center",
        block: "nearest",
      });
    }
    if (tool === "style") {
      setIsDrawerLoading(true);
      window.setTimeout(() => setIsDrawerLoading(false), 650);
    } else if (tool === "select") {
      setDetectedSegments([]);
      setProcessingKind("scan");
      setProcessingLabel("Analyse de votre image...");
      window.setTimeout(() => {
        setProcessingKind(null);
        setProcessingLabel("");
        setDetectedSegments(DEFAULT_DETECTED_SEGMENTS);
      }, 1450);
    }
  };

  const runLiveApiEdit = async (instruction: string): Promise<string> => {
    const res = await fetch("/api/image/edit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt: `${initialPrompt || "image"} — ${instruction}`,
        sourceUrl: currentEntry.src,
      }),
      signal: AbortSignal.timeout(240_000),
    });
    const data = (await res.json().catch(() => ({}))) as {
      url?: string;
      urls?: string[];
      reply?: string;
      detail?: string;
    };
    if (!res.ok) {
      throw new Error(data.detail || "Impossible d'appliquer la modification.");
    }
    const url = data.url ?? data.urls?.[0];
    if (!url && data.reply) throw new AgentTextError(data.reply);
    if (!url) throw new Error("Aucune image retournée par le modèle.");
    return url;
  };

  const handleSubmitDescribe = async (customPrompt?: string) => {
    const text = (customPrompt ?? describeInput).trim();
    if (!text || isBusy) return;
    setEditorError(null);
    setAgentReply(null);
    setShowDescribeIdeas(false);
    setProcessingKind("describe");
    setProcessingLabel("Modification...");
    try {
      let nextSrc: string;
      if (mockMode) {
        await new Promise((r) => window.setTimeout(r, 1550));
        nextSrc = await applyMockDescribeEdit(currentEntry.src, text);
      } else {
        nextSrc = await runLiveApiEdit(text);
      }
      setHistory((prev) => pushEditHistory(prev, {
        src: nextSrc,
        aspectClass: currentEntry.aspectClass,
        ratioId: currentEntry.ratioId,
        label: text,
      }));
      if (!customPrompt) setDescribeInput("");
      setFocusedSegment(null);
      setSegmentPrompt("");
    } catch (err: unknown) {
      if (err instanceof AgentTextError) {
        setAgentReply(err.reply);
      } else {
        setEditorError(err instanceof Error ? err.message : "Erreur pendant la modification.");
      }
    } finally {
      setProcessingKind(null);
      setProcessingLabel("");
    }
  };

  const handleApplyStyle = async (preset: StylePreset) => {
    if (isBusy) return;
    setEditorError(null);
    setSelectedStyleId(preset.id);
    setStyleWashHex(preset.accentHex);
    setProcessingKind("style");
    setProcessingLabel("Changement de style...");
    try {
      let nextSrc: string;
      if (mockMode) {
        await new Promise((r) => window.setTimeout(r, 1650));
        nextSrc = await applyMockStyleEdit(currentEntry.src, preset.id);
      } else {
        nextSrc = await runLiveApiEdit(`Style ${preset.label} : ${preset.promptSuffix}`);
      }
      setHistory((prev) => pushEditHistory(prev, {
        src: nextSrc,
        aspectClass: currentEntry.aspectClass,
        ratioId: currentEntry.ratioId,
        label: `Style: ${preset.label}`,
      }));
    } catch (err: unknown) {
      setEditorError(err instanceof Error ? err.message : "Erreur de changement de style.");
    } finally {
      setProcessingKind(null);
      setProcessingLabel("");
    }
  };

  const handleApplyResize = async (ratio: AspectRatioOption) => {
    if (isBusy) return;
    setEditorError(null);
    setPendingRatioId(ratio.id);
    setProcessingKind("resize");
    setProcessingLabel("Redimensionnement...");
    try {
      let nextSrc: string;
      if (mockMode) {
        await new Promise((r) => window.setTimeout(r, 1300));
        nextSrc = await applyMockResizeEdit(currentEntry.src, ratio);
      } else {
        nextSrc = await runLiveApiEdit(`Recadre l'image au format ${ratio.id} (outpainting)`);
      }
      setHistory((prev) => pushEditHistory(prev, {
        src: nextSrc,
        aspectClass: getAspectClassForRatio(ratio.id),
        ratioId: ratio.id,
        label: `Format ${ratio.id}`,
      }));
    } catch (err: unknown) {
      setEditorError(err instanceof Error ? err.message : "Erreur de redimensionnement.");
    } finally {
      setPendingRatioId(null);
      setProcessingKind(null);
      setProcessingLabel("");
    }
  };

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = maskCanvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
      cssX: e.clientX - rect.left,
      cssY: e.clientY - rect.top,
    };
  };

  const createLuminousGridPattern = (ctx: CanvasRenderingContext2D) => {
    const tile = document.createElement("canvas");
    tile.width = 8;
    tile.height = 8;
    const tctx = tile.getContext("2d");
    if (!tctx) return "rgba(255,255,255,0.75)";
    tctx.fillStyle = "rgba(255, 255, 255, 0.22)";
    tctx.fillRect(0, 0, 8, 8);
    tctx.strokeStyle = "rgba(255, 255, 255, 0.88)";
    tctx.lineWidth = 1;
    tctx.beginPath();
    tctx.moveTo(0, 0.5);
    tctx.lineTo(8, 0.5);
    tctx.moveTo(0.5, 0);
    tctx.lineTo(0.5, 8);
    tctx.stroke();
    return ctx.createPattern(tile, "repeat") ?? "rgba(255,255,255,0.75)";
  };

  const paintBrushStroke = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const visCanvas = maskCanvasRef.current;
    const visCtx = visCanvas?.getContext("2d");
    if (!visCanvas || !visCtx) return;
    if (!solidMaskCanvasRef.current) {
      const off = document.createElement("canvas");
      off.width = visCanvas.width;
      off.height = visCanvas.height;
      solidMaskCanvasRef.current = off;
    }
    const solidCtx = solidMaskCanvasRef.current.getContext("2d");
    const scaledRadius = brushRadius * (visCanvas.width / Math.max(240, visCanvas.clientWidth));
    visCtx.save();
    visCtx.lineCap = "round";
    visCtx.lineJoin = "round";
    visCtx.strokeStyle = createLuminousGridPattern(visCtx);
    visCtx.shadowColor = "rgba(253, 224, 71, 0.85)";
    visCtx.shadowBlur = 10;
    visCtx.lineWidth = scaledRadius * 2;
    visCtx.beginPath();
    visCtx.moveTo(from.x, from.y);
    visCtx.lineTo(to.x, to.y);
    visCtx.stroke();
    visCtx.restore();
    if (solidCtx) {
      solidCtx.save();
      solidCtx.lineCap = "round";
      solidCtx.lineJoin = "round";
      solidCtx.strokeStyle = "#ffffff";
      solidCtx.lineWidth = scaledRadius * 2;
      solidCtx.beginPath();
      solidCtx.moveTo(from.x, from.y);
      solidCtx.lineTo(to.x, to.y);
      solidCtx.stroke();
      solidCtx.restore();
    }
    setHasEraseStrokes(true);
  };

  const handleConfirmErase = async () => {
    const solidMask = solidMaskCanvasRef.current ?? maskCanvasRef.current;
    if (!solidMask || !hasEraseStrokes || isBusy) return;
    setEditorError(null);
    setProcessingKind("erase");
    setProcessingLabel("Effacement...");
    try {
      let nextSrc: string;
      if (mockMode) {
        await new Promise((r) => window.setTimeout(r, 1750));
        nextSrc = await applyMockEraseMask(currentEntry.src, solidMask);
      } else {
        nextSrc = await runLiveApiEdit("Efface et reconstruit proprement la zone peinte");
      }
      clearEraseCanvas();
      setHistory((prev) => pushEditHistory(prev, {
        src: nextSrc,
        aspectClass: currentEntry.aspectClass,
        ratioId: currentEntry.ratioId,
        label: "Effacement",
      }));
    } catch (err: unknown) {
      setEditorError(err instanceof Error ? err.message : "Erreur pendant l'effacement.");
    } finally {
      setProcessingKind(null);
      setProcessingLabel("");
    }
  };

  const handleDownload = () => {
    const link = document.createElement("a");
    link.href = currentEntry.src;
    link.download = `nano-banana-3-edit-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const isSidePanelOpen = activeTool !== "describe";
  const show3DTilt = isDesktop && isSidePanelOpen && !reducedMotion;
  const backdropStyle = useMemo(() => ({
    background: `radial-gradient(ellipse at 52% 48%, ${ambientColors.primary} 0%, ${ambientColors.secondary} 58%, rgb(10, 7, 7) 100%)`,
  }), [ambientColors]);

  return (
    <motion.div
      data-testid="nano-banana-image-editor"
      role="dialog"
      aria-modal="true"
      aria-label="Éditeur d'image Nano Banana 3"
      initial={reducedMotion ? { opacity: 1 } : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
      style={backdropStyle}
      className="fixed inset-0 z-50 flex flex-col overflow-hidden text-white select-none transition-colors duration-700"
    >
      <header className="relative z-30 flex h-16 shrink-0 items-center justify-between px-4 sm:px-6">
        <button type="button" onClick={handleBackOrSave} aria-label="Retour au chat" className="flex h-10 w-10 items-center justify-center rounded-full text-white/85 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-white">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="relative flex items-center gap-1.5">
          <button type="button" onClick={() => setHistory((h) => undoEditHistory(h))} disabled={!canUndoHistory(history) || isBusy} aria-label="Annuler la modification" className="flex h-9 w-9 items-center justify-center rounded-full text-white/85 transition-colors hover:bg-white/10 disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-white">
            <Undo2 className="h-[18px] w-[18px]" />
          </button>
          <button type="button" onClick={() => setHistory((h) => redoEditHistory(h))} disabled={!canRedoHistory(history) || isBusy} aria-label="Rétablir la modification" className="flex h-9 w-9 items-center justify-center rounded-full text-white/85 transition-colors hover:bg-white/10 disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-white">
            <Redo2 className="h-[18px] w-[18px]" />
          </button>
          <button type="button" onClick={handleDownload} aria-label="Télécharger l'image" className="hidden h-9 w-9 items-center justify-center rounded-full text-white/85 transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white md:flex">
            <Download className="h-[17px] w-[17px]" />
          </button>
          <button type="button" onClick={() => setMoreMenuOpen((o) => !o)} aria-label="Plus d'options d'édition" aria-expanded={moreMenuOpen} className="flex h-9 w-9 items-center justify-center rounded-full text-white/85 transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white">
            <MoreHorizontal className="h-[18px] w-[18px]" />
          </button>
          {moreMenuOpen && (
            <div className="absolute right-0 top-11 z-40 w-56 rounded-2xl border border-white/15 bg-slate-950/90 p-1.5 shadow-2xl backdrop-blur-xl">
              <button type="button" onClick={() => { setMoreMenuOpen(false); onSaveToChat(currentEntry.src, currentEntry.label); }} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-white/90 hover:bg-white/10">
                <Check className="h-3.5 w-3.5" /><span>Appliquer dans le chat</span>
              </button>
              <button type="button" onClick={() => { setMoreMenuOpen(false); handleDownload(); }} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-white/90 hover:bg-white/10">
                <Download className="h-3.5 w-3.5" /><span>Télécharger en PNG</span>
              </button>
              <button type="button" onClick={() => { setMoreMenuOpen(false); clearEraseCanvas(); setHistory(createInitialHistory(initialSrc)); }} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-white/90 hover:bg-white/10">
                <RotateCcw className="h-3.5 w-3.5" /><span>Réinitialiser l'original</span>
              </button>
              <button type="button" onClick={() => { setMoreMenuOpen(false); onClose(); }} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-white/75 hover:bg-white/10">
                <X className="h-3.5 w-3.5" /><span>Fermer sans enregistrer</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {editorError && (
        <div className="mx-auto mb-2 rounded-full border border-amber-300/40 bg-amber-950/80 px-4 py-1.5 text-xs text-amber-100 backdrop-blur-md">{editorError}</div>
      )}

      {agentReply && (
        <div className="mx-auto mb-2 flex max-w-[560px] items-start gap-2 rounded-2xl border border-white/20 bg-white/12 px-4 py-2.5 text-xs leading-5 text-white/95 backdrop-blur-md">
          <span className="shrink-0 rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-semibold">Nelth IA</span>
          <span className="flex-1">{agentReply}</span>
          <button type="button" onClick={() => setAgentReply(null)} aria-label="Fermer" className="shrink-0 text-white/60 hover:text-white">✕</button>
        </div>
      )}

      <div className="relative flex min-h-0 flex-1 items-center px-3 sm:px-6">
        <nav aria-label="Outils de retouche" className="relative z-30 hidden flex-col items-center gap-2.5 md:flex">
          {EDITOR_TOOLS.map((tool) => {
            const isActive = activeTool === tool.id;
            const showTooltip = hoveredTool === tool.id;
            return (
              <div key={tool.id} className="relative flex items-center">
                <button
                  type="button"
                  data-testid={`editor-tool-${tool.id}`}
                  aria-label={tool.label}
                  aria-pressed={isActive}
                  onClick={() => handleSelectTool(tool.id)}
                  onMouseEnter={() => setHoveredTool(tool.id)}
                  onMouseLeave={() => setHoveredTool(null)}
                  className={`flex h-11 w-11 items-center justify-center rounded-full transition-all duration-200 focus-visible:outline-2 focus-visible:outline-white ${isActive ? "bg-white/22 text-white ring-1 ring-white/60 shadow-[0_6px_18px_rgba(0,0,0,0.28)]" : "text-white/75 hover:bg-white/85 hover:text-slate-900"}`}
                >
                  <GeminiEditorToolIcon id={tool.id} />
                </button>
                <AnimatePresence>
                  {showTooltip && !isSidePanelOpen && (
                    <motion.div initial={{ opacity: 0, x: -4 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -4 }} transition={{ duration: 0.14 }} className="pointer-events-none absolute left-14 z-50 whitespace-nowrap rounded-full bg-[#EFE7E3] px-3.5 py-1 text-xs font-medium text-slate-900 shadow-lg">
                      {tool.label}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </nav>

        <AnimatePresence>
          {isSidePanelOpen && (
            <motion.aside
              data-testid="editor-side-drawer"
              initial={reducedMotion ? { opacity: 1 } : { opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-20 ml-3 hidden w-[235px] shrink-0 sm:ml-5 sm:w-[272px] md:block"
            >
              <div className="mb-3 px-1 text-[14px] font-medium text-white/95">
                {processingLabel ? <span>{processingLabel}</span> : isDrawerLoading ? <span>Chargement...</span> : activeTool === "style" ? <span>Changer le style</span> : activeTool === "select" ? (focusedSegment ? (
                  <button type="button" onClick={() => setFocusedSegment(null)} className="inline-flex items-center gap-2 text-white/90 hover:text-white">
                    <ArrowLeft className="h-4 w-4" /><span>Ajouter une modification</span>
                  </button>
                ) : <span>Sélectionner</span>) : activeTool === "resize" ? <span>Redimensionner</span> : <span>Effacer</span>}
              </div>

              {(isDrawerLoading || processingKind === "style" || processingKind === "scan" || processingKind === "resize") && (
                <div className="space-y-2.5">
                  {[0, 1, 2, 3, 4].map((idx) => (
                    <div key={idx} className="relative h-14 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.07]">
                      <div className="nb-edit-skeleton-sweep absolute inset-0 bg-gradient-to-r from-transparent via-white/15 to-transparent" />
                    </div>
                  ))}
                </div>
              )}

              {activeTool === "style" && !isDrawerLoading && processingKind !== "style" && (
                <div>
                  <div className="mb-2 px-1 text-[10px] font-semibold tracking-wider text-white/55">POUR VOUS</div>
                  <div className="space-y-2">
                    {STYLE_PRESETS.map((preset) => {
                      const selected = selectedStyleId === preset.id;
                      return (
                        <button key={preset.id} type="button" onClick={() => handleApplyStyle(preset)} className={`flex w-full items-center gap-3 rounded-2xl border p-2 text-left transition-all ${selected ? "border-white/55 bg-white/18 shadow-md" : "border-white/[0.09] bg-white/[0.07] hover:border-white/25 hover:bg-white/14"}`}>
                          <div className={`relative h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-gradient-to-br ${preset.previewGradient} shadow-inner`}>
                            <img src={preset.previewImage} alt={preset.label} className={`h-full w-full object-cover ${preset.id === "retro-chunky" ? "contrast-150 saturate-150 hue-rotate-15" : preset.id === "tonal-shoot" ? "sepia contrast-110 brightness-105" : preset.id === "inkless-papercraft" ? "saturate-125 contrast-125" : "saturate-125 brightness-105"}`} />
                          </div>
                          <span className="truncate text-[13px] font-medium text-white">{preset.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {activeTool === "select" && processingKind !== "scan" && (
                <div>
                  {focusedSegment ? (
                    <div className="space-y-2.5">
                      <div className="px-1 text-[10px] font-semibold tracking-wider text-white/55">SAISISSEZ VOS MODIFICATIONS</div>
                      <form onSubmit={(e) => { e.preventDefault(); void handleSubmitDescribe(`${focusedSegment.title}: ${segmentPrompt}`); }} className="flex items-center gap-2 rounded-full border border-white/20 bg-white/12 px-2.5 py-1.5 backdrop-blur-md">
                        <Plus className="h-4 w-4 shrink-0 text-white/75" />
                        <input type="text" value={segmentPrompt} onChange={(e) => setSegmentPrompt(e.target.value)} placeholder="Décrivez un élément à ajouter" className="min-w-0 flex-1 bg-transparent text-xs text-white placeholder:text-white/55 focus:outline-none" />
                        <button type="submit" disabled={!segmentPrompt.trim() || isBusy} aria-label="Appliquer la modification sélectionnée" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-slate-900 disabled:opacity-40">
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                      </form>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {detectedSegments.map((seg) => (
                        <button key={seg.id} type="button" onClick={() => setFocusedSegment(seg)} onMouseEnter={() => setHoveredSegmentId(seg.id)} onMouseLeave={() => setHoveredSegmentId(null)} className="flex w-full items-center gap-3 rounded-2xl border border-white/14 bg-white/[0.08] p-2.5 text-left transition-colors hover:border-white/35 hover:bg-white/15">
                          <img src={currentEntry.src} alt={seg.title} className="h-11 w-11 shrink-0 rounded-lg object-cover" />
                          <div className="min-w-0 flex-1"><div className="truncate text-[13px] font-medium text-white">{seg.title}</div><div className="truncate text-[11px] text-white/60">{seg.subtitle}</div></div>
                          <ChevronRight className="h-4 w-4 shrink-0 text-white/50" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeTool === "resize" && processingKind !== "resize" && (
                <div className="space-y-2">
                  {ASPECT_RATIO_OPTIONS.map((opt) => {
                    const active = currentEntry.ratioId === opt.id;
                    return (
                      <button key={opt.id} type="button" onClick={() => handleApplyResize(opt)} className={`flex w-full items-center gap-3.5 rounded-2xl border px-3.5 py-2.5 text-left text-[13px] font-medium transition-all ${active ? "border-white/55 bg-white/18 text-white" : "border-white/10 bg-white/[0.07] text-white/85 hover:border-white/30 hover:bg-white/14"}`}>
                        <div className="flex w-6 items-center justify-center"><RatioShapeIcon id={opt.id} /></div>
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {activeTool === "erase" && (
                <div className="flex w-14 flex-col items-center gap-4 rounded-full border border-white/14 bg-white/[0.09] py-3.5 backdrop-blur-md">
                  <button type="button" onClick={handleConfirmErase} disabled={!hasEraseStrokes || isBusy} aria-label="Appliquer l'effacement" className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-slate-900 transition-opacity disabled:bg-white/25 disabled:text-white/50">
                    <Check className="h-4 w-4" />
                  </button>
                  <div className="flex h-36 flex-col items-center justify-center">
                    <input type="range" min={0} max={100} value={brushSlider} onChange={(e) => setBrushSlider(Number(e.target.value))} aria-label="Taille du pinceau" className="h-28 w-1.5 cursor-pointer accent-white [writing-mode:vertical-lr] [direction:rtl]" />
                  </div>
                  <button type="button" onClick={clearEraseCanvas} disabled={isBusy} aria-label="Effacer le tracé" className="flex h-9 w-9 items-center justify-center rounded-full bg-white/12 text-white hover:bg-white/22">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}
            </motion.aside>
          )}
        </AnimatePresence>

        <div className="flex min-w-0 flex-1 items-center justify-center p-2 sm:p-6">
          {(() => {
            const activeRatioId = pendingRatioId ?? currentEntry.ratioId;
            const stageAspectClass = getAspectClassForRatio(activeRatioId);
            const showOriginalAspect =
              pendingRatioId === null && naturalAspect !== null;
            const stageMaxWidthClass = showOriginalAspect
              ? "max-w-[460px]"
              : activeRatioId === "16:9" ? "max-w-[660px]" : activeRatioId === "4:3" ? "max-w-[540px]" : activeRatioId === "3:4" ? "max-w-[360px]" : activeRatioId === "9:16" ? "max-w-[300px]" : "max-w-[460px]";
            return (
              <motion.div
                animate={show3DTilt ? { rotateY: -14, scale: 0.96, x: 10 } : { rotateY: 0, scale: 1, x: 0 }}
                transition={{ type: "spring", stiffness: 210, damping: 24 }}
                style={{
                  transformPerspective: 1200,
                  boxShadow: `0 24px 80px rgba(0, 0, 0, 0.52), 0 0 90px ${ambientColors.glow}`,
                }}
                onPointerDown={(e) => {
                  if (isDesktop || activeTool === "erase" || isBusy) return;
                  const target = e.target as HTMLElement | null;
                  if (target?.closest("button, input, canvas")) return;
                  stageSwipeStartRef.current = { x: e.clientX, y: e.clientY };
                }}
                onPointerUp={(e) => {
                  const start = stageSwipeStartRef.current;
                  stageSwipeStartRef.current = null;
                  if (!start || isDesktop || activeTool === "erase" || isBusy) return;
                  const dx = e.clientX - start.x;
                  const dy = e.clientY - start.y;
                  if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.25) {
                    const currentIndex = EDITOR_TOOLS.findIndex((tool) => tool.id === activeTool);
                    const nextIndex = dx < 0 ? currentIndex + 1 : currentIndex - 1;
                    const nextTool = EDITOR_TOOLS[nextIndex];
                    if (nextTool) handleSelectTool(nextTool.id);
                  }
                }}
                onPointerCancel={() => { stageSwipeStartRef.current = null; }}
                className={`relative max-h-[56vh] md:max-h-[68vh] overflow-hidden transition-[max-width] duration-500 ${stageMaxWidthClass} ${showOriginalAspect ? "w-fit rounded-[32px]" : `w-full rounded-[4px] bg-black/20 ${stageAspectClass}`}`}
              >
                <img
                  src={currentEntry.src}
                  alt="Aperçu en cours d'édition"
                  draggable={false}
                  className={
                    showOriginalAspect
                      ? `block h-auto w-auto max-h-[56vh] md:max-h-[68vh] max-w-full rounded-[32px] transition-all duration-500 ${processingKind === "describe" || processingKind === "style" || processingKind === "resize" ? "blur-md brightness-110 scale-[1.01]" : ""}`
                      : `h-full w-full object-cover transition-all duration-500 ${processingKind === "describe" || processingKind === "style" || processingKind === "resize" ? "blur-md brightness-110 scale-[1.01]" : ""}`
                  }
                />
                {processingKind === "describe" && <FrameDitherOverlay />}
                {processingKind === "style" && (
                  <div aria-hidden="true" className="nb-edit-halftone pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.68)_1.5px,transparent_1.5px)] [background-size:9px_9px] mix-blend-overlay" />
                )}
                {processingKind === "style" && (
                  <motion.div aria-hidden="true" initial={{ opacity: 0.2 }} animate={{ opacity: [0.3, 0.78, 0.35] }} transition={{ duration: 1.4, repeat: Infinity }} style={{ background: `radial-gradient(circle at 50% 45%, ${styleWashHex}aa 0%, rgba(59,130,246,0.48) 60%, transparent 100%)` }} className="pointer-events-none absolute inset-0 mix-blend-color" />
                )}
                {processingKind === "scan" && (
                  <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                    <div className="nb-edit-scanline absolute inset-x-[-10%] h-8 rounded-t-[100%] border-t-4 border-white/95 bg-[radial-gradient(ellipse_at_50%_0%,rgba(255,255,255,0.92)_0%,rgba(103,232,249,0.75)_45%,rgba(251,146,60,0.65)_75%,transparent_100%)] blur-[2px] shadow-[0_0_28px_10px_rgba(255,255,255,0.7)]" />
                  </div>
                )}
                {processingKind === "resize" && (
                  <div aria-hidden="true" className="pointer-events-none absolute inset-0 animate-pulse border-2 border-white/45 bg-white/10" />
                )}
                {activeTool === "select" && processingKind !== "scan" && detectedSegments.map((seg) => {
                  const isSelected = focusedSegment?.id === seg.id;
                  const isHovered = hoveredSegmentId === seg.id;
                  return (
                    <div key={seg.id} style={{ left: `${seg.hotspotXPercent}%`, top: `${seg.hotspotYPercent}%` }} className="absolute -translate-x-1/2 -translate-y-1/2">
                      <button type="button" onClick={() => setFocusedSegment(seg)} onMouseEnter={() => setHoveredSegmentId(seg.id)} onMouseLeave={() => setHoveredSegmentId(null)} aria-label={`Sélectionner ${seg.title}`} className={`flex items-center justify-center rounded-full transition-transform hover:scale-125 focus-visible:outline-2 focus-visible:outline-white ${isSelected || isHovered ? "h-6 w-6 bg-slate-950/85 ring-3 ring-white shadow-[0_0_26px_rgba(255,255,255,0.95)]" : "h-11 w-11 bg-[radial-gradient(circle,rgba(255,255,255,0.95)_0%,rgba(255,255,255,0.38)_42%,transparent_72%)]"}`} />
                      {(isHovered || isSelected) && (
                        <div className="pointer-events-none absolute left-1/2 top-8 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/70 px-2.5 py-0.5 text-[10px] font-medium text-white/90 backdrop-blur-md">Ajouter une modification</div>
                      )}
                    </div>
                  );
                })}
                {activeTool === "erase" && (
                  <div className={`absolute inset-0 ${processingKind === "erase" ? "nb-edit-erase-aura" : ""}`}>
                    <canvas
                      ref={maskCanvasRef}
                      width={600}
                      height={600}
                      onPointerDown={(e) => { if (isBusy) return; const pt = getCanvasPoint(e); if (!pt) return; e.currentTarget.setPointerCapture(e.pointerId); isDrawingRef.current = true; lastPointRef.current = pt; paintBrushStroke(pt, pt); }}
                      onPointerMove={(e) => { const pt = getCanvasPoint(e); if (!pt) return; setCursorPos({ x: pt.cssX, y: pt.cssY }); if (isDrawingRef.current && lastPointRef.current && !isBusy) { paintBrushStroke(lastPointRef.current, pt); lastPointRef.current = pt; } }}
                      onPointerUp={() => { isDrawingRef.current = false; lastPointRef.current = null; }}
                      onPointerLeave={() => { setCursorPos(null); isDrawingRef.current = false; lastPointRef.current = null; }}
                      className="h-full w-full cursor-crosshair touch-none"
                    />
                    {cursorPos && !isBusy && (
                      <div aria-hidden="true" style={{ left: `${cursorPos.x}px`, top: `${cursorPos.y}px`, width: `${brushRadius * 2}px`, height: `${brushRadius * 2}px` }} className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/95 bg-white/10 shadow-sm" />
                    )}
                  </div>
                )}
              </motion.div>
            );
          })()}
        </div>
      </div>

      {/* Mobile bottom dock */}
      <div
        data-testid="editor-mobile-dock"
        className="relative z-30 flex shrink-0 flex-col gap-2.5 pb-4 pt-1 md:hidden"
      >
        <HorizontalScrollStrip
          as="nav"
          ariaLabel="Outils de retouche mobile"
          className="flex w-full items-center gap-6 px-5 py-1.5"
        >
          {EDITOR_TOOLS.map((tool) => {
            const isActive = activeTool === tool.id;
            return (
              <button
                key={tool.id}
                ref={(el) => { mobileTabRefs.current[tool.id] = el; }}
                type="button"
                data-testid={`editor-mobile-tab-${tool.id}`}
                aria-pressed={isActive}
                onClick={() => handleSelectTool(tool.id)}
                className={`shrink-0 whitespace-nowrap text-[14px] transition-colors ${
                  isActive ? "font-semibold text-white" : "font-medium text-white/55 hover:text-white/80"
                }`}
              >
                {tool.label}
              </button>
            );
          })}
        </HorizontalScrollStrip>

        <div className="min-h-[82px] px-4">
          {isDrawerLoading || processingKind === "style" || processingKind === "scan" || processingKind === "resize" || processingKind === "erase" ? (
            <div className="flex h-16 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.06] px-4">
              <span className="text-[13px] font-medium text-white/70">{processingLabel || "Chargement..."}</span>
            </div>
          ) : activeTool === "describe" ? (
            <div className="flex flex-col items-center">
              {showDescribeIdeas && (
                <HorizontalScrollStrip className="mb-2 flex w-full gap-1.5 pb-0.5">
                  {DESCRIBE_QUICK_IDEAS.map((idea) => (
                    <button
                      key={idea}
                      type="button"
                      onClick={() => { setDescribeInput(idea); setShowDescribeIdeas(false); }}
                      className="shrink-0 whitespace-nowrap rounded-full border border-white/20 bg-black/45 px-3 py-1 text-xs text-white/90 backdrop-blur-md"
                    >
                      {idea}
                    </button>
                  ))}
                </HorizontalScrollStrip>
              )}
              <form
                onSubmit={(e) => { e.preventDefault(); void handleSubmitDescribe(); }}
                className="grid h-12 w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 overflow-hidden rounded-full border border-white/18 bg-white/[0.11] px-2 shadow-xl backdrop-blur-xl"
              >
                <button type="button" onClick={() => setShowDescribeIdeas((s) => !s)} aria-label="Idées de modification mobile" className="flex size-8 items-center justify-center rounded-full bg-white/14 text-white/90">
                  <Plus className="h-4 w-4" />
                </button>
                <input
                  type="text"
                  data-testid="editor-mobile-describe-input"
                  value={describeInput}
                  onChange={(e) => setDescribeInput(e.target.value)}
                  disabled={isBusy}
                  placeholder={processingKind === "describe" ? "Modification..." : "Décrivez votre modification"}
                  aria-label="Décrivez votre modification"
                  className="h-8 w-full min-w-0 truncate bg-transparent px-1 text-left text-[13px] text-white placeholder:text-white/75 focus:outline-none"
                />
                <button type="submit" disabled={!describeInput.trim() && processingKind !== "describe"} aria-label="Appliquer la modification mobile" className="flex size-8 items-center justify-center rounded-full bg-white text-slate-900 disabled:bg-white/16 disabled:text-white/55">
                  {processingKind === "describe" ? <Square className="h-3 w-3 fill-current" /> : <ArrowUp className="h-4 w-4" />}
                </button>
              </form>
            </div>
          ) : activeTool === "style" ? (
            <div>
              <div className="mb-2 text-center text-[10px] font-semibold tracking-wider text-white/55">POUR VOUS</div>
              <HorizontalScrollStrip className="flex items-center gap-2.5 pb-1">
                {STYLE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleApplyStyle(preset)}
                    className={`flex shrink-0 items-center gap-2.5 rounded-2xl border p-1.5 pr-3.5 text-left transition-all ${selectedStyleId === preset.id ? "border-white/55 bg-white/18" : "border-white/10 bg-white/[0.08]"}`}
                  >
                    <div className={`relative h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-gradient-to-br ${preset.previewGradient}`}>
                      <img src={preset.previewImage} alt={preset.label} draggable={false} className="h-full w-full object-cover" />
                    </div>
                    <span className="whitespace-nowrap text-[13px] font-medium text-white">{preset.label}</span>
                  </button>
                ))}
              </HorizontalScrollStrip>
            </div>
          ) : activeTool === "select" ? (
            focusedSegment ? (
              <div className="flex items-center gap-2 pt-1">
                <button type="button" onClick={() => setFocusedSegment(null)} aria-label="Revenir aux sélections" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white">
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <form onSubmit={(e) => { e.preventDefault(); void handleSubmitDescribe(`${focusedSegment.title}: ${segmentPrompt}`); }} className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full border border-white/20 bg-white/12 px-2.5">
                  <Plus className="h-4 w-4 shrink-0 text-white/75" />
                  <input type="text" value={segmentPrompt} onChange={(e) => setSegmentPrompt(e.target.value)} placeholder="Décrivez un élément à ajouter" className="min-w-0 flex-1 bg-transparent text-xs text-white placeholder:text-white/55 focus:outline-none" />
                  <button type="submit" disabled={!segmentPrompt.trim() || isBusy} aria-label="Appliquer la sélection mobile" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-slate-900 disabled:opacity-40">
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                </form>
              </div>
            ) : (
              <HorizontalScrollStrip className="flex items-center gap-2.5 pt-1">
                {detectedSegments.map((seg) => (
                  <button key={seg.id} type="button" onClick={() => setFocusedSegment(seg)} className="flex shrink-0 items-center gap-2.5 rounded-2xl border border-white/14 bg-white/[0.08] p-1.5 pr-3.5 text-left">
                    <img src={currentEntry.src} alt={seg.title} draggable={false} className="h-10 w-10 shrink-0 rounded-lg object-cover" />
                    <span className="whitespace-nowrap text-[13px] font-medium text-white">{seg.title}</span>
                  </button>
                ))}
              </HorizontalScrollStrip>
            )
          ) : activeTool === "resize" ? (
            <HorizontalScrollStrip className="flex items-center gap-2 pt-1.5">
              {ASPECT_RATIO_OPTIONS.map((opt) => {
                const active = currentEntry.ratioId === opt.id;
                return (
                  <button key={opt.id} type="button" onClick={() => handleApplyResize(opt)} className={`flex shrink-0 items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 text-[13px] font-medium transition-all ${active ? "border-white/55 bg-white/18 text-white" : "border-white/10 bg-white/[0.07] text-white/85"}`}>
                    <RatioShapeIcon id={opt.id} />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </HorizontalScrollStrip>
          ) : (
            <div className="flex h-14 items-center gap-3 rounded-full border border-white/14 bg-white/[0.08] px-2.5 backdrop-blur-md">
              <button type="button" onClick={clearEraseCanvas} disabled={isBusy} aria-label="Effacer le tracé mobile" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/12 text-white">
                <X className="h-4 w-4" />
              </button>
              <input type="range" min={0} max={100} value={brushSlider} onChange={(e) => setBrushSlider(Number(e.target.value))} aria-label="Taille du pinceau mobile" className="h-1.5 min-w-0 flex-1 cursor-pointer accent-white" />
              <button type="button" onClick={handleConfirmErase} disabled={!hasEraseStrokes || isBusy} aria-label="Appliquer l'effacement mobile" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-slate-900 transition-opacity disabled:bg-white/25 disabled:text-white/50">
                <Check className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      <AnimatePresence>
        {activeTool === "describe" && (
          <motion.div initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }} transition={{ duration: 0.2 }} className="relative z-30 mx-auto mb-5 hidden w-full max-w-[360px] flex-col items-center px-4 md:flex">
            {showDescribeIdeas && (
              <div className="mb-2 flex flex-wrap justify-center gap-1.5">
                {DESCRIBE_QUICK_IDEAS.map((idea) => (
                  <button key={idea} type="button" onClick={() => { setDescribeInput(idea); setShowDescribeIdeas(false); }} className="rounded-full border border-white/20 bg-black/45 px-3 py-1 text-xs text-white/90 backdrop-blur-md hover:bg-white/20">{idea}</button>
                ))}
              </div>
            )}
            <form
              onSubmit={(e) => { e.preventDefault(); void handleSubmitDescribe(); }}
              className="grid h-12 w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 overflow-hidden rounded-full border border-white/18 bg-white/[0.11] px-2 shadow-xl backdrop-blur-xl"
            >
              <button
                type="button"
                onClick={() => setShowDescribeIdeas((s) => !s)}
                aria-label="Idées de modification"
                className="flex size-8 items-center justify-center rounded-full bg-white/14 text-white/90 transition-colors hover:bg-white/24"
              >
                <Plus className="h-4 w-4" />
              </button>
              <input
                type="text"
                autoFocus
                data-testid="editor-describe-input"
                value={describeInput}
                onChange={(e) => setDescribeInput(e.target.value)}
                disabled={isBusy}
                placeholder={processingKind === "describe" ? "Modification..." : "Décrivez votre modification"}
                aria-label="Décrivez votre modification"
                className="h-8 w-full min-w-0 truncate bg-transparent px-1 text-left text-[13px] text-white placeholder:text-white/75 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!describeInput.trim() && processingKind !== "describe"}
                aria-label={processingKind === "describe" ? "Modification en cours" : "Appliquer la modification"}
                className="flex size-8 items-center justify-center rounded-full bg-white text-slate-900 transition-opacity hover:bg-white/90 disabled:bg-white/16 disabled:text-white/55"
              >
                {processingKind === "describe" ? <Square className="h-3 w-3 fill-current" /> : <ArrowUp className="h-4 w-4" />}
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
