"use client";

/**
 * Home hero decoration inspired by the Gemini "Nano Banana 3" welcome
 * screen: a soft blue gradient, tilted photo cards floating on both
 * sides of the greeting, and banana emojis that rain down and pile up
 * at the bottom of the hero area whenever the user clicks it.
 */

import { useCallback, useRef, useState } from "react";
import { cn } from "@opal/utils";

interface FloatingCard {
  src: string;
  className: string;
  widthClass: string;
  rotate: number;
  delay: string;
}

const FLOATING_CARDS: FloatingCard[] = [
  // Left cluster
  { src: "/home-cards/tulips.png", className: "left-[5%] top-[10%] hidden lg:block", widthClass: "w-[118px] xl:w-[136px]", rotate: -7, delay: "0s" },
  { src: "/home-cards/friends.png", className: "left-[0%] top-[36%] hidden lg:block", widthClass: "w-[104px] xl:w-[122px]", rotate: -5, delay: "0.8s" },
  { src: "/home-cards/interior.png", className: "left-[12%] top-[24%] hidden xl:block", widthClass: "w-[104px]", rotate: 3, delay: "1.6s" },
  { src: "/home-cards/dog.png", className: "left-[13%] top-[54%] hidden xl:block", widthClass: "w-[96px]", rotate: 5, delay: "2.3s" },
  // Right cluster
  { src: "/home-cards/abstract.png", className: "right-[12%] top-[18%] hidden xl:block", widthClass: "w-[106px]", rotate: 6, delay: "0.5s" },
  { src: "/home-cards/bwfaces.png", className: "right-[5%] top-[8%] hidden xl:block", widthClass: "w-[108px]", rotate: -4, delay: "1.9s" },
  { src: "/home-cards/silhouette.png", className: "right-[2%] top-[34%] hidden lg:block", widthClass: "w-[118px] xl:w-[138px]", rotate: 8, delay: "1.2s" },
];

interface FallingBanana {
  id: number;
  /** Offset from the hero container's left edge, in px. */
  x: number;
  size: number;
  rotation: number;
  /** Height of the pile position counted from the container's bottom, in px. */
  pile: number;
  duration: number;
  landed: boolean;
}

const BANANA = "\u{1F34C}";
const MAX_BANANAS = 80;

let nextId = 0;

function randomBanana(x: number, landed: boolean): FallingBanana {
  nextId += 1;
  return {
    id: nextId,
    x,
    size: 30 + Math.round(Math.random() * 30),
    rotation: Math.round(Math.random() * 70) - 35,
    pile: Math.round(Math.random() * 46),
    duration: 1500 + Math.round(Math.random() * 700),
    landed,
  };
}

const KEYFRAMES = `
@keyframes nelth-home-float {
  from { transform: translateY(-6px) rotate(var(--home-rot)); }
  to { transform: translateY(8px) rotate(var(--home-rot)); }
}
@keyframes nelth-home-fall {
  0% { transform: translate3d(0, 0, 0) rotate(0deg); opacity: 1; }
  55% { transform: translate3d(10px, calc(var(--home-fall) * 0.55), 0) rotate(calc(var(--home-rot) * 0.6)); }
  78% { transform: translate3d(-4px, var(--home-fall), 0) rotate(var(--home-rot)); }
  88% { transform: translate3d(0, calc(var(--home-fall) - 14px), 0) rotate(calc(var(--home-rot) + 6deg)); }
  100% { transform: translate3d(0, calc(var(--home-fall) - 4px), 0) rotate(var(--home-rot)); opacity: 1; }
}
@media (prefers-reduced-motion: reduce) {
  .nelth-home-float, .nelth-home-fall { animation: none !important; }
}
`;

export function HomeDecor() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [bananas, setBananas] = useState<FallingBanana[]>(() => [
    // A small starter bunch in both bottom corners, like the video's opening frame.
    randomBanana(24, true),
    randomBanana(66, true),
    randomBanana(108, true),
  ]);

  const handleClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const clickX = e.clientX - rect.left;
    // Fall distance: from just above the hero to the pile at its bottom.
    const fallBase = rect.height + 60;
    setBananas((prev) => {
      const spawned = Array.from({ length: 4 }, (_, i) =>
        randomBanana(clickX + (i - 1.5) * 46 + (Math.random() * 24 - 12), false),
      );
      return [...prev, ...spawned].slice(-MAX_BANANAS);
    });
    // Store the fall base on the container so items can read it as a CSS var.
    containerRef.current?.style.setProperty("--home-fall-base", `${fallBase}px`);
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden
      onClick={handleClick}
      className="absolute inset-0 z-0 hidden overflow-hidden md:block"
      style={
        {
          background:
            "radial-gradient(ellipse 75% 65% at 50% 38%, rgba(147,197,253,0.30), rgba(191,219,254,0.14) 55%, rgba(219,234,254,0) 78%)",
          "--home-fall-base": "70vh",
        } as React.CSSProperties
      }
    >
      <style>{KEYFRAMES}</style>

      {/* Floating photo cards */}
      {FLOATING_CARDS.map((card) => (
        <div
          key={card.src}
          className={cn(
            "nelth-home-float absolute aspect-[3/4] overflow-hidden rounded-[18px] shadow-2xl",
            card.className,
            card.widthClass,
          )}
          style={
            {
              "--home-rot": `${card.rotate}deg`,
              animation: `nelth-home-float 5.5s ease-in-out ${card.delay} infinite alternate`,
            } as React.CSSProperties
          }
        >
          <img
            src={card.src}
            alt=""
            draggable={false}
            className="h-full w-full object-cover"
          />
        </div>
      ))}

      {/* Bananas: the starter bunch rests at the bottom corners; clicked
          bananas fall from above and settle into the pile. */}
      {bananas.map((banana) =>
        banana.landed ? (
          <div
            key={banana.id}
            className="pointer-events-none absolute select-none"
            style={{
              left: banana.x,
              bottom: banana.pile,
              fontSize: banana.size,
              transform: `rotate(${banana.rotation}deg)`,
            }}
          >
            {BANANA}
          </div>
        ) : (
          <div
            key={banana.id}
            className="nelth-home-fall pointer-events-none absolute select-none"
            style={
              {
                left: banana.x,
                top: -70,
                fontSize: banana.size,
                "--home-rot": `${banana.rotation}deg`,
                "--home-fall": `calc(var(--home-fall-base) - ${banana.pile + banana.size}px)`,
                animation: `nelth-home-fall ${banana.duration}ms cubic-bezier(0.3, 0.6, 0.45, 1) forwards`,
              } as React.CSSProperties
            }
          >
            {BANANA}
          </div>
        ),
      )}
    </div>
  );
}
