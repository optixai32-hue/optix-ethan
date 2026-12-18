/**
 * Nelth-IA Images — compact composer.
 *
 * Centered white card ~640 px: placeholder "Describe what you imagine",
 * single-line toolbar + Category (Image | Video | Gif) + contextual segment
 * (Nelth-V2 | Nelth-V3 for images — blue "NEW" badge on V3; 480p | 720p for
 * video) + Variations (1-4) + ratio + mic + circular blue ↑ button.
 * Compacted into a single-line pill when scrolling.
 */

import * as React from "react";
import { createPortal } from "react-dom";
import { ArrowUp, ChevronDown, Clapperboard, Film, Image as ImageIcon, Mic, Plus } from "lucide-react";
import { cx } from "@/images-app/ui";

export type ComposerCategory = "image" | "video" | "gif";
export type ImageModel = "v2" | "v3";
export type VideoResolution = "480p" | "720p";

export interface ComposerProps {
  prompt: string;
  onPromptChange(value: string): void;
  ratio: string;
  onRatioChange(value: string): void;
  ratios: string[];
  ratioDisabled: boolean;
  ratioAuto: boolean;
  category: ComposerCategory;
  onCategoryChange(category: ComposerCategory): void;
  imageModel: ImageModel;
  onImageModelChange(model: ImageModel): void;
  resolution: VideoResolution;
  onResolutionChange(resolution: VideoResolution): void;
  variations: number;
  onVariationsChange(value: number): void;
  variationsLocked: boolean;
  variationsLockHint?: string;
  compact: boolean;
  generating: boolean;
  disabled: boolean;
  panelOpen: boolean;
  onTogglePanel(): void;
  onGenerate(): void;
  references: Array<{ id: string; label: string; url: string | null }>;
  onRemoveReference(id: string): void;
}

function RatioGlyph({ ratio, className }: { ratio: string; className?: string }) {
  const [w, h] = ratio.split(":").map(Number);
  const value = w && h ? w / h : 1;
  const long = 13;
  const gw = value >= 1 ? long : Math.max(5, Math.round(long * value));
  const gh = value >= 1 ? Math.max(5, Math.round(long / value)) : long;
  return (
    <span
      aria-hidden="true"
      className={cx("inline-block rounded-[2px] bg-[var(--images-glyph)]", className)}
      style={{ width: gw, height: gh }}
    />
  );
}

function PopoverShell({
  open, onClose, children, width, anchorRef,
}: {
  open: boolean;
  onClose(): void;
  children: React.ReactNode;
  width: string;
  anchorRef: React.RefObject<HTMLDivElement | null>;
}) {
  const popRef = React.useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = React.useState<{ left: number; top: number } | null>(null);

  React.useLayoutEffect(() => {
    if (!open) { setPos(null); return; }
    const anchor = anchorRef.current;
    const pop = popRef.current;
    if (!anchor || !pop) return;

    const place = () => {
      const rect = anchor.getBoundingClientRect();
      const margin = 8;
      const vw = window.innerWidth;
      let left = rect.left;
      if (left + pop.offsetWidth > vw - margin) left = rect.right - pop.offsetWidth;
      left = Math.max(margin, Math.min(left, vw - margin - pop.offsetWidth));
      let top = rect.top - pop.offsetHeight - 8;
      if (top < margin) top = Math.min(rect.bottom + 8, Math.max(margin, window.innerHeight - margin - pop.offsetHeight));
      setPos((prev) =>
        prev && Math.abs(prev.left - left) < 0.5 && Math.abs(prev.top - top) < 0.5 ? prev : { left, top },
      );
    };

    place();
    const onMove = () => place();
    window.addEventListener("scroll", onMove, true);
    window.addEventListener("resize", onMove);
    return () => {
      window.removeEventListener("scroll", onMove, true);
      window.removeEventListener("resize", onMove);
    };
  }, [open, anchorRef]);

  if (!open || typeof document === "undefined") return null;

  const host = document.getElementById("nelth-images-overlay") ?? document.body;

  return createPortal(
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} />
      <div
        ref={popRef}
        className="images-pop fixed z-50 whitespace-nowrap rounded-[14px] border border-[var(--images-line)] bg-[var(--images-surface)] p-2 shadow-[var(--images-shadow-pop)]"
        style={{
          width,
          left: pos ? `${pos.left}px` : 0,
          top: pos ? `${pos.top}px` : 0,
          visibility: pos ? "visible" : "hidden",
        }}
      >
        {children}
      </div>
    </>,
    host,
  );
}

const CATEGORY_ICONS: Record<ComposerCategory, React.ReactNode> = {
  image: <ImageIcon className="size-[15px]" strokeWidth={2} aria-hidden="true" />,
  video: <Clapperboard className="size-[15px]" strokeWidth={2} aria-hidden="true" />,
  gif: <Film className="size-[15px]" strokeWidth={2} aria-hidden="true" />,
};

const CATEGORY_LABELS: Record<ComposerCategory, string> = {
  image: "Image",
  video: "Video",
  gif: "GIF",
};

function CategorySegment({ category, onChange }: { category: ComposerCategory; onChange(category: ComposerCategory): void }) {
  const options: ComposerCategory[] = ["image", "video", "gif"];
  return (
    <div className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[var(--images-chip-soft)] p-[3px]" role="radiogroup" aria-label="Media type">
      {options.map((option) => (
        <button
          key={option}
          type="button"
          role="radio"
          aria-checked={category === option}
          onClick={() => onChange(option)}
          title={
            option === "image"
              ? "Generate images (Nelth-V2 or Nelth-V3)"
              : option === "video"
                ? "Generate videos (480p or 720p)"
                : "Generate animated GIFs (Nelth-V3)"
          }
          className={cx(
            "flex items-center gap-1 rounded-full px-2 py-1 text-[13px] transition-all",
            category === option
              ? "border border-[var(--images-line)] bg-[var(--images-pill)] font-medium text-[var(--images-ink)] shadow-[var(--images-shadow-btn)]"
              : "font-medium text-[var(--images-muted)] hover:text-[var(--images-ink)]"
          )}
        >
          {CATEGORY_ICONS[option]}
          {CATEGORY_LABELS[option]}
        </button>
      ))}
    </div>
  );
}

function ImageModelSegment({ model, onChange }: { model: ImageModel; onChange(model: ImageModel): void }) {
  return (
    <div className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[var(--images-chip-soft)] p-[3px]" role="radiogroup" aria-label="Image model">
      <button
        type="button"
        role="radio"
        aria-checked={model === "v2"}
        onClick={() => onChange("v2")}
        title="Nelth-V2 — faithful and fast image editing"
        className={cx(
          "rounded-full px-2.5 py-1 text-[13px] transition-all",
          model === "v2"
            ? "border border-[var(--images-line)] bg-[var(--images-pill)] font-medium text-[var(--images-ink)] shadow-[var(--images-shadow-btn)]"
            : "font-medium text-[var(--images-muted)] hover:text-[var(--images-ink)]"
        )}
      >
        Nelth-V2
      </button>
      <button
        type="button"
        role="radio"
        aria-checked={model === "v3"}
        onClick={() => onChange("v3")}
        title="Nelth-V3 — new model, up to 4 variations"
        className={cx(
          "relative rounded-full px-2.5 py-1 text-[13px] transition-all",
          model === "v3"
            ? "border border-[var(--images-line)] bg-[var(--images-pill)] font-medium text-[var(--images-ink)] shadow-[var(--images-shadow-btn)]"
            : "font-medium text-[var(--images-muted)] hover:text-[var(--images-ink)]"
        )}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-[9px] left-1/2 -translate-x-1/2 text-[9px] font-bold uppercase leading-none tracking-[0.08em] text-[var(--images-accent)]"
        >
          new
        </span>
        Nelth-V3
      </button>
    </div>
  );
}

function ResolutionSegment({ resolution, onChange }: { resolution: VideoResolution; onChange(resolution: VideoResolution): void }) {
  return (
    <div className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[var(--images-chip-soft)] p-[3px]" role="radiogroup" aria-label="Video resolution">
      {(["480p", "720p"] as VideoResolution[]).map((option) => (
        <button
          key={option}
          type="button"
          role="radio"
          aria-checked={resolution === option}
          onClick={() => onChange(option)}
          title={option === "480p" ? "Standard resolution (faster)" : "HD 720p resolution (slower)"}
          className={cx(
            "rounded-full px-2.5 py-1 text-[13px] transition-all",
            resolution === option
              ? "border border-[var(--images-line)] bg-[var(--images-pill)] font-medium text-[var(--images-ink)] shadow-[var(--images-shadow-btn)]"
              : "font-medium text-[var(--images-muted)] hover:text-[var(--images-ink)]"
          )}
        >
          {option}
        </button>
      ))}
    </div>
  );
}

function VariationsGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cx("size-[15px]", className)} fill="currentColor" aria-hidden="true">
      <rect x="3" y="3" width="8" height="8" rx="2.5" />
      <rect x="13" y="3" width="8" height="8" rx="2.5" opacity="0.55" />
      <rect x="3" y="13" width="8" height="8" rx="2.5" opacity="0.55" />
      <rect x="13" y="13" width="8" height="8" rx="2.5" opacity="0.3" />
    </svg>
  );
}

function VariationsPicker({
  value, locked, lockHint, onChange,
}: {
  value: number;
  locked: boolean;
  lockHint?: string;
  onChange(value: number): void;
}) {
  const [open, setOpen] = React.useState(false);
  const anchorRef = React.useRef<HTMLDivElement | null>(null);

  if (locked) {
    return (
      <span
        className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[var(--images-line)] px-2 py-1.5 text-[13px] font-medium text-[var(--images-disabled)]"
        title={lockHint ?? "Single variation in this mode"}
      >
        <VariationsGlyph className="text-[var(--images-disabled)] opacity-60" />
        1×
      </span>
    );
  }

  return (
    <div ref={anchorRef} className="relative shrink-0 whitespace-nowrap">
      <button
        type="button"
        className="flex items-center gap-1 rounded-full border border-[var(--images-line)] px-2 py-1.5 text-[13px] font-medium text-[var(--images-ink)] transition-colors hover:bg-[var(--images-hover)]"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Number of variations"
        title="Number of variations (1 to 4)"
      >
        <VariationsGlyph className="text-[var(--images-muted)]" />
        {value}×
        <ChevronDown className="size-3 text-[var(--images-muted)]" strokeWidth={2} />
      </button>
      <PopoverShell open={open} onClose={() => setOpen(false)} width="164px" anchorRef={anchorRef}>
        <div role="listbox" aria-label="Variations" className="grid grid-cols-4 gap-1">
          {[1, 2, 3, 4].map((count) => (
            <button
              key={count}
              type="button"
              role="option"
              aria-selected={count === value}
              className={cx(
                "flex items-center justify-center rounded-[10px] px-0 py-2 text-[13px] font-medium transition-colors",
                count === value
                  ? "bg-[var(--images-chip)] text-[var(--images-ink)]"
                  : "text-[var(--images-muted)] hover:bg-[var(--images-hover)] hover:text-[var(--images-ink)]"
              )}
              onClick={() => { onChange(count); setOpen(false); }}
            >
              {count}×
            </button>
          ))}
        </div>
      </PopoverShell>
    </div>
  );
}

function RatioPicker({
  ratio, ratios, disabled, auto, onChange,
}: {
  ratio: string;
  ratios: string[];
  disabled: boolean;
  auto: boolean;
  onChange(value: string): void;
}) {
  const [open, setOpen] = React.useState(false);
  const anchorRef = React.useRef<HTMLDivElement | null>(null);

  if (disabled && auto) {
    return (
      <span
        className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[var(--images-line)] px-2 py-1.5 text-[13px] font-medium text-[var(--images-disabled)]"
        title="Default — follows the format of the reference image"
      >
        <svg viewBox="0 0 24 24" className="size-[15px] opacity-60" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2" />
        </svg>
        Auto
      </span>
    );
  }
  if (disabled) {
    return (
      <span className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[var(--images-line)] px-2 py-1.5 text-[13px] font-medium text-[var(--images-disabled)]" title="Format not controllable by the active engine">
        <RatioGlyph ratio={ratio} className="opacity-40" />
        {ratio}
      </span>
    );
  }
  return (
    <div ref={anchorRef} className="relative shrink-0 whitespace-nowrap">
      <button
        type="button"
        className="flex items-center gap-1 rounded-full border border-[var(--images-line)] px-2 py-1.5 text-[13px] font-medium text-[var(--images-ink)] transition-colors hover:bg-[var(--images-hover)]"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Format"
      >
        <RatioGlyph ratio={ratio} />
        {ratio}
        <ChevronDown className="size-3 text-[var(--images-muted)]" strokeWidth={2} />
      </button>
      <PopoverShell open={open} onClose={() => setOpen(false)} width="188px" anchorRef={anchorRef}>
        <div role="listbox" className="grid grid-cols-3 gap-1">
          {ratios.map((r) => (
            <button
              key={r}
              type="button"
              role="option"
              aria-selected={r === ratio}
              className={cx(
                "flex items-center justify-center gap-1.5 rounded-[10px] px-2 py-2 text-[12px] font-medium transition-colors",
                r === ratio ? "bg-[var(--images-chip)] text-[var(--images-ink)]" : "text-[var(--images-muted)] hover:bg-[var(--images-hover)] hover:text-[var(--images-ink)]"
              )}
              onClick={() => { onChange(r); setOpen(false); }}
            >
              <RatioGlyph ratio={r} className="scale-[0.9]" />
              {r}
            </button>
          ))}
        </div>
      </PopoverShell>
    </div>
  );
}

function MicButton({ onTranscript }: { onTranscript(text: string): void }) {
  const [listening, setListening] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const recRef = React.useRef<{ stop(): void; start(): void } | null>(null);

  const supported =
    typeof window !== "undefined" &&
    Boolean((window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition);

  if (!supported) return null;

  function toggle() {
    if (listening) {
      try { recRef.current?.stop(); } catch { /* ignore */ }
      setListening(false);
      return;
    }
    const global = window as unknown as {
      SpeechRecognition?: new () => Record<string, unknown>;
      webkitSpeechRecognition?: new () => Record<string, unknown>;
    };
    const SR = global.SpeechRecognition ?? global.webkitSpeechRecognition;
    if (!SR) return;
    const rec = new SR() as {
      lang: string; interimResults: boolean; continuous: boolean;
      onresult: ((event: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
      onerror: ((event: { error?: string }) => void) | null;
      onend: (() => void) | null;
      start(): void; stop(): void;
    };
    recRef.current = rec;
    rec.lang = (navigator.language || "fr-FR").toLowerCase();
    rec.interimResults = true;
    rec.continuous = false;
    rec.onresult = (event) => {
      let text = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const alternative = result?.[0];
        if (alternative) text += alternative.transcript;
      }
      if (text) onTranscript(text.trim());
    };
    rec.onerror = (event) => {
      setError(event?.error === "not-allowed" ? "Microphone refused" : null);
      setListening(false);
    };
    rec.onend = () => setListening(false);
    setError(null);
    try { rec.start(); setListening(true); } catch { setListening(false); }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      className={cx(
        "flex size-9 shrink-0 items-center justify-center rounded-full text-[var(--images-ink)] transition-colors hover:bg-[var(--images-chip)]",
        listening && "images-mic-live"
      )}
      title={listening ? "Stop dictation" : "Dictate the prompt"}
      aria-label={listening ? "Stop dictation" : "Dictate the prompt"}
      aria-pressed={listening}
    >
      <Mic className="size-[18px]" strokeWidth={1.8} />
      {listening && error && <span className="sr-only">{error}</span>}
    </button>
  );
}

export function Composer(props: ComposerProps) {
  const {
    prompt, onPromptChange, ratio, onRatioChange, ratios, ratioDisabled, ratioAuto,
    category, onCategoryChange, imageModel, onImageModelChange,
    resolution, onResolutionChange, variations, onVariationsChange,
    variationsLocked, variationsLockHint, compact, generating, disabled,
    panelOpen, onTogglePanel, onGenerate, references, onRemoveReference,
  } = props;

  const areaRef = React.useRef<HTMLTextAreaElement | null>(null);

  React.useEffect(() => {
    const el = areaRef.current;
    if (!el || compact) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 150)}px`;
  }, [prompt, compact]);

  const submit = () => {
    if (!prompt.trim() || generating || disabled) return;
    onGenerate();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  const placeholder = category === "video"
    ? "Describe the video to create"
    : category === "gif"
      ? "Describe the GIF to create"
      : "Describe what you imagine";

  return (
    <div className="rounded-[24px] border border-[var(--images-line)] bg-[var(--images-surface)] shadow-[var(--images-shadow-card)]">
      <div
        className={cx(
          "overflow-hidden transition-[max-height,opacity] duration-200",
          compact ? "max-h-0 opacity-0" : "max-h-[170px] opacity-100"
        )}
      >
        <textarea
          ref={areaRef}
          value={prompt}
          onChange={(e) => onPromptChange(e.target.value)}
          onKeyDown={onKeyDown}
          rows={1}
          placeholder={placeholder}
          aria-label="Description of the media to create"
          className="block w-full resize-none bg-transparent px-4 pb-1 pt-3.5 text-[15px] leading-6 text-[var(--images-ink)] outline-none placeholder:text-[var(--images-faint)]"
        />
        {references.length > 0 && (
          <div className="flex flex-wrap gap-2 px-4 pb-2">
            {references.map((ref) => (
              <span
                key={ref.id}
                className="flex max-w-[220px] items-center gap-1.5 rounded-full border border-[var(--images-line)] bg-[var(--images-subtle)] py-1 pl-1 pr-2 text-[12px] text-[var(--images-ink)]"
              >
                <span className="flex size-6 items-center justify-center overflow-hidden rounded-full bg-[var(--images-chip)] text-[10px] text-[var(--images-muted)]">
                  {ref.label.slice(0, 2).toUpperCase()}
                </span>
                <span className="truncate font-medium">{ref.label}</span>
                <button
                  type="button"
                  onClick={() => onRemoveReference(ref.id)}
                  className="flex size-4 shrink-0 items-center justify-center rounded-full text-[var(--images-muted)] hover:text-[var(--images-ink)]"
                  aria-label={`Detach ${ref.label}`}
                >
                  <svg viewBox="0 0 24 24" className="size-3" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                    <path d="M18 6 6 18M6 6l12 12" />
                  </svg>
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="relative flex items-center gap-1 px-2.5 pb-2.5 pt-2">
        <button
          type="button"
          onClick={onTogglePanel}
          className={cx(
            "flex size-8 shrink-0 items-center justify-center rounded-full text-[var(--images-ink)] transition-colors",
            panelOpen ? "bg-[var(--images-chip)]" : "hover:bg-[var(--images-chip)]"
          )}
          title="Attach media"
          aria-label="Attach media"
          aria-expanded={panelOpen}
        >
          <Plus className="size-[18px]" strokeWidth={2} />
        </button>

        {compact && (
          <input
            value={prompt}
            onChange={(e) => onPromptChange(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={placeholder}
            aria-label="Description of the media to create"
            className="min-w-0 flex-1 bg-transparent px-2 text-[15px] leading-6 text-[var(--images-ink)] outline-none placeholder:text-[var(--images-faint)]"
          />
        )}

        {!compact && (
          <div className="images-chips-scroll flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
            <CategorySegment category={category} onChange={onCategoryChange} />
            {category === "image" && (
              <ImageModelSegment model={imageModel} onChange={onImageModelChange} />
            )}
            {category === "video" && (
              <ResolutionSegment resolution={resolution} onChange={onResolutionChange} />
            )}
            <VariationsPicker
              value={variations}
              locked={variationsLocked}
              lockHint={variationsLockHint}
              onChange={onVariationsChange}
            />
            <RatioPicker
              ratio={ratio}
              ratios={ratios}
              disabled={ratioDisabled}
              auto={ratioAuto}
              onChange={onRatioChange}
            />
          </div>
        )}

        {!compact && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-20 w-5 bg-gradient-to-l from-[var(--images-surface)] to-transparent"
          />
        )}

        <div className="ml-auto flex shrink-0 items-center gap-1">
          <MicButton onTranscript={(text) => onPromptChange(prompt ? `${prompt} ${text}`.trim() : text)} />

          <button
            type="button"
            onClick={submit}
            disabled={disabled || generating || !prompt.trim()}
            className={cx(
              "flex size-9 shrink-0 items-center justify-center rounded-full text-[var(--images-on-accent)] transition-all",
              disabled || generating || !prompt.trim()
                ? "cursor-default bg-[var(--images-accent-soft)] text-[var(--images-on-accent)]"
                : "bg-[var(--images-accent)] hover:bg-[var(--images-accent-strong)] active:scale-95"
            )}
            title="Generate"
            aria-label="Generate"
          >
            {generating ? (
              <svg className="size-[18px] animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.35" strokeWidth="2.5" />
                <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            ) : (
              <ArrowUp className="size-[18px]" strokeWidth={2.4} />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
