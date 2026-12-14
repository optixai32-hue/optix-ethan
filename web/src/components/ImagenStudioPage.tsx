"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowLeft,
  ArrowUp,
  Check,
  ChevronDown,
  Download,
  ImagePlus,
  Images,
  MessageSquare,
  Mic,
  Pencil,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Wand2,
  X,
} from "lucide-react";
import {
  DEFAULT_IMAGEN_AMBIENT,
  IMAGEN_CARDS,
  IMAGEN_CATEGORIES,
  IMAGEN_FORMATS,
  IMAGEN_QUALITY_MODES,
  type ImagenAspectFormat,
  type ImagenCardItem,
  type ImagenCategoryId,
  type ImagenQualityMode,
  buildImagenPromptFromTemplate,
  getAllStyleTagOptions,
  getImagenCardsForCategory,
} from "@/utils/imagenStudio";
import {
  applyMockDescribeEdit,
  applyMockStyleEdit,
} from "@/utils/nanoBananaCanvasEdit";
import { getAspectClassForRatio } from "@/utils/nanoBananaEditor";
import AppInputBar, {
  type AppInputBarHandle,
} from "@/sections/input/AppInputBar";
import { useLlmManager } from "@/lib/hooks";
import { useToolConfiguration } from "@/lib/tools/hooks";

interface ImagenStudioPageProps {
  mockMode: boolean;
  onToggleMockMode: () => void;
  onBackToChat: () => void;
  onEditGeneratedImage: (src: string, prompt: string) => void;
  onSendToChat: (prompt: string, imageSrc: string) => void;
}

interface AttachedPhoto {
  name: string;
  src: string;
}

const SAMPLE_UPLOAD_PHOTOS: AttachedPhoto[] = [
  { name: "friends_portrait.jpg", src: "/home-cards/friends.png" },
  { name: "puppy_light.jpg", src: "/home-cards/dog.png" },
  { name: "courtyard.jpg", src: "/home-cards/interior.png" },
];

export function ImagenStudioPage({
  mockMode,
  onToggleMockMode,
  onBackToChat,
  onEditGeneratedImage,
  onSendToChat,
}: ImagenStudioPageProps) {
  const reducedMotion = Boolean(useReducedMotion());

  const [activeCategory, setActiveCategory] =
    useState<ImagenCategoryId>("selection");
  const [isCategoryLoading, setIsCategoryLoading] = useState(false);
  const [selectedCard, setSelectedCard] = useState<ImagenCardItem | null>(null);
  const [hoveredCard, setHoveredCard] = useState<ImagenCardItem | null>(null);

  const [freeformPrompt, setFreeformPrompt] = useState("");
  const [composerText, setComposerText] = useState("");
  const composerRef = useRef<AppInputBarHandle>(null);
  const llmManager = useLlmManager();
  const toolConfiguration = useToolConfiguration();
  const [subjectChoice, setSubjectChoice] = useState("une affiche");
  const [styleTag, setStyleTag] = useState("@aura");
  const [customDetails, setCustomDetails] = useState("");
  const [isEditingDetails, setIsEditingDetails] = useState(false);

  const [openPopover, setOpenPopover] = useState<
    null | "subject" | "tag" | "format" | "quality" | "plus" | "samples"
  >(null);
  const [aspectFormat, setAspectFormat] = useState<ImagenAspectFormat>("1:1");
  const [qualityMode, setQualityMode] = useState<ImagenQualityMode>("Auto");

  const [attachedPhoto, setAttachedPhoto] = useState<AttachedPhoto | null>(null);
  const [hasAcceptedConsent, setHasAcceptedConsent] = useState(false);
  const [showConsentModal, setShowConsentModal] = useState(false);

  const [isGenerating, setIsGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [generatedResult, setGeneratedResult] = useState<{
    src: string;
    prompt: string;
    format: ImagenAspectFormat;
    tagLabel: string;
  } | null>(null);

  const carouselRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const dragSuppressClickRef = useRef(false);
  const dragCleanupRef = useRef<(() => void) | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const detailsInputRef = useRef<HTMLInputElement | null>(null);

  const visibleCards = useMemo(
    () => getImagenCardsForCategory(activeCategory),
    [activeCategory],
  );
  const allStyleTags = useMemo(() => getAllStyleTagOptions(), []);

  useEffect(() => () => dragCleanupRef.current?.(), []);

  useEffect(() => {
    if (isEditingDetails) detailsInputRef.current?.focus();
  }, [isEditingDetails]);

  const activeAmbient =
    hoveredCard?.ambient ?? selectedCard?.ambient ?? DEFAULT_IMAGEN_AMBIENT;

  const backdropStyle = useMemo(
    () => ({
      background:
        selectedCard || hoveredCard
          ? `radial-gradient(ellipse 70% 55% at 54% 40%, color-mix(in srgb, ${activeAmbient.glow} 24%, transparent) 0%, #ffffff 74%)`
          : "#ffffff",
    }),
    [activeAmbient, hoveredCard, selectedCard],
  );

  function handleSelectCategory(category: ImagenCategoryId) {
    if (category === activeCategory) return;
    setOpenPopover(null);
    setActiveCategory(category);
    setIsCategoryLoading(true);
    carouselRef.current?.scrollTo({ left: 0, behavior: "smooth" });
    window.setTimeout(() => setIsCategoryLoading(false), 340);
  }

  function handleSelectCard(card: ImagenCardItem) {
    setSelectedCard(card);
    setSubjectChoice(card.template.defaultSubject ?? "une affiche");
    setStyleTag(card.template.defaultStyleTag);
    setCustomDetails("");
    setIsEditingDetails(false);
    setOpenPopover(null);
    setGenerationError(null);
    cardRefs.current[card.id]?.scrollIntoView?.({
      behavior: "smooth",
      inline: "center",
      block: "nearest",
    });
  }

  function handleResetToFreeform() {
    setSelectedCard(null);
    setCustomDetails("");
    setIsEditingDetails(false);
    setOpenPopover(null);
    setGenerationError(null);
  }

  function handleRequestPhotoUpload() {
    setOpenPopover(null);
    if (!hasAcceptedConsent) setShowConsentModal(true);
    else fileInputRef.current?.click();
  }

  function handleAcceptConsent() {
    setHasAcceptedConsent(true);
    setShowConsentModal(false);
    window.setTimeout(() => fileInputRef.current?.click(), 40);
  }

  function readFileAsPhoto(file: File) {
    if (!file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setAttachedPhoto({ name: file.name, src: reader.result });
      }
    };
    reader.readAsDataURL(file);
  }

  function handleCarouselMouseDown(e: React.MouseEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    const el = carouselRef.current;
    if (!el) return;
    dragCleanupRef.current?.();
    const startX = e.clientX;
    const startScrollLeft = el.scrollLeft;
    let moved = false;
    const onMove = (ev: MouseEvent) => {
      const dx = ev.clientX - startX;
      if (Math.abs(dx) > 6) {
        moved = true;
        dragSuppressClickRef.current = true;
        el.scrollLeft = startScrollLeft - dx;
      }
    };
    const cleanup = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      dragCleanupRef.current = null;
    };
    const onUp = () => {
      cleanup();
      if (moved) window.setTimeout(() => (dragSuppressClickRef.current = false), 60);
    };
    dragCleanupRef.current = cleanup;
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }

  function handleCarouselWheel(e: React.WheelEvent<HTMLDivElement>) {
    const el = carouselRef.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) el.scrollLeft += e.deltaY;
  }

  const effectivePrompt = selectedCard
    ? buildImagenPromptFromTemplate({
        card: selectedCard,
        subjectChoice,
        styleTag,
        customDetails,
        hasAttachedPhoto: Boolean(attachedPhoto),
        photoName: attachedPhoto?.name,
      })
    : freeformPrompt.trim();

  const canSubmit = selectedCard
    ? true
    : freeformPrompt.trim().length > 0 || Boolean(attachedPhoto);

  async function handleGenerate(instruction?: string) {
    if (isGenerating) return;
    const typed = (instruction ?? composerText).trim();
    const promptToRun = selectedCard
      ? buildImagenPromptFromTemplate({
          card: selectedCard,
          subjectChoice,
          styleTag,
          customDetails: typed || customDetails,
          hasAttachedPhoto: Boolean(attachedPhoto),
          photoName: attachedPhoto?.name,
        })
      : typed ||
        freeformPrompt.trim() ||
        (attachedPhoto
          ? `Sublimer la photo ${attachedPhoto.name} en studio Imagen`
          : "Création visuelle Nano Banana 3");

    composerRef.current?.reset();
    setComposerText("");
    setOpenPopover(null);
    setIsEditingDetails(false);
    setGenerationError(null);
    setIsGenerating(true);

    try {
      let outputSrc: string;

      if (mockMode) {
        await new Promise((r) => window.setTimeout(r, 850));
        const baseSrc =
          attachedPhoto?.src ?? selectedCard?.imageSrc ?? "/home-cards/abstract.png";
        if (selectedCard) {
          const styled = await applyMockStyleEdit(baseSrc, selectedCard.mockStylePresetId);
          outputSrc = customDetails.trim()
            ? await applyMockDescribeEdit(styled, customDetails.trim())
            : styled;
        } else {
          outputSrc = await applyMockDescribeEdit(baseSrc, promptToRun);
        }
      } else {
        const res = await fetch("/api/image/edit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            prompt: `${promptToRun} [Format ${aspectFormat}, Mode ${qualityMode}]`,
            sourceUrl: attachedPhoto?.src?.startsWith("http")
              ? attachedPhoto.src
              : undefined,
          }),
          signal: AbortSignal.timeout(240_000),
        });
        const data = (await res.json().catch(() => ({}))) as {
          url?: string;
          detail?: string;
        };
        if (!res.ok) throw new Error(data.detail || "Impossible de générer l'image.");
        if (!data.url) throw new Error("Aucune image retournée par le modèle.");
        outputSrc = data.url;
      }

      setGeneratedResult({
        src: outputSrc,
        prompt: promptToRun,
        format: aspectFormat,
        tagLabel: selectedCard ? styleTag : qualityMode,
      });
    } catch (err: unknown) {
      setGenerationError(
        err instanceof Error ? err.message : "Erreur pendant la création de l'image.",
      );
    } finally {
      setIsGenerating(false);
    }
  }

  return (
    <div
      data-testid="imagen-studio-page"
      style={backdropStyle}
      className="relative flex h-screen w-full flex-col overflow-hidden bg-white text-slate-900 select-none transition-[background] duration-500"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        aria-label="Importer une photo depuis votre appareil"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) readFileAsPhoto(file);
          e.target.value = "";
        }}
      />

      <header className="relative z-30 flex min-h-14 shrink-0 flex-wrap items-center justify-between gap-y-1.5 border-b border-slate-100 bg-white/90 px-4 pt-2 pb-1 backdrop-blur-md sm:h-16 sm:flex-nowrap sm:px-6 sm:py-0">
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onBackToChat}
            aria-label="Retour au chat"
            className="flex h-9 w-9 items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <span className="whitespace-nowrap text-sm font-medium text-slate-800">Imagen</span>
        </div>

        <nav
          aria-label="Catégories de création Imagen"
          className="nb-no-scrollbar order-3 flex w-full items-center gap-5 overflow-x-auto pb-1 pt-0.5 sm:order-none sm:mx-2 sm:w-auto sm:max-w-full sm:gap-7 sm:px-2 sm:py-1"
        >
          {IMAGEN_CATEGORIES.map((cat) => {
            const active = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                data-testid={`imagen-tab-${cat.id}`}
                aria-pressed={active}
                onClick={() => handleSelectCategory(cat.id)}
                className={`shrink-0 whitespace-nowrap text-[13px] transition-colors sm:text-[14px] ${
                  active
                    ? "font-semibold text-slate-950"
                    : "font-medium text-slate-500 hover:text-slate-800"
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onToggleMockMode}
            aria-pressed={mockMode}
            data-testid="imagen-mock-toggle"
            className={`flex h-8 items-center whitespace-nowrap rounded-full px-3 text-xs font-medium transition-colors ${
              mockMode
                ? "border border-slate-200 bg-slate-100 text-slate-800"
                : "border border-blue-200 bg-blue-50 text-blue-700"
            }`}
          >
            {mockMode ? "Mock" : "Live"}
          </button>
        </div>
      </header>

      <main className="relative flex min-h-0 flex-1 flex-col items-center justify-center">
        {generatedResult || isGenerating ? (
          <div
            data-testid="imagen-result-stage"
            className="flex w-full max-w-[680px] flex-col items-center justify-center px-4 pb-6"
          >
            <div
              className={`relative w-full max-w-[400px] overflow-hidden rounded-[22px] border border-slate-200 bg-slate-50 shadow-[0_24px_60px_rgba(15,23,42,0.12)] ${getAspectClassForRatio(aspectFormat)}`}
            >
              {isGenerating ? (
                <div className="relative flex h-full w-full flex-col items-center justify-center gap-3 bg-slate-50 p-6">
                  <div className="nb-gen-mist-a pointer-events-none absolute -left-10 -top-10 h-56 w-56 rounded-full bg-blue-200/45 blur-3xl" />
                  <div className="nb-gen-mist-b pointer-events-none absolute -bottom-10 -right-10 h-56 w-56 rounded-full bg-indigo-200/45 blur-3xl" />
                  <Sparkles className="h-7 w-7 animate-spin text-blue-600" />
                  <span className="text-sm font-medium text-slate-800">
                    Création avec Imagen en cours…
                  </span>
                  <span className="max-w-xs truncate text-xs text-slate-500">{effectivePrompt}</span>
                </div>
              ) : (
                generatedResult && (
                  <img
                    src={generatedResult.src}
                    alt={generatedResult.prompt}
                    className="h-full w-full object-cover"
                  />
                )
              )}
            </div>

            {generatedResult && !isGenerating && (
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  data-testid="imagen-result-edit-btn"
                  onClick={() => onEditGeneratedImage(generatedResult.src, generatedResult.prompt)}
                  className="inline-flex h-9 items-center gap-2 rounded-full bg-slate-900 px-4 text-xs font-semibold text-white shadow-sm transition-transform hover:scale-[1.02]"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>Modifier</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const a = document.createElement("a");
                    a.href = generatedResult.src;
                    a.download = `imagen-${Date.now()}.png`;
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                  }}
                  className="inline-flex h-9 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-xs font-medium text-slate-800 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Télécharger</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSendToChat(generatedResult.prompt, generatedResult.src)}
                  className="inline-flex h-9 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-xs font-medium text-slate-800 hover:bg-slate-50"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>Continuer dans le chat</span>
                </button>
                <button
                  type="button"
                  onClick={() => setGeneratedResult(null)}
                  aria-label="Revenir aux styles"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        ) : (
          <div
            ref={carouselRef}
            onMouseDown={handleCarouselMouseDown}
            onClickCapture={(e) => {
              if (dragSuppressClickRef.current) {
                e.preventDefault();
                e.stopPropagation();
                dragSuppressClickRef.current = false;
              }
            }}
            onWheel={handleCarouselWheel}
            className="nb-no-scrollbar flex w-full cursor-grab items-center gap-4 overflow-x-auto px-6 py-6 touch-pan-x overscroll-x-contain active:cursor-grabbing sm:gap-5 sm:px-[10vw]"
          >
            <button
              type="button"
              data-testid="imagen-start-card"
              onClick={handleResetToFreeform}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                if (file) {
                  if (!hasAcceptedConsent) setShowConsentModal(true);
                  else readFileAsPhoto(file);
                }
              }}
              className={`group relative flex h-[268px] w-[202px] shrink-0 flex-col items-center justify-center rounded-[22px] border px-5 text-center transition-all duration-300 sm:h-[304px] sm:w-[234px] ${
                selectedCard === null
                  ? "border-slate-300 bg-slate-50 shadow-[0_14px_34px_rgba(15,23,42,0.08)]"
                  : "border-slate-200 bg-slate-50/70 hover:border-slate-300 hover:bg-slate-100/80"
              }`}
            >
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-slate-700 shadow-xs ring-1 ring-slate-200/70 transition-transform group-hover:scale-105">
                <ImagePlus className="h-5 w-5" />
              </div>
              <h2 className="text-[16px] font-medium leading-snug text-slate-900 sm:text-[17px]">
                Commencez avec une idée ou une photo
              </h2>
              <p className="mt-2 text-[12px] leading-relaxed text-slate-500">
                Décrivez ce que vous souhaitez voir ou déposez une photo
              </p>
            </button>

            {isCategoryLoading
              ? [0, 1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className="relative h-[268px] w-[202px] shrink-0 overflow-hidden rounded-[22px] border border-slate-200 bg-slate-100 sm:h-[304px] sm:w-[234px]"
                  >
                    <div className="nb-edit-skeleton-sweep absolute inset-0 bg-gradient-to-r from-transparent via-white/70 to-transparent" />
                  </div>
                ))
              : visibleCards.map((card) => {
                  const isFocused = selectedCard?.id === card.id;
                  return (
                    <button
                      key={card.id}
                      ref={(el) => {
                        cardRefs.current[card.id] = el;
                      }}
                      type="button"
                      data-testid={`imagen-card-${card.id}`}
                      aria-pressed={isFocused}
                      onClick={() => handleSelectCard(card)}
                      onMouseEnter={() => setHoveredCard(card)}
                      onMouseLeave={() => setHoveredCard(null)}
                      className={`group relative h-[268px] w-[202px] shrink-0 overflow-hidden rounded-[22px] border text-left transition-all duration-300 sm:h-[304px] sm:w-[234px] ${
                        isFocused
                          ? "scale-[1.05] border-slate-900/25 shadow-[0_22px_52px_rgba(15,23,42,0.22)]"
                          : "border-slate-200/90 opacity-95 shadow-[0_10px_28px_rgba(15,23,42,0.09)] hover:scale-[1.02] hover:border-slate-300 hover:opacity-100"
                      }`}
                    >
                      <img
                        src={card.imageSrc}
                        alt={card.title}
                        draggable={false}
                        className={`h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 ${card.imageFilterClass ?? ""}`}
                      />
                      {card.creator && (
                        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center gap-2 bg-gradient-to-b from-black/55 to-transparent p-3.5">
                          <span
                            className={`flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-semibold text-white ${card.creator.accentBg}`}
                          >
                            {card.creator.initials}
                          </span>
                          <span className="truncate text-[12px] font-medium text-white/95">
                            {card.creator.name}
                          </span>
                        </div>
                      )}
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent px-4 pb-3.5 pt-12">
                        <div className="truncate text-[14px] font-medium text-white">{card.title}</div>
                      </div>
                    </button>
                  );
                })}
          </div>
        )}
      </main>

      {generationError && (
        <div className="mx-auto mb-2 rounded-full border border-amber-300 bg-amber-50 px-4 py-1.5 text-xs text-amber-900">
          {generationError}
        </div>
      )}

      {/* Main-view chat composer (replaces the dedicated Imagen composer) */}
      <footer className="relative z-30 mx-auto w-full max-w-[600px] shrink-0 px-4 pb-5 pt-1">
        <AppInputBar
          ref={composerRef}
          toolConfiguration={toolConfiguration}
          memberPlugins={[]}
          llmManager={llmManager}
          chatState="input"
          activeAgent={undefined}
          deepResearchEnabled={false}
          toggleDeepResearch={() => {}}
          isMultiModelActive={false}
          disabled={isGenerating}
          stopGenerating={() => {}}
          handleFileUpload={() => {}}
          onSubmit={(message) => {
            setComposerText(message);
            void handleGenerate(message);
          }}
        />
      </footer>

      <AnimatePresence>
        {showConsentModal && (
          <motion.div
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 px-4 backdrop-blur-xs"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="imagen-consent-title"
              data-testid="imagen-consent-modal"
              initial={reducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="w-full max-w-[420px] rounded-[24px] border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl"
            >
              <h2 id="imagen-consent-title" className="text-[18px] font-medium leading-snug text-slate-900">
                Création de contenus à partir d'images et de fichiers
              </h2>
              <p className="mt-3 text-[13px] leading-relaxed text-slate-600">
                Assurez-vous de disposer des droits nécessaires sur tous les fichiers et
                images que vous importez. Lorsque vous utilisez Imagen, vous devez
                respecter le Règlement sur les utilisations interdites.
              </p>
              <div className="mt-6 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowConsentModal(false)}
                  className="rounded-full px-4 py-2 text-xs font-medium text-blue-600 transition-colors hover:bg-blue-50"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  data-testid="imagen-consent-accept"
                  onClick={handleAcceptConsent}
                  className="rounded-full bg-blue-600 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
                >
                  Accepter
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
