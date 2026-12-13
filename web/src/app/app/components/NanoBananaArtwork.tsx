"use client";

/** Malagasy 3D-style SVG artwork for the home poster props. */

import React, { useId } from "react";

export type FloatingPropKind =
  | "baobab"
  | "ravinala"
  | "flamboyant"
  | "litchi"
  | "vanille"
  | "maki"
  | "eraser"
  | "cursor";

export function BaobabSvg({ className = "w-full h-full" }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 180 170" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`baobab-trunk-${uid}`} x1="55" y1="35" x2="128" y2="150" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D98A62" />
          <stop offset="48%" stopColor="#B86240" />
          <stop offset="100%" stopColor="#7C3C25" />
        </linearGradient>
        <linearGradient id={`baobab-canopy-${uid}`} x1="40" y1="12" x2="145" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#84CC6B" />
          <stop offset="55%" stopColor="#4D9E47" />
          <stop offset="100%" stopColor="#2F6E35" />
        </linearGradient>
      </defs>
      <ellipse cx="90" cy="154" rx="54" ry="9" fill="rgba(15, 23, 42, 0.12)" />
      <path
        d="M72 60 C70 86, 62 122, 54 148 C65 152, 115 152, 126 148 C118 122, 110 86, 108 60 L125 36 L114 33 L97 52 L90 30 L83 52 L66 33 L55 36 Z"
        fill={`url(#baobab-trunk-${uid})`}
      />
      <path d="M80 68 C78 92, 74 120, 68 144" stroke="rgba(255,226,204,0.45)" strokeWidth="5" strokeLinecap="round" />
      <path d="M95 72 C97 98, 102 125, 112 146" stroke="rgba(69,26,14,0.28)" strokeWidth="5" strokeLinecap="round" />
      <ellipse cx="64" cy="34" rx="26" ry="13" fill={`url(#baobab-canopy-${uid})`} />
      <ellipse cx="116" cy="34" rx="26" ry="13" fill={`url(#baobab-canopy-${uid})`} />
      <ellipse cx="90" cy="24" rx="34" ry="15" fill="#68B955" />
      <ellipse cx="86" cy="19" rx="22" ry="8" fill="rgba(217,249,157,0.45)" />
    </svg>
  );
}

export function RavinalaSvg({ className = "w-full h-full" }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 170 165" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`rav-leaf-${uid}`} x1="25" y1="20" x2="145" y2="110" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4ADE80" />
          <stop offset="52%" stopColor="#16A34A" />
          <stop offset="100%" stopColor="#14532D" />
        </linearGradient>
        <linearGradient id={`rav-trunk-${uid}`} x1="78" y1="88" x2="96" y2="152" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A1886F" />
          <stop offset="100%" stopColor="#5C4A3A" />
        </linearGradient>
      </defs>
      <ellipse cx="85" cy="153" rx="44" ry="8" fill="rgba(15, 23, 42, 0.11)" />
      {[-68, -46, -24, 0, 24, 46, 68].map((angle, i) => (
        <g key={angle} transform={`rotate(${angle} 85 96)`}>
          <path d="M85 96 L83 38 C76 26, 78 14, 85 10 C92 14, 94 26, 87 38 Z" fill={i % 2 === 0 ? `url(#rav-leaf-${uid})` : "#22C55E"} />
          <path d="M85 94 L85 16" stroke="rgba(220,252,231,0.55)" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      ))}
      <path d="M77 92 L93 92 L91 150 L79 150 Z" fill={`url(#rav-trunk-${uid})`} />
      <path d="M71 84 L85 102 L99 84 L85 74 Z" fill="#15803D" />
      <path d="M75 85 L85 98 L95 85" stroke="#86EFAC" strokeWidth="2" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function FlamboyantSvg({ className = "w-full h-full" }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 170 155" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
      <defs>
        <radialGradient id={`flamb-red-${uid}`} cx="45%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#FB923C" />
          <stop offset="45%" stopColor="#EF4444" />
          <stop offset="100%" stopColor="#B91C1C" />
        </radialGradient>
        <linearGradient id={`flamb-wood-${uid}`} x1="70" y1="65" x2="100" y2="145" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#8C6D53" />
          <stop offset="100%" stopColor="#4A3628" />
        </linearGradient>
      </defs>
      <ellipse cx="85" cy="142" rx="48" ry="8" fill="rgba(15, 23, 42, 0.1)" />
      <path d="M78 140 C80 112, 82 92, 85 74 L48 52 L53 47 L85 65 L118 48 L122 54 L91 74 C92 92, 94 114, 96 140 Z" fill={`url(#flamb-wood-${uid})`} />
      <ellipse cx="52" cy="54" rx="28" ry="12" fill="#22A052" />
      <ellipse cx="118" cy="54" rx="28" ry="12" fill="#1E8E48" />
      <ellipse cx="85" cy="48" rx="34" ry="14" fill="#2BB65E" />
      <ellipse cx="54" cy="44" rx="26" ry="14" fill={`url(#flamb-red-${uid})`} />
      <ellipse cx="116" cy="45" rx="25" ry="13" fill={`url(#flamb-red-${uid})`} />
      <ellipse cx="85" cy="32" rx="36" ry="17" fill={`url(#flamb-red-${uid})`} />
      <ellipse cx="80" cy="26" rx="20" ry="7" fill="rgba(254,215,170,0.45)" />
    </svg>
  );
}

export function LitchiSvg({ className = "w-full h-full" }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
      <defs>
        <radialGradient id={`litchi-skin-${uid}`} cx="36%" cy="32%" r="68%">
          <stop offset="0%" stopColor="#FB7185" />
          <stop offset="55%" stopColor="#E11D48" />
          <stop offset="100%" stopColor="#881337" />
        </radialGradient>
        <radialGradient id={`litchi-flesh-${uid}`} cx="42%" cy="38%" r="65%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="70%" stopColor="#F1F5F9" />
          <stop offset="100%" stopColor="#CBD5E1" />
        </radialGradient>
      </defs>
      <ellipse cx="60" cy="106" rx="40" ry="7" fill="rgba(15, 23, 42, 0.1)" />
      <path d="M58 26 C40 12, 22 18, 18 32 C32 34, 48 34, 58 26 Z" fill="#16A34A" />
      <path d="M62 26 C80 12, 98 18, 102 32 C88 34, 72 34, 62 26 Z" fill="#22C55E" />
      <path d="M60 16 L60 36" stroke="#78350F" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="44" cy="64" r="27" fill={`url(#litchi-skin-${uid})`} />
      <circle cx="34" cy="54" r="2.2" fill="rgba(255,228,230,0.42)" />
      <circle cx="45" cy="48" r="2.2" fill="rgba(255,228,230,0.38)" />
      <circle cx="32" cy="68" r="2" fill="rgba(136,19,55,0.45)" />
      <circle cx="74" cy="70" r="26" fill="#BE123C" />
      <circle cx="74" cy="69" r="22" fill={`url(#litchi-flesh-${uid})`} />
      <ellipse cx="75" cy="71" rx="8.5" ry="10.5" fill="#451A03" />
      <ellipse cx="72" cy="67" rx="2.5" ry="3.5" fill="rgba(255,255,255,0.45)" />
    </svg>
  );
}

export function VanilleSvg({ className = "w-full h-full" }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 130 120" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`van-pod-${uid}`} x1="22" y1="60" x2="108" y2="96" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#5C3A21" />
          <stop offset="50%" stopColor="#3B2314" />
          <stop offset="100%" stopColor="#1E1008" />
        </linearGradient>
        <radialGradient id={`van-petal-${uid}`} cx="45%" cy="40%" r="65%">
          <stop offset="0%" stopColor="#FEF9C3" />
          <stop offset="70%" stopColor="#FDE047" />
          <stop offset="100%" stopColor="#D97706" />
        </radialGradient>
      </defs>
      <ellipse cx="65" cy="107" rx="44" ry="7" fill="rgba(15, 23, 42, 0.1)" />
      <path d="M22 86 C48 76, 78 66, 108 54" stroke={`url(#van-pod-${uid})`} strokeWidth="8.5" strokeLinecap="round" />
      <path d="M26 70 C54 78, 82 86, 110 96" stroke={`url(#van-pod-${uid})`} strokeWidth="8" strokeLinecap="round" />
      <path d="M32 82 C56 74, 78 66, 98 58" stroke="rgba(255,255,255,0.28)" strokeWidth="2" strokeLinecap="round" />
      {[0, 72, 144, 216, 288].map((angle) => (
        <ellipse key={angle} cx="65" cy="34" rx="11" ry="22" fill={`url(#van-petal-${uid})`} transform={`rotate(${angle} 65 52)`} />
      ))}
      <circle cx="65" cy="52" r="9.5" fill="#FEF08A" stroke="#CA8A04" strokeWidth="2" />
      <circle cx="65" cy="52" r="4" fill="#A16207" />
    </svg>
  );
}

export function MakiSvg({ className = "w-full h-full" }: { className?: string }) {
  return (
    <svg viewBox="0 0 130 130" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
      <ellipse cx="64" cy="116" rx="40" ry="7" fill="rgba(15, 23, 42, 0.12)" />
      <path d="M84 96 C112 92, 116 54, 102 30 C95 18, 84 18, 80 26" stroke="#F8FAFC" strokeWidth="12" strokeLinecap="round" fill="none" />
      <path d="M84 96 C112 92, 116 54, 102 30 C95 18, 84 18, 80 26" stroke="#1E293B" strokeWidth="12" strokeDasharray="10 10" strokeLinecap="butt" fill="none" />
      <ellipse cx="60" cy="84" rx="24" ry="28" fill="#94A3B8" />
      <ellipse cx="58" cy="86" rx="14" ry="20" fill="#F1F5F9" />
      <ellipse cx="38" cy="40" rx="8" ry="12" transform="rotate(-24 38 40)" fill="#E2E8F0" />
      <ellipse cx="78" cy="40" rx="8" ry="12" transform="rotate(24 78 40)" fill="#E2E8F0" />
      <circle cx="58" cy="49" r="20" fill="#F8FAFC" />
      <ellipse cx="50" cy="48" rx="6.5" ry="5.5" fill="#1E293B" />
      <ellipse cx="66" cy="48" rx="6.5" ry="5.5" fill="#1E293B" />
      <circle cx="50" cy="48" r="2.6" fill="#F59E0B" />
      <circle cx="66" cy="48" r="2.6" fill="#F59E0B" />
      <circle cx="50.7" cy="47.3" r="1" fill="#FFFFFF" />
      <circle cx="66.7" cy="47.3" r="1" fill="#FFFFFF" />
      <ellipse cx="58" cy="57" rx="6" ry="5" fill="#1E293B" />
    </svg>
  );
}

export function StudioEraserSvg({ className = "w-full h-full" }: { className?: string }) {
  return (
    <svg viewBox="0 0 110 90" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
      <ellipse cx="55" cy="76" rx="38" ry="8" fill="rgba(15, 23, 42, 0.1)" />
      <path d="M18 46 L52 24 L82 40 L48 62 Z" fill="#60A5FA" />
      <path d="M18 46 L48 62 L48 74 L18 58 Z" fill="#2563EB" />
      <path d="M52 24 L74 10 L104 26 L82 40 Z" fill="#FDA4AF" />
      <path d="M48 62 L82 40 L104 26 L104 38 L48 74 Z" fill="#FB7185" />
      <path d="M22 46 L74 13" stroke="rgba(255,255,255,0.55)" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function CursorArrowSvg({ className = "w-full h-full" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 44" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
      <path d="M8 5 L32 21 L20 24 L26 36 L20 39 L14 27 L6 33 Z" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2.8" strokeLinejoin="round" />
    </svg>
  );
}

export function FloatingPropIllustration({ kind }: { kind: FloatingPropKind }) {
  switch (kind) {
    case "baobab":
      return <BaobabSvg />;
    case "ravinala":
      return <RavinalaSvg />;
    case "flamboyant":
      return <FlamboyantSvg />;
    case "litchi":
      return <LitchiSvg />;
    case "vanille":
      return <VanilleSvg />;
    case "maki":
      return <MakiSvg />;
    case "eraser":
      return <StudioEraserSvg />;
    case "cursor":
      return <CursorArrowSvg />;
  }
}
