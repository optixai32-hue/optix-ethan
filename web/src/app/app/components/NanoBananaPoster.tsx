"use client";

/**
 * Background poster for the home (new-session) view, adapted from the
 * Gemini "Nano Banana 3" welcome screen: soft blue radial glow, floating
 * tilted photo cards and Malagasy props (baobab, ravinala, flamboyant,
 * litchi, vanille, maki) drifting around the central greeting +
 * composer (which stay untouched above it).
 * Clicking anywhere on the empty hero area rains Malagasy props that
 * pile up at the bottom, like in the reference video.
 * Shown only while the home view is empty (see AppPage), on desktop
 * and mobile (smaller, repositioned, fewer props on small screens).
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";
import { useTranslations } from "next-intl";
import { SvgSparkle, SvgX, SvgZoomIn } from "@opal/icons";
import useScreenSize from "@/hooks/useScreenSize";
import {
  BaobabSvg,
  FloatingPropIllustration,
  type FloatingPropKind,
} from "@/app/app/components/NanoBananaArtwork";

type FloatVariant = "a" | "b" | "c" | "parade" | "parade-rev";
type DepthLayer = "far" | "mid" | "near";
type PropKind = FloatingPropKind;

interface CardSpec {
  id: string;
  title: string;
  tag: string;
  prompt: string;
  imageSrc: string;
  fallbackBg: string;
  side: "left" | "right";
  xPercent: number;
  yPercent: number;
  widthPx: number;
  aspectClass: string;
  baseRotateDeg: number;
  entryOffset: { x: number; y: number; scale: number; rotate: number };
  floatVariant: FloatVariant;
  durationSec: number;
  delaySec: number;
  depth: DepthLayer;
  mobileVisible: boolean;
}

interface PropSpec {
  id: string;
  kind: PropKind;
  xPercent: number;
  yPercent: number;
  sizePx: number;
  baseRotateDeg: number;
  flipX?: boolean;
  entryOffset: { x: number; y: number; scale: number; rotate: number };
  floatVariant: FloatVariant;
  durationSec: number;
  delaySec: number;
  depth: DepthLayer;
  mobileVisible: boolean;
  /** When set, the prop is clickable and inserts this prompt. */
  promptHint?: string;
}

const CARDS: CardSpec[] = [
  {
    id: "card-tulips",
    title: "Botanical Rim Light",
    tag: "@bloom",
    prompt: "Fine art studio still life of glowing orange parrot tulips with dramatic rim lighting",
    imageSrc: "/home-cards/tulips.png",
    fallbackBg: "linear-gradient(160deg, #451a03, #7c2d12 55%, #0c0a09)",
    side: "left",
    xPercent: 5.5,
    yPercent: 18,
    widthPx: 148,
    aspectClass: "aspect-[3/4]",
    baseRotateDeg: -9,
    entryOffset: { x: 420, y: 120, scale: 0.25, rotate: 18 },
    floatVariant: "a",
    durationSec: 12,
    delaySec: 0,
    depth: "near",
    mobileVisible: true,
  },
  {
    id: "card-courtyard",
    title: "Sunlit Terrace",
    tag: "@depthmap",
    prompt: "Sunlit Mediterranean garden cafe terrace with dappled golden light and olive trees",
    imageSrc: "/home-cards/interior.png",
    fallbackBg: "linear-gradient(160deg, #065f46, #92400e 60%, #1c1917)",
    side: "left",
    xPercent: 16.5,
    yPercent: 25,
    widthPx: 124,
    aspectClass: "aspect-[3/4]",
    baseRotateDeg: 6,
    entryOffset: { x: 310, y: 80, scale: 0.2, rotate: -14 },
    floatVariant: "b",
    durationSec: 14,
    delaySec: -2.4,
    depth: "mid",
    mobileVisible: false,
  },
  {
    id: "card-friends",
    title: "Golden Hour Group",
    tag: "@bloom",
    prompt: "Warm golden hour portrait of smiling friends with soft sky bokeh",
    imageSrc: "/home-cards/friends.png",
    fallbackBg: "linear-gradient(160deg, #fde68a, #bae6fd 60%, #d6d3d1)",
    side: "left",
    xPercent: 4.5,
    yPercent: 49,
    widthPx: 146,
    aspectClass: "aspect-[4/5]",
    baseRotateDeg: 5,
    entryOffset: { x: 430, y: -30, scale: 0.22, rotate: -16 },
    floatVariant: "c",
    durationSec: 15,
    delaySec: -5.1,
    depth: "mid",
    mobileVisible: false,
  },
  {
    id: "card-puppy",
    title: "Studio Puppy",
    tag: "@arttoy",
    prompt: "Joyful studio portrait of a fluffy cream puppy against soft pastel blue sky",
    imageSrc: "/home-cards/dog.png",
    fallbackBg: "linear-gradient(160deg, #e0f2fe, #fef3c7 60%, #bae6fd)",
    side: "left",
    xPercent: 16.8,
    yPercent: 52,
    widthPx: 112,
    aspectClass: "aspect-square",
    baseRotateDeg: -5,
    entryOffset: { x: 300, y: -60, scale: 0.3, rotate: 14 },
    floatVariant: "a",
    durationSec: 11.5,
    delaySec: -3.2,
    depth: "near",
    mobileVisible: true,
  },
  {
    id: "card-monochrome",
    title: "Arch Geometry",
    tag: "@depthmap",
    prompt: "High-contrast black and white architectural study of repeating concrete arches",
    imageSrc: "/home-cards/bwfaces.png",
    fallbackBg: "linear-gradient(160deg, #18181b, #3f3f46 60%, #d4d4d8)",
    side: "right",
    xPercent: 80.5,
    yPercent: 16,
    widthPx: 156,
    aspectClass: "aspect-[4/3]",
    baseRotateDeg: -6,
    entryOffset: { x: -340, y: 120, scale: 0.24, rotate: -16 },
    floatVariant: "b",
    durationSec: 13.5,
    delaySec: -1.5,
    depth: "near",
    mobileVisible: true,
  },
  {
    id: "card-prism",
    title: "Prism Aura",
    tag: "@backlit",
    prompt: "Artistic silhouette portrait backlit by vibrant amber and cobalt prism light rays",
    imageSrc: "/home-cards/silhouette.png",
    fallbackBg: "linear-gradient(160deg, #1e1b4b, #ea580c 55%, #1d4ed8)",
    side: "right",
    xPercent: 81.5,
    yPercent: 45,
    widthPx: 148,
    aspectClass: "aspect-[3/4]",
    baseRotateDeg: 7,
    entryOffset: { x: -360, y: -20, scale: 0.22, rotate: 18 },
    floatVariant: "c",
    durationSec: 14.5,
    delaySec: -4.6,
    depth: "near",
    mobileVisible: true,
  },
  {
    id: "card-opart",
    title: "Spectral Layers",
    tag: "@arttoy",
    prompt: "Playful layered spectral gradient curves with tactile 3D paper depth",
    imageSrc: "/home-cards/abstract.png",
    fallbackBg: "linear-gradient(160deg, #fb7185, #fbbf24 55%, #38bdf8)",
    side: "right",
    xPercent: 75.5,
    yPercent: 31,
    widthPx: 110,
    aspectClass: "aspect-square",
    baseRotateDeg: -10,
    entryOffset: { x: -250, y: 40, scale: 0.25, rotate: -18 },
    floatVariant: "a",
    durationSec: 10.5,
    delaySec: -6.2,
    depth: "mid",
    mobileVisible: false,
  },
];

const PROPS: PropSpec[] = [
  { id: "prop-cursor", kind: "cursor", xPercent: 24.5, yPercent: 25, sizePx: 34, baseRotateDeg: -8, entryOffset: { x: 180, y: 90, scale: 0.2, rotate: 20 }, floatVariant: "a", durationSec: 9, delaySec: -1, depth: "near", mobileVisible: false },
  { id: "prop-left-baobab", kind: "baobab", xPercent: 10.2, yPercent: 68, sizePx: 132, baseRotateDeg: -6, entryOffset: { x: 340, y: -160, scale: 0.3, rotate: 20 }, floatVariant: "b", durationSec: 12.5, delaySec: -1.8, depth: "near", mobileVisible: true, promptHint: "Create a golden hour Allée des Baobabs landscape in Madagascar with @bloom" },
  { id: "prop-right-eraser", kind: "eraser", xPercent: 75.2, yPercent: 52, sizePx: 74, baseRotateDeg: -22, entryOffset: { x: -240, y: -60, scale: 0.25, rotate: 30 }, floatVariant: "a", durationSec: 11, delaySec: -3.5, depth: "mid", mobileVisible: false, promptHint: "Retouch and cleanly erase distractions with @depthmap" },
  { id: "prop-right-ravinala", kind: "ravinala", xPercent: 77.5, yPercent: 74, sizePx: 142, baseRotateDeg: 8, entryOffset: { x: -280, y: -220, scale: 0.28, rotate: -22 }, floatVariant: "parade-rev", durationSec: 14.5, delaySec: -2.2, depth: "near", mobileVisible: true, promptHint: "Generate a lush Madagascar Ravinala Traveller's Palm botanical study with @bloom" },
  { id: "parade-litchi-far-1", kind: "litchi", xPercent: 12, yPercent: 84, sizePx: 54, baseRotateDeg: 14, entryOffset: { x: 260, y: -250, scale: 0.15, rotate: -35 }, floatVariant: "parade", durationSec: 13, delaySec: -4.1, depth: "far", mobileVisible: false },
  { id: "parade-maki-1", kind: "maki", xPercent: 19, yPercent: 77, sizePx: 98, baseRotateDeg: -10, entryOffset: { x: 210, y: -230, scale: 0.2, rotate: 20 }, floatVariant: "c", durationSec: 15.5, delaySec: -6.4, depth: "mid", mobileVisible: true, promptHint: "Sculpt a playful Madagascar Maki Catta lemur character with @arttoy" },
  { id: "parade-vanille-2", kind: "vanille", xPercent: 31, yPercent: 85, sizePx: 68, baseRotateDeg: -16, entryOffset: { x: 110, y: -260, scale: 0.2, rotate: 36 }, floatVariant: "parade-rev", durationSec: 12.2, delaySec: -1.4, depth: "mid", mobileVisible: true },
  { id: "parade-flamboyant-center-left", kind: "flamboyant", xPercent: 41, yPercent: 80, sizePx: 108, baseRotateDeg: 8, flipX: true, entryOffset: { x: 40, y: -240, scale: 0.22, rotate: -22 }, floatVariant: "parade", durationSec: 16.5, delaySec: -7.8, depth: "far", mobileVisible: false },
  { id: "parade-litchi-mid", kind: "litchi", xPercent: 52, yPercent: 85, sizePx: 64, baseRotateDeg: 10, entryOffset: { x: -20, y: -250, scale: 0.18, rotate: 32 }, floatVariant: "b", durationSec: 13.8, delaySec: -3.1, depth: "mid", mobileVisible: true, promptHint: "Studio macro still life of fresh Madagascar crimson litchis with @bloom" },
  { id: "parade-vanille-3", kind: "vanille", xPercent: 61, yPercent: 81, sizePx: 58, baseRotateDeg: 22, entryOffset: { x: -90, y: -230, scale: 0.18, rotate: -28 }, floatVariant: "parade-rev", durationSec: 11.8, delaySec: -5.5, depth: "far", mobileVisible: false },
  { id: "parade-ravinala-2", kind: "ravinala", xPercent: 68, yPercent: 83, sizePx: 96, baseRotateDeg: 14, flipX: true, entryOffset: { x: -160, y: -240, scale: 0.22, rotate: -18 }, floatVariant: "parade", durationSec: 14.2, delaySec: -8.3, depth: "mid", mobileVisible: false },
  { id: "parade-flamboyant-far-left", kind: "flamboyant", xPercent: 2.5, yPercent: 81, sizePx: 112, baseRotateDeg: 16, entryOffset: { x: 380, y: -240, scale: 0.22, rotate: -26 }, floatVariant: "c", durationSec: 15, delaySec: -2.9, depth: "mid", mobileVisible: false },
  { id: "parade-litchi-right", kind: "litchi", xPercent: 90, yPercent: 72, sizePx: 66, baseRotateDeg: -12, entryOffset: { x: -340, y: -160, scale: 0.2, rotate: 26 }, floatVariant: "a", durationSec: 13.2, delaySec: -4.7, depth: "mid", mobileVisible: false },
  { id: "parade-baobab-right", kind: "baobab", xPercent: 87, yPercent: 82, sizePx: 118, baseRotateDeg: 10, flipX: true, entryOffset: { x: -350, y: -250, scale: 0.25, rotate: -18 }, floatVariant: "parade-rev", durationSec: 15.8, delaySec: -6.9, depth: "near", mobileVisible: false },
];

function getFloatClass(variant: FloatVariant) {
  switch (variant) {
    case "a": return "nb-anim-float-a";
    case "b": return "nb-anim-float-b";
    case "c": return "nb-anim-float-c";
    case "parade": return "nb-anim-parade";
    case "parade-rev": return "nb-anim-parade-rev";
  }
}

const RAIN_KINDS: FloatingPropKind[] = ["litchi", "vanille", "maki", "flamboyant"];

interface FallingProp {
  id: number;
  kind: FloatingPropKind;
  x: number;
  size: number;
  rotation: number;
  pile: number;
  duration: number;
  delay: number;
}

const MAX_BANANAS = 80;
let nextFallingId = 0;

function randomFallingProp(x: number, delay = 0): FallingProp {
  nextFallingId += 1;
  return {
    id: nextFallingId,
    kind: RAIN_KINDS[Math.floor(Math.random() * RAIN_KINDS.length)] ?? "litchi",
    x,
    size: 36 + Math.round(Math.random() * 34),
    rotation: Math.round(Math.random() * 70) - 35,
    pile: Math.round(Math.random() * 46),
    duration: 1500 + Math.round(Math.random() * 700),
    delay,
  };
}

interface ZoomableNanoCardProps {
  card: CardSpec;
  widthPx: number;
  onUsePrompt?: (prompt: string) => void;
}

/**
 * Photo card with PC hover zoom (scale + lift + mouse-tracking 3D tilt +
 * inner image zoom + "@tag" wand badge) and click/tap fluid zoom to a
 * large modal (shared layoutId), blurred backdrop, Escape/outside
 * click to close, and a "try this prompt" action.
 */
function ZoomableNanoCard({ card, widthPx, onUsePrompt }: ZoomableNanoCardProps) {
  const t = useTranslations("chat.welcome.poster");
  const reducedMotion = Boolean(useReducedMotion());
  const [isZoomed, setIsZoomed] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const mq = window.matchMedia("(hover: none), (pointer: coarse)");
    const update = () => setIsTouchDevice(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!isZoomed) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsZoomed(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isZoomed]);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const smoothX = useSpring(mouseX, { stiffness: 220, damping: 20 });
  const smoothY = useSpring(mouseY, { stiffness: 220, damping: 20 });
  const rotateY = useTransform(smoothX, [-0.5, 0.5], [-8, 8]);
  const rotateX = useTransform(smoothY, [-0.5, 0.5], [8, -8]);

  const handleMouseMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (isTouchDevice || reducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set((e.clientX - rect.left) / rect.width - 0.5);
    mouseY.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const handleMouseLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  const modal = (
    <AnimatePresence>
      {isZoomed && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reducedMotion ? 0.05 : 0.22 }}
          onClick={() => setIsZoomed(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-md"
          style={{ background: "rgba(2, 6, 23, 0.55)" }}
          role="dialog"
          aria-modal="true"
          aria-label={card.title}
        >
          <motion.div
            layoutId={`nb-card-${card.id}`}
            onClick={(e) => e.stopPropagation()}
            transition={{ type: "spring", stiffness: 260, damping: 26 }}
            className="relative w-full max-w-[420px] overflow-hidden rounded-[28px] border border-white/80 bg-white shadow-[0_30px_80px_rgba(15,23,42,0.35)]"
          >
            <button
              type="button"
              onClick={() => setIsZoomed(false)}
              aria-label={t("closeZoom")}
              className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full text-white backdrop-blur-sm transition-colors focus-visible:outline-2 focus-visible:outline-white"
              style={{ background: "rgba(2, 6, 23, 0.65)" }}
            >
              <SvgX size={16} />
            </button>
            <div
              className={`w-full overflow-hidden ${card.aspectClass}`}
              style={{ background: card.fallbackBg }}
            >
              <img
                src={card.imageSrc}
                alt=""
                draggable={false}
                className="h-full w-full object-cover"
              />
            </div>
            <div className="flex flex-col gap-3 p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[15px] font-semibold text-slate-900">
                  {card.title}
                </h3>
                <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-medium text-blue-700">
                  {card.tag}
                </span>
              </div>
              <p className="text-[13px] leading-relaxed text-slate-600">
                {card.prompt}
              </p>
              {onUsePrompt && (
                <button
                  type="button"
                  onClick={() => {
                    onUsePrompt(card.prompt);
                    setIsZoomed(false);
                  }}
                  className="mt-1 inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-slate-900 px-4 text-[13px] font-medium text-white transition-colors hover:bg-blue-600 focus-visible:outline-2 focus-visible:outline-blue-600"
                >
                  <SvgSparkle size={14} />
                  <span>{t("tryPrompt")}</span>
                </button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <>
      <motion.div
        layoutId={`nb-card-${card.id}`}
        style={{
          rotateX: isTouchDevice || reducedMotion ? 0 : rotateX,
          rotateY: isTouchDevice || reducedMotion ? 0 : rotateY,
        }}
        whileHover={
          reducedMotion || isTouchDevice
            ? undefined
            : {
                scale: 1.1,
                y: -10,
                zIndex: 40,
                transition: { type: "spring", stiffness: 320, damping: 22 },
              }
        }
        whileTap={
          reducedMotion
            ? undefined
            : { scale: 0.96, transition: { duration: 0.12 } }
        }
        className="relative will-change-transform"
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setIsZoomed(true);
          }}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          aria-label={t("zoomCard", { title: card.title })}
          style={{ width: `${widthPx}px`, background: card.fallbackBg }}
          className={`group relative block overflow-hidden rounded-[20px] border border-white/80 ${card.aspectClass} shadow-[0_14px_34px_rgba(15,23,42,0.16)] transition-shadow duration-200 hover:shadow-[0_24px_48px_rgba(37,99,235,0.28)] focus-visible:outline-2 focus-visible:outline-blue-600`}
        >
          <img
            src={card.imageSrc}
            alt=""
            draggable={false}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-110"
          />
          <div className="pointer-events-none absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full text-white opacity-85 backdrop-blur-sm transition-all duration-200 group-hover:scale-110 group-hover:opacity-100 sm:opacity-0"
            style={{ background: "rgba(2, 6, 23, 0.55)" }}
          >
            <SvgZoomIn size={14} />
          </div>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between px-3 pb-2.5 pt-6 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
            style={{
              background:
                "linear-gradient(to top, rgba(2,6,23,0.8), rgba(2,6,23,0.35) 55%, transparent)",
            }}
          >
            <span className="truncate text-[11px] font-medium text-white">
              {card.tag}
            </span>
            <SvgSparkle size={12} className="shrink-0 text-white" />
          </div>
        </button>
      </motion.div>
      {mounted && createPortal(modal, document.body)}
    </>
  );
}

interface NanoBananaPosterProps {
  onUsePrompt?: (prompt: string) => void;
}

export function NanoBananaPoster({ onUsePrompt }: NanoBananaPosterProps) {
  const t = useTranslations("chat.welcome.poster");
  const reducedMotion = Boolean(useReducedMotion());
  const { isMobile } = useScreenSize();
  const containerRef = useRef<HTMLDivElement>(null);
  const [fallProps, setFallProps] = useState<FallingProp[]>([]);
  const [showIntroBadge, setShowIntroBadge] = useState(!reducedMotion);
  const [isLowPower] = useState(
    () =>
      typeof window !== "undefined" &&
      (navigator.hardwareConcurrency ?? 8) <= 4,
  );

  useEffect(() => {
    if (reducedMotion) {
      setShowIntroBadge(false);
      return;
    }
    setShowIntroBadge(true);
    const timer = window.setTimeout(() => setShowIntroBadge(false), 950);
    return () => window.clearTimeout(timer);
  }, [reducedMotion]);

  // First display: rain a small starter bunch into the bottom corners.
  useEffect(() => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (rect) {
      containerRef.current?.style.setProperty(
        "--nb-fall-base",
        `${rect.height + 60}px`,
      );
    }
    const timers = [24, 66, 108].map((x, i) =>
      window.setTimeout(() => {
        setFallProps((prev) => [...prev, randomFallingProp(x, i * 160)]);
      }, 350 + i * 260),
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, []);

  const handleClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    containerRef.current?.style.setProperty(
      "--nb-fall-base",
      `${rect.height + 60}px`,
    );
    const clickX = e.clientX - rect.left;
    setFallProps((prev) => {
      const spawned = Array.from({ length: 4 }, (_, i) =>
        randomFallingProp(
          clickX + (i - 1.5) * 46 + (Math.random() * 24 - 12),
        ),
      );
      return [...prev, ...spawned].slice(-MAX_BANANAS);
    });
  }, []);

  const visibleCards = useMemo(() => {
    const list = isMobile ? CARDS.filter((c) => c.mobileVisible) : CARDS;
    return isLowPower && !isMobile ? list.filter((c) => c.depth !== "far") : list;
  }, [isMobile, isLowPower]);

  const visibleProps = useMemo(() => {
    const list = isMobile ? PROPS.filter((p) => p.mobileVisible) : PROPS;
    return isLowPower && !isMobile ? list.filter((p) => p.depth !== "far") : list;
  }, [isMobile, isLowPower]);

  return (
    <MotionConfig reducedMotion="user">
      <div
        ref={containerRef}
        onClick={handleClick}
        className="absolute inset-0 z-0 overflow-hidden"
        style={{ "--nb-fall-base": "100vh" } as React.CSSProperties}
      >
        {/* Soft light-blue radial glow */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div
            className="nb-anim-glow h-[560px] w-[820px] max-w-[96vw] rounded-full blur-2xl"
            style={{
              background:
                "radial-gradient(ellipse at center, rgba(147,197,253,0.62) 0%, rgba(191,219,254,0.44) 38%, rgba(224,242,254,0.22) 64%, rgba(255,255,255,0) 82%)",
            }}
          />
        </div>

        {/* Intro badge: NEW pill + baobab pop on first display */}
        <AnimatePresence>
          {showIntroBadge && (
            <motion.div
              initial={{ opacity: 0, scale: 0.4, y: 24, x: "-50%" }}
              animate={{ opacity: 1, scale: 1, y: -14, x: "-50%" }}
              exit={{ opacity: 0, scale: 1.35, y: -36, x: "-50%" }}
              transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
              style={{ left: "50%", top: "13%" }}
              className="pointer-events-none absolute z-30 flex flex-col items-center"
            >
              <span className="mb-1 rounded-full bg-blue-600 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-white shadow-md">
                NEW
              </span>
              <div className="h-24 w-28 drop-shadow-xl">
                <BaobabSvg />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Floating cards (clickable: hover tilt + zoom) */}
        <div className="absolute inset-0 mx-auto max-w-[1440px]">
          {visibleCards.map((card, index) => {
            const width = isMobile ? Math.round(card.widthPx * 0.62) : card.widthPx;
            const left = isMobile
              ? card.side === "left"
                ? card.yPercent < 40 ? 3 : 5
                : card.yPercent < 40 ? 73 : 71
              : card.xPercent;
            const top = isMobile ? (card.yPercent < 40 ? 5 : 68) : card.yPercent;

            return (
              <motion.div
                key={card.id}
                style={{ left: `${left}%`, top: `${top}%`, zIndex: card.depth === "near" ? 20 : 12, perspective: 900 }}
                initial={
                  reducedMotion
                    ? { opacity: 1, scale: 1 }
                    : {
                        opacity: 0,
                        x: card.entryOffset.x,
                        y: card.entryOffset.y,
                        scale: card.entryOffset.scale,
                        rotate: card.baseRotateDeg + card.entryOffset.rotate,
                      }
                }
                animate={{ opacity: 1, x: 0, y: 0, scale: 1, rotate: card.baseRotateDeg }}
                transition={{
                  type: "spring",
                  stiffness: 75,
                  damping: 15,
                  mass: 0.9,
                  delay: reducedMotion ? 0 : 0.18 + index * 0.045,
                }}
                className="absolute"
              >
                <div
                  className={getFloatClass(card.floatVariant)}
                  style={
                    {
                      "--nb-dur": `${card.durationSec}s`,
                      "--nb-delay": `${card.delaySec}s`,
                    } as React.CSSProperties
                  }
                >
                  <ZoomableNanoCard
                    card={card}
                    widthPx={width}
                    onUsePrompt={onUsePrompt}
                  />
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Malagasy props (some clickable prompts) */}
        <div className="pointer-events-none absolute inset-0 mx-auto max-w-[1440px]">
          {visibleProps.map((prop, index) => {
            const size = isMobile ? Math.round(prop.sizePx * 0.62) : prop.sizePx;
            // Mobile: 5 distinct horizontal lanes, no overlap.
            const left = isMobile
              ? prop.xPercent < 15
                ? 4
                : prop.xPercent < 28
                  ? 25
                  : prop.xPercent < 45
                    ? 43
                    : prop.xPercent < 65
                      ? 58
                      : 75
              : prop.xPercent;
            const top = isMobile
              ? prop.kind === "ravinala" || prop.kind === "baobab"
                ? 81
                : 84
              : prop.yPercent;
            const depthFilter =
              prop.depth === "far"
                ? "opacity-90 drop-shadow-[0_6px_12px_rgba(15,23,42,0.1)]"
                : prop.depth === "mid"
                  ? "drop-shadow-[0_12px_20px_rgba(15,23,42,0.14)]"
                  : "drop-shadow-[0_18px_28px_rgba(15,23,42,0.18)]";

            return (
              <motion.div
                key={prop.id}
                style={{ left: `${left}%`, top: `${top}%`, zIndex: prop.depth === "near" ? 22 : prop.depth === "mid" ? 15 : 8 }}
                initial={
                  reducedMotion
                    ? { opacity: 1, scale: 1 }
                    : {
                        opacity: 0,
                        x: prop.entryOffset.x,
                        y: prop.entryOffset.y,
                        scale: prop.entryOffset.scale,
                        rotate: prop.baseRotateDeg + prop.entryOffset.rotate,
                      }
                }
                animate={{ opacity: 1, x: 0, y: 0, scale: 1, rotate: prop.baseRotateDeg }}
                transition={{
                  type: "spring",
                  stiffness: 68,
                  damping: 14,
                  mass: 0.95,
                  delay: reducedMotion ? 0 : 0.24 + index * 0.035,
                }}
                whileHover={
                  reducedMotion || prop.kind === "cursor"
                    ? undefined
                    : {
                        scale: 1.12,
                        y: -6,
                        transition: { duration: 0.18, ease: [0.16, 1, 0.3, 1] },
                      }
                }
                className={
                  prop.promptHint
                    ? "pointer-events-auto absolute"
                    : "pointer-events-none absolute"
                }
              >
                <div
                  className={prop.kind === "cursor" ? "nb-anim-cursor" : getFloatClass(prop.floatVariant)}
                  style={
                    {
                      "--nb-dur": `${prop.durationSec}s`,
                      "--nb-delay": `${prop.delaySec}s`,
                    } as React.CSSProperties
                  }
                >
                  {prop.promptHint ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUsePrompt?.(prop.promptHint!);
                      }}
                      aria-label={`${t("tryPrompt")}: ${prop.promptHint}`}
                      style={{
                        width: `${size}px`,
                        height: `${size}px`,
                        transform: prop.flipX ? "scaleX(-1)" : undefined,
                      }}
                      className={`${depthFilter} block cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-blue-600`}
                    >
                      <FloatingPropIllustration kind={prop.kind} />
                    </button>
                  ) : (
                    <div
                      style={{
                        width: `${size}px`,
                        height: `${size}px`,
                        transform: prop.flipX ? "scaleX(-1)" : undefined,
                      }}
                      className={depthFilter}
                    >
                      <FloatingPropIllustration kind={prop.kind} />
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Click-to-rain Malagasy props, piling at the bottom */}
        {fallProps.map((fallProp) => (
          <div
            key={fallProp.id}
            className="nb-anim-fall pointer-events-none absolute select-none"
            style={
              {
                left: fallProp.x,
                top: -80,
                width: fallProp.size,
                height: fallProp.size,
                "--nb-rot": `${fallProp.rotation}deg`,
                "--nb-fall-dist": `calc(var(--nb-fall-base) - ${fallProp.pile + fallProp.size}px)`,
                "--nb-fall-dur": `${fallProp.duration}ms`,
                animationDelay: `${fallProp.delay}ms`,
              } as React.CSSProperties
            }
          >
            <FloatingPropIllustration kind={fallProp.kind} />
          </div>
        ))}
      </div>
    </MotionConfig>
  );
}
