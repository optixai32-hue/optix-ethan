"use client";

/**
 * Background poster for the home (new-session) view, adapted from the
 * Gemini "Nano Banana 3" welcome screen: soft blue radial glow, floating
 * tilted photo cards and 3D banana/fruit props drifting around the
 * central greeting + composer (which stay untouched above it).
 * Clicking anywhere on the empty hero area rains whole bananas that
 * pile up at the bottom, like in the reference video.
 * Shown only while the home view is empty (see AppPage), on desktop
 * and mobile (smaller, repositioned, fewer props on small screens).
 */

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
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

type FloatVariant = "a" | "b" | "c" | "parade" | "parade-rev";
type DepthLayer = "far" | "mid" | "near";
type PropKind = "bunch" | "whole-banana" | "peeled-banana" | "slice" | "citrus" | "eraser" | "cursor";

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
  { id: "prop-left-bunch", kind: "bunch", xPercent: 10.5, yPercent: 68.5, sizePx: 126, baseRotateDeg: -8, entryOffset: { x: 340, y: -160, scale: 0.3, rotate: 24 }, floatVariant: "b", durationSec: 12.5, delaySec: -1.8, depth: "near", mobileVisible: true, promptHint: "A cheerful bunch of ripe bananas floating in a bright studio scene" },
  { id: "prop-right-eraser", kind: "eraser", xPercent: 75.2, yPercent: 52, sizePx: 74, baseRotateDeg: -22, entryOffset: { x: -240, y: -60, scale: 0.25, rotate: 30 }, floatVariant: "a", durationSec: 11, delaySec: -3.5, depth: "mid", mobileVisible: false, promptHint: "A colorful studio eraser with pink and blue layers on a clean backdrop" },
  { id: "prop-right-banana", kind: "whole-banana", xPercent: 77.5, yPercent: 76, sizePx: 148, baseRotateDeg: -16, entryOffset: { x: -280, y: -220, scale: 0.28, rotate: -26 }, floatVariant: "parade-rev", durationSec: 14.5, delaySec: -2.2, depth: "near", mobileVisible: true, promptHint: "A single glossy banana with soft studio reflections and playful shadows" },
  { id: "parade-slice-far-1", kind: "slice", xPercent: 12, yPercent: 84, sizePx: 44, baseRotateDeg: 18, entryOffset: { x: 260, y: -250, scale: 0.15, rotate: -40 }, floatVariant: "parade", durationSec: 13, delaySec: -4.1, depth: "far", mobileVisible: false },
  { id: "parade-peeled-1", kind: "peeled-banana", xPercent: 19, yPercent: 78, sizePx: 92, baseRotateDeg: -18, entryOffset: { x: 210, y: -230, scale: 0.2, rotate: 22 }, floatVariant: "c", durationSec: 15.5, delaySec: -6.4, depth: "mid", mobileVisible: true, promptHint: "A freshly peeled banana with its peel curling open, minimal studio shot" },
  { id: "parade-slice-2", kind: "slice", xPercent: 31, yPercent: 86, sizePx: 54, baseRotateDeg: -24, entryOffset: { x: 110, y: -260, scale: 0.2, rotate: 45 }, floatVariant: "parade-rev", durationSec: 12.2, delaySec: -1.4, depth: "mid", mobileVisible: true },
  { id: "parade-whole-center-left", kind: "whole-banana", xPercent: 41, yPercent: 82, sizePx: 96, baseRotateDeg: 14, flipX: true, entryOffset: { x: 40, y: -240, scale: 0.22, rotate: -25 }, floatVariant: "parade", durationSec: 16.5, delaySec: -7.8, depth: "far", mobileVisible: false },
  { id: "parade-citrus-mid", kind: "citrus", xPercent: 52, yPercent: 85, sizePx: 58, baseRotateDeg: 12, entryOffset: { x: -20, y: -250, scale: 0.18, rotate: 35 }, floatVariant: "b", durationSec: 13.8, delaySec: -3.1, depth: "mid", mobileVisible: true },
  { id: "parade-slice-3", kind: "slice", xPercent: 61, yPercent: 81, sizePx: 48, baseRotateDeg: 28, entryOffset: { x: -90, y: -230, scale: 0.18, rotate: -30 }, floatVariant: "parade-rev", durationSec: 11.8, delaySec: -5.5, depth: "far", mobileVisible: false },
  { id: "parade-peeled-2", kind: "peeled-banana", xPercent: 68, yPercent: 86, sizePx: 88, baseRotateDeg: 20, flipX: true, entryOffset: { x: -160, y: -240, scale: 0.22, rotate: -20 }, floatVariant: "parade", durationSec: 14.2, delaySec: -8.3, depth: "mid", mobileVisible: false },
  { id: "parade-whole-far-left", kind: "whole-banana", xPercent: 2.5, yPercent: 83, sizePx: 110, baseRotateDeg: 28, entryOffset: { x: 380, y: -240, scale: 0.22, rotate: -32 }, floatVariant: "c", durationSec: 15, delaySec: -2.9, depth: "mid", mobileVisible: false },
  { id: "parade-citrus-right", kind: "citrus", xPercent: 90, yPercent: 72, sizePx: 66, baseRotateDeg: -15, entryOffset: { x: -340, y: -160, scale: 0.2, rotate: 30 }, floatVariant: "a", durationSec: 13.2, delaySec: -4.7, depth: "mid", mobileVisible: true },
  { id: "parade-bunch-right", kind: "bunch", xPercent: 87, yPercent: 84, sizePx: 116, baseRotateDeg: 14, flipX: true, entryOffset: { x: -350, y: -250, scale: 0.25, rotate: -22 }, floatVariant: "parade-rev", durationSec: 15.8, delaySec: -6.9, depth: "near", mobileVisible: false },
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

function BananaBunchSvg() {
  const uid = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 180 150" fill="none" className="w-full h-full" aria-hidden="true">
      <defs>
        <linearGradient id={`b1-${uid}`} x1="25" y1="30" x2="145" y2="125" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF066" />
          <stop offset="48%" stopColor="#FFD426" />
          <stop offset="100%" stopColor="#E69D00" />
        </linearGradient>
        <linearGradient id={`b2-${uid}`} x1="40" y1="20" x2="155" y2="115" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFE952" />
          <stop offset="55%" stopColor="#FFC719" />
          <stop offset="100%" stopColor="#D68C00" />
        </linearGradient>
        <linearGradient id={`b3-${uid}`} x1="65" y1="15" x2="165" y2="105" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF47A" />
          <stop offset="55%" stopColor="#FFD82E" />
          <stop offset="100%" stopColor="#DF9500" />
        </linearGradient>
        <linearGradient id={`stem-${uid}`} x1="120" y1="12" x2="148" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7C5E26" />
          <stop offset="55%" stopColor="#A68B38" />
          <stop offset="100%" stopColor="#C9AE42" />
        </linearGradient>
      </defs>
      <ellipse cx="92" cy="134" rx="68" ry="10" fill="rgba(15, 23, 42, 0.12)" />
      <path d="M126 19 C152 44, 150 96, 86 106 C58 110, 32 100, 24 88 C36 93, 64 92, 92 78 C118 65, 126 39, 120 20 Z" fill={`url(#b3-${uid})`} />
      <path d="M119 24 C140 58, 128 116, 54 121 C32 122, 16 112, 12 101 C28 106, 56 103, 84 87 C110 71, 118 44, 114 24 Z" fill={`url(#b2-${uid})`} />
      <path d="M113 30 C134 74, 110 130, 40 131 C22 131, 12 121, 12 113 C30 118, 60 112, 86 93 C109 76, 114 50, 108 30 Z" fill={`url(#b1-${uid})`} />
      <path d="M107 48 C105 80, 79 110, 34 121" stroke="rgba(255,255,255,0.72)" strokeWidth="4.2" strokeLinecap="round" />
      <path d="M122 39 C125 68, 105 97, 65 107" stroke="rgba(255,255,255,0.52)" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M135 34 C140 58, 124 84, 92 94" stroke="rgba(255,255,255,0.42)" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M105 30 C108 15, 120 9, 134 13 C139 20, 137 31, 129 36 C120 33, 112 31, 105 30 Z" fill={`url(#stem-${uid})`} />
      <circle cx="13" cy="115" r="3.4" fill="#4A3516" />
      <circle cx="13" cy="103" r="3" fill="#4A3516" />
      <circle cx="25" cy="90" r="2.7" fill="#4A3516" />
    </svg>
  );
}

function WholeBananaSvg() {
  const uid = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 160 120" fill="none" className="w-full h-full" aria-hidden="true">
      <defs>
        <linearGradient id={`wb-${uid}`} x1="15" y1="20" x2="140" y2="105" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF16E" />
          <stop offset="45%" stopColor="#FFD21F" />
          <stop offset="100%" stopColor="#DE9200" />
        </linearGradient>
      </defs>
      <ellipse cx="82" cy="105" rx="52" ry="7" fill="rgba(15, 23, 42, 0.1)" />
      <path d="M132 18 C142 32, 136 68, 102 88 C68 108, 28 98, 14 78 C11 73, 15 67, 22 69 C45 77, 74 75, 96 58 C114 44, 120 26, 118 16 C122 13, 128 14, 132 18 Z" fill={`url(#wb-${uid})`} />
      <path d="M119 30 C112 52, 84 79, 34 79" stroke="rgba(255,255,255,0.72)" strokeWidth="4.2" strokeLinecap="round" />
      <path d="M118 17 C118 10, 125 7, 131 11 L133 19 C128 19, 122 18, 118 17 Z" fill="#8E7227" />
      <ellipse cx="16" cy="73" rx="3.4" ry="2.6" transform="rotate(-24 16 73)" fill="#4D3715" />
    </svg>
  );
}

function PeeledBananaSvg() {
  const uid = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 130 140" fill="none" className="w-full h-full" aria-hidden="true">
      <defs>
        <linearGradient id={`fl-${uid}`} x1="50" y1="12" x2="80" y2="85" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFBEB" />
          <stop offset="60%" stopColor="#FBE9A8" />
          <stop offset="100%" stopColor="#EAD07A" />
        </linearGradient>
        <linearGradient id={`pl-${uid}`} x1="20" y1="55" x2="105" y2="125" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFE84D" />
          <stop offset="55%" stopColor="#FFC414" />
          <stop offset="100%" stopColor="#DA8D00" />
        </linearGradient>
      </defs>
      <ellipse cx="66" cy="128" rx="40" ry="7" fill="rgba(15, 23, 42, 0.1)" />
      <path d="M57 16 C64 11, 74 14, 76 23 L79 72 L52 72 L53 24 C53 20, 55 17, 57 16 Z" fill={`url(#fl-${uid})`} />
      <path d="M51 64 C47 45, 55 34, 65 34 C76 34, 83 46, 80 64 Z" fill="#FFF2B8" />
      <path d="M52 63 C35 61, 18 76, 17 95 C26 91, 38 86, 52 84 Z" fill={`url(#pl-${uid})`} />
      <path d="M80 63 C98 60, 114 76, 114 96 C103 91, 92 86, 80 84 Z" fill={`url(#pl-${uid})`} />
      <path d="M51 62 L81 62 C82 88, 76 112, 66 122 C56 112, 50 88, 51 62 Z" fill={`url(#pl-${uid})`} />
      <path d="M54 64 C56 88, 61 103, 66 110 C71 103, 76 88, 78 64 C71 76, 61 76, 54 64 Z" fill="#FFE033" />
      <rect x="61" y="119" width="10" height="8" rx="3" fill="#7D6221" />
    </svg>
  );
}

function BananaSliceSvg() {
  const uid = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 90 90" fill="none" className="w-full h-full" aria-hidden="true">
      <defs>
        <radialGradient id={`sl-${uid}`} cx="42%" cy="38%" r="60%">
          <stop offset="0%" stopColor="#FFFDF2" />
          <stop offset="68%" stopColor="#F9E9AC" />
          <stop offset="100%" stopColor="#E6C66A" />
        </radialGradient>
      </defs>
      <ellipse cx="45" cy="51" rx="33" ry="27" fill="#E6B21A" />
      <ellipse cx="45" cy="48" rx="33" ry="27" fill="#F8D23A" />
      <ellipse cx="45" cy="45" rx="29" ry="23" fill={`url(#sl-${uid})`} />
      <path d="M45 36 C46 41, 45 45, 45 45 M45 45 C50 47, 53 50, 53 50 M45 45 C40 47, 37 50, 37 50" stroke="rgba(180, 138, 52, 0.45)" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

function CitrusSliceSvg() {
  return (
    <svg viewBox="0 0 100 100" fill="none" className="w-full h-full" aria-hidden="true">
      <circle cx="50" cy="52" r="40" fill="#EA580C" />
      <circle cx="50" cy="49" r="40" fill="#FB923C" />
      <circle cx="50" cy="49" r="35" fill="#FFF7ED" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
        <path key={angle} d="M50 49 L44 19 A31 31 0 0 1 56 19 Z" fill="#FB923C" opacity="0.92" transform={`rotate(${angle} 50 49)`} />
      ))}
      <circle cx="50" cy="49" r="5.5" fill="#FFF7ED" />
    </svg>
  );
}

function StudioEraserSvg() {
  return (
    <svg viewBox="0 0 110 90" fill="none" className="w-full h-full" aria-hidden="true">
      <ellipse cx="55" cy="76" rx="38" ry="8" fill="rgba(15, 23, 42, 0.1)" />
      <path d="M18 46 L52 24 L82 40 L48 62 Z" fill="#60A5FA" />
      <path d="M18 46 L48 62 L48 74 L18 58 Z" fill="#2563EB" />
      <path d="M52 24 L74 10 L104 26 L82 40 Z" fill="#FDA4AF" />
      <path d="M48 62 L82 40 L104 26 L104 38 L48 74 Z" fill="#FB7185" />
    </svg>
  );
}

function CursorArrowSvg() {
  return (
    <svg viewBox="0 0 40 44" fill="none" className="w-full h-full" aria-hidden="true">
      <path d="M8 5 L32 21 L20 24 L26 36 L20 39 L14 27 L6 33 Z" fill="#FFFFFF" stroke="#1E2939" strokeWidth="2.8" strokeLinejoin="round" />
    </svg>
  );
}

function PropArtwork({ kind }: { kind: PropKind }) {
  switch (kind) {
    case "bunch": return <BananaBunchSvg />;
    case "whole-banana": return <WholeBananaSvg />;
    case "peeled-banana": return <PeeledBananaSvg />;
    case "slice": return <BananaSliceSvg />;
    case "citrus": return <CitrusSliceSvg />;
    case "eraser": return <StudioEraserSvg />;
    case "cursor": return <CursorArrowSvg />;
  }
}

interface FallingBanana {
  id: number;
  x: number;
  size: number;
  rotation: number;
  pile: number;
  duration: number;
  delay: number;
}

const MAX_BANANAS = 80;
let nextBananaId = 0;

function randomFallingBanana(x: number, delay = 0): FallingBanana {
  nextBananaId += 1;
  return {
    id: nextBananaId,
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
  const [fallBananas, setFallBananas] = useState<FallingBanana[]>([]);
  const [isLowPower] = useState(
    () =>
      typeof window !== "undefined" &&
      (navigator.hardwareConcurrency ?? 8) <= 4,
  );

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
        setFallBananas((prev) => [...prev, randomFallingBanana(x, i * 160)]);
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
    setFallBananas((prev) => {
      const spawned = Array.from({ length: 4 }, (_, i) =>
        randomFallingBanana(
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

        {/* 3D banana / fruit / studio props (some clickable prompts) */}
        <div className="pointer-events-none absolute inset-0 mx-auto max-w-[1440px]">
          {visibleProps.map((prop, index) => {
            const size = isMobile ? Math.round(prop.sizePx * 0.62) : prop.sizePx;
            const left = isMobile
              ? prop.xPercent < 25
                ? 6
                : prop.xPercent < 50
                  ? 29
                  : prop.xPercent < 70
                    ? 52
                    : 74
              : prop.xPercent;
            const top = isMobile
              ? prop.kind === "citrus" && prop.xPercent > 80
                ? 83
                : Math.max(82, prop.yPercent)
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
                      <PropArtwork kind={prop.kind} />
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
                      <PropArtwork kind={prop.kind} />
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Click-to-rain bananas (whole-banana SVG), piling at the bottom */}
        {fallBananas.map((banana) => (
          <div
            key={banana.id}
            className="nb-anim-fall pointer-events-none absolute select-none"
            style={
              {
                left: banana.x,
                top: -80,
                width: banana.size,
                height: banana.size * 0.75,
                "--nb-rot": `${banana.rotation}deg`,
                "--nb-fall-dist": `calc(var(--nb-fall-base) - ${banana.pile + banana.size * 0.75}px)`,
                "--nb-fall-dur": `${banana.duration}ms`,
                animationDelay: `${banana.delay}ms`,
              } as React.CSSProperties
            }
          >
            <WholeBananaSvg />
          </div>
        ))}
      </div>
    </MotionConfig>
  );
}
