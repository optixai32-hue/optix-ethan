"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowLeft,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileText,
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
  extractPromptPlaceholders,
  fetchImageKitPromptsManifest,
  getAllStyleTagOptions,
  getCardDescription,
  getImagenCardsForCategory,
  mergeImageKitCards,
  resolveImagenCardPrompt,
} from "@/utils/imagenStudio";
import {
  applyMockDescribeEdit,
  applyMockStyleEdit,
} from "@/utils/nanoBananaCanvasEdit";
import { getAspectClassForRatio } from "@/utils/nanoBananaEditor";

interface ImagenStudioPageProps {
  mockMode: boolean;
  onToggleMockMode?: () => void;
  onBackToChat: () => void;
  onOpenMobileMenu?: () => void;
  onEditGeneratedImage: (src: string, prompt: string) => void;
  onSendToChat: (prompt: string, imageSrc: string) => void;
}

interface AttachedPhoto {
  name: string;
  src: string;
}

const SAMPLE_UPLOAD_PHOTOS: AttachedPhoto[] = [
  {
    name: "portrait_studio.jpg",
    src: "https://ik.imagekit.io/gd5lonemu/studio/card_friends_portrait_1797142761874.jpg",
  },
  {
    name: "chiot_lumiere.jpg",
    src: "https://ik.imagekit.io/gd5lonemu/studio/card_fluffy_puppy_1797142761366.jpg",
  },
  {
    name: "salon_cour.jpg",
    src: "https://ik.imagekit.io/gd5lonemu/studio/card_sunlit_courtyard_1797142760606.jpg",
  },
];

export function ImagenStudioPage({
  mockMode,
  onBackToChat,
  onEditGeneratedImage,
  onSendToChat,
}: ImagenStudioPageProps) {
  const reducedMotion = Boolean(useReducedMotion());

  const [cards, setCards] = useState<ImagenCardItem[]>(IMAGEN_CARDS);
  const [activeCategory, setActiveCategory] =
    useState<ImagenCategoryId>("selection");
  const [isCategoryLoading, setIsCategoryLoading] = useState(false);
  const [revealEpoch, setRevealEpoch] = useState(0);

  const [selectedCard, setSelectedCard] = useState<ImagenCardItem | null>(null);
  const [hoveredCard, setHoveredCard] = useState<ImagenCardItem | null>(null);

  const [freeformPrompt, setFreeformPrompt] = useState("");
  const [subjectChoice, setSubjectChoice] = useState("une affiche");
  const [styleTag, setStyleTag] = useState(
    IMAGEN_CARDS[0]?.template.defaultStyleTag ?? "@storyboard3x3",
  );
  const [customDetails, setCustomDetails] = useState("");
  const [isEditingDetails, setIsEditingDetails] = useState(false);
  const [showFullPromptDrawer, setShowFullPromptDrawer] = useState(false);
  const [editedCardPrompt, setEditedCardPrompt] = useState("");
  const [copiedPrompt, setCopiedPrompt] = useState(false);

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
  const startCardRef = useRef<HTMLButtonElement | null>(null);
  const firstSkeletonRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const dragSuppressClickRef = useRef(false);
  const dragCleanupRef = useRef<(() => void) | null>(null);
  const programmaticScrollUntilRef = useRef(0);
  const scrollSettleTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const detailsInputRef = useRef<HTMLInputElement | null>(null);
  const composerRef = useRef<HTMLDivElement | null>(null);
  const categoryTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchImageKitPromptsManifest()
      .then((entries) => {
        if (cancelled || entries.length === 0) return;
        setCards((prev) => mergeImageKitCards(prev, entries));
      })
      .catch(() => {
        // Repli sur IMAGEN_CARDS en cas de coupure réseau
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const visibleCards = useMemo(
    () => getImagenCardsForCategory(activeCategory, cards),
    [activeCategory, cards],
  );

  const allStyleTags = useMemo(() => getAllStyleTagOptions(cards), [cards]);

  useEffect(() => {
    return () => {
      dragCleanupRef.current?.();
      if (categoryTimerRef.current !== null) {
        window.clearTimeout(categoryTimerRef.current);
      }
      if (scrollSettleTimerRef.current !== null) {
        window.clearTimeout(scrollSettleTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (
        composerRef.current &&
        !composerRef.current.contains(e.target as Node)
      ) {
        setOpenPopover(null);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  useEffect(() => {
    if (isEditingDetails) {
      detailsInputRef.current?.focus();
    }
  }, [isEditingDetails]);

  const scrollElementToCenter = (
    el: HTMLElement | null,
    behavior: ScrollBehavior = "smooth",
  ) => {
    const track = carouselRef.current;
    if (!track || !el) return;
    programmaticScrollUntilRef.current =
      Date.now() + (behavior === "smooth" ? 650 : 120);
    const targetLeft = el.offsetLeft + el.offsetWidth / 2 - track.clientWidth / 2;
    track.scrollTo({
      left: Math.max(0, targetLeft),
      behavior,
    });
  };

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      if (!selectedCard && startCardRef.current) {
        scrollElementToCenter(startCardRef.current, "auto");
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const activeAmbient =
    hoveredCard?.ambient ?? selectedCard?.ambient ?? DEFAULT_IMAGEN_AMBIENT;

  const effectiveTemplate = useMemo(() => {
    if (!selectedCard) return null;
    const isPhotoMode =
      activeCategory === "style" ||
      selectedCard.template.subjectMode === "photo" ||
      Boolean(attachedPhoto);
    return {
      ...selectedCard.template,
      subjectMode: isPhotoMode ? ("photo" as const) : ("dropdown" as const),
      verb: isPhotoMode ? ("Retouche" as const) : ("Crée" as const),
      connector: isPhotoMode ? ("avec" as const) : ("dans" as const),
    };
  }, [selectedCard, activeCategory, attachedPhoto]);

  const applyCardSelection = (
    card: ImagenCardItem,
    options?: { centerScroll?: boolean; scrollBehavior?: ScrollBehavior },
  ) => {
    setSelectedCard(card);
    setEditedCardPrompt(card.pixloopPrompt);
    setStyleTag(card.template.defaultStyleTag);
    setSubjectChoice(card.template.defaultSubject ?? "une affiche");
    setCustomDetails("");
    setIsEditingDetails(false);
    setOpenPopover(null);
    setGenerationError(null);
    setCopiedPrompt(false);

    if (options?.centerScroll !== false) {
      window.requestAnimationFrame(() => {
        scrollElementToCenter(
          cardRefs.current[card.id] ?? null,
          options?.scrollBehavior ?? "smooth",
        );
      });
    }
  };

  const handleCarouselScroll = () => {
    if (isCategoryLoading || Date.now() < programmaticScrollUntilRef.current) {
      return;
    }
    if (scrollSettleTimerRef.current !== null) {
      window.clearTimeout(scrollSettleTimerRef.current);
    }
    scrollSettleTimerRef.current = window.setTimeout(() => {
      if (isCategoryLoading || Date.now() < programmaticScrollUntilRef.current) {
        return;
      }
      const track = carouselRef.current;
      if (!track) return;
      const centerX = track.scrollLeft + track.clientWidth / 2;

      let bestId: string | null = null;
      let bestDist = Infinity;

      if (startCardRef.current) {
        const sc = startCardRef.current;
        const scCenter = sc.offsetLeft + sc.offsetWidth / 2;
        bestDist = Math.abs(scCenter - centerX);
        bestId = "__start__";
      }

      for (const card of visibleCards) {
        const el = cardRefs.current[card.id];
        if (!el) continue;
        const dist = Math.abs(el.offsetLeft + el.offsetWidth / 2 - centerX);
        if (dist < bestDist) {
          bestDist = dist;
          bestId = card.id;
        }
      }

      if (bestId === "__start__") {
        if (selectedCard !== null) {
          setSelectedCard(null);
          setEditedCardPrompt("");
          setCustomDetails("");
          setIsEditingDetails(false);
          setShowFullPromptDrawer(false);
        }
      } else if (bestId && selectedCard?.id !== bestId) {
        const target = visibleCards.find((c) => c.id === bestId);
        if (target) {
          applyCardSelection(target, { centerScroll: false });
        }
      }
    }, 120);
  };

  const handleSelectCategory = (category: ImagenCategoryId) => {
    if (category === activeCategory) return;
    setOpenPopover(null);
    setActiveCategory(category);
    setIsCategoryLoading(true);
    setRevealEpoch((e) => e + 1);
    setHoveredCard(null);
    setGeneratedResult(null);

    tabRefs.current[category]?.scrollIntoView?.({
      inline: "center",
      block: "nearest",
      behavior: "smooth",
    });

    const nextCards = getImagenCardsForCategory(category, cards);
    if (category === "selection") {
      setSelectedCard(null);
      setEditedCardPrompt("");
      setCustomDetails("");
      setIsEditingDetails(false);
    } else {
      const first = nextCards[0];
      if (first) applyCardSelection(first, { centerScroll: false });
    }

    window.requestAnimationFrame(() => {
      if (category === "selection") {
        scrollElementToCenter(startCardRef.current, "auto");
      } else {
        scrollElementToCenter(firstSkeletonRef.current, "auto");
      }
    });

    if (categoryTimerRef.current !== null) {
      window.clearTimeout(categoryTimerRef.current);
    }
    categoryTimerRef.current = window.setTimeout(() => {
      setIsCategoryLoading(false);
      window.requestAnimationFrame(() => {
        if (category === "selection") {
          scrollElementToCenter(startCardRef.current, "smooth");
        } else {
          const first = nextCards[0];
          if (first)
            scrollElementToCenter(cardRefs.current[first.id] ?? null, "auto");
        }
      });
    }, 320);
  };

  const handleSelectCard = (card: ImagenCardItem) => {
    applyCardSelection(card, { centerScroll: true, scrollBehavior: "smooth" });
  };

  const handleResetToFreeform = () => {
    setSelectedCard(null);
    setEditedCardPrompt("");
    setCustomDetails("");
    setIsEditingDetails(false);
    setShowFullPromptDrawer(false);
    setOpenPopover(null);
    setGenerationError(null);
    setCopiedPrompt(false);
    window.requestAnimationFrame(() => {
      scrollElementToCenter(startCardRef.current, "smooth");
    });
  };

  const handleRequestPhotoUpload = () => {
    setOpenPopover(null);
    if (!hasAcceptedConsent) {
      setShowConsentModal(true);
    } else {
      fileInputRef.current?.click();
    }
  };

  const handleAcceptConsent = () => {
    setHasAcceptedConsent(true);
    setShowConsentModal(false);
    window.setTimeout(() => {
      fileInputRef.current?.click();
    }, 40);
  };

  const readFileAsPhoto = (file: File) => {
    if (!file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setAttachedPhoto({ name: file.name, src: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCarouselMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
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
      if (moved) {
        window.setTimeout(() => {
          dragSuppressClickRef.current = false;
        }, 60);
      }
    };

    dragCleanupRef.current = cleanup;
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const handleCarouselWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = carouselRef.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      el.scrollLeft += e.deltaY;
    }
  };

  const stepSpotlight = (direction: -1 | 1) => {
    if (visibleCards.length === 0) return;
    if (!selectedCard) {
      const first = visibleCards[0];
      if (direction === 1) {
        if (first) handleSelectCard(first);
      } else {
        carouselRef.current?.scrollBy({ left: -320, behavior: "smooth" });
      }
      return;
    }
    const idx = visibleCards.findIndex((c) => c.id === selectedCard.id);
    if (idx === -1) {
      const first = visibleCards[0];
      if (first) handleSelectCard(first);
      return;
    }
    if (direction === -1 && idx === 0) {
      handleResetToFreeform();
      return;
    }
    const nextIdx = Math.max(0, Math.min(visibleCards.length - 1, idx + direction));
    const next = visibleCards[nextIdx];
    if (nextIdx !== idx && next) {
      handleSelectCard(next);
    }
  };

  const detectedPlaceholders = useMemo(
    () =>
      selectedCard
        ? extractPromptPlaceholders(editedCardPrompt || selectedCard.pixloopPrompt)
        : [],
    [editedCardPrompt, selectedCard],
  );

  const effectivePrompt = selectedCard
    ? resolveImagenCardPrompt({
        card: selectedCard,
        editedPrompt: editedCardPrompt,
        subjectChoice,
        customDetails,
        hasAttachedPhoto: Boolean(attachedPhoto),
        photoName: attachedPhoto?.name,
      })
    : freeformPrompt.trim();

  const canSubmit = selectedCard
    ? effectivePrompt.trim().length > 0
    : freeformPrompt.trim().length > 0 || Boolean(attachedPhoto);

  const handleGenerate = async () => {
    if (isGenerating || !canSubmit) return;
    const promptToRun =
      effectivePrompt ||
      (attachedPhoto
        ? `Sublimer la photo ${attachedPhoto.name} en studio Imagen`
        : "Création visuelle Nano Banana 3");

    setOpenPopover(null);
    setIsEditingDetails(false);
    setGenerationError(null);
    setIsGenerating(true);

    try {
      let outputSrc: string;

      if (mockMode) {
        await new Promise((r) => window.setTimeout(r, 850));
        const baseSrc =
          attachedPhoto?.src ??
          selectedCard?.imageSrc ??
          cards[0]?.imageSrc ??
          IMAGEN_CARDS[0]?.imageSrc ??
          "";

        if (selectedCard) {
          const styled = await applyMockStyleEdit(
            baseSrc,
            selectedCard.mockStylePresetId,
          );
          outputSrc =
            customDetails.trim() ||
            (editedCardPrompt.trim() &&
              editedCardPrompt.trim() !== selectedCard.pixloopPrompt.trim())
              ? await applyMockDescribeEdit(styled, promptToRun)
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
        if (!res.ok) {
          throw new Error(
            data.detail || "Impossible de générer l'image pour le moment.",
          );
        }
        if (!data.url) {
          throw new Error("Aucune image retournée par le modèle.");
        }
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
        err instanceof Error
          ? err.message
          : "Erreur pendant la création de l'image.",
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const detailsPlaceholderHint =
    detectedPlaceholders.length > 0
      ? `ajouter : ${(detectedPlaceholders[0] ?? "").replace(/[\[\]]/g, "").toLowerCase()}`
      : "ajouter vos informations";

  return (
    <div
      data-testid="imagen-studio-page"
      style={{ backgroundColor: activeAmbient.secondary }}
      className="relative flex h-full w-full flex-col overflow-hidden text-white select-none transition-colors duration-700 ease-out"
    >
      <div
        aria-hidden="true"
        style={{
          background: `radial-gradient(ellipse 74% 68% at 50% 44%, ${activeAmbient.primary} 0%, ${activeAmbient.secondary} 62%, #070b14 100%)`,
        }}
        className="pointer-events-none absolute inset-0 transition-all duration-700 ease-out"
      />
      <div
        aria-hidden="true"
        style={{
          background: `radial-gradient(circle at 50% 44%, ${activeAmbient.glow} 0%, transparent 64%)`,
        }}
        className="pointer-events-none absolute inset-0 opacity-95 transition-all duration-700 ease-out"
      />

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

      <header className="relative z-30 flex shrink-0 flex-col px-3 pt-3 pb-1 sm:h-16 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-0">
        <div className="hidden sm:flex sm:w-auto items-center">
          <button
            type="button"
            onClick={onBackToChat}
            aria-label="Retour au chat"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.06] text-white/80 transition-colors hover:bg-white/[0.15] hover:text-white focus-visible:outline-2 focus-visible:outline-blue-400"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
        </div>

        <nav
          aria-label="Catégories de création Imagen"
          className="nb-no-scrollbar flex w-full items-center justify-start gap-6 overflow-x-auto px-1 pb-1 pt-1 sm:mx-2 sm:w-auto sm:max-w-full sm:justify-center sm:gap-8 sm:px-2 sm:py-1"
        >
          {IMAGEN_CATEGORIES.map((cat) => {
            const active = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                ref={(el) => {
                  tabRefs.current[cat.id] = el;
                }}
                type="button"
                data-testid={`imagen-tab-${cat.id}`}
                aria-pressed={active}
                onClick={() => handleSelectCategory(cat.id)}
                className={`relative shrink-0 whitespace-nowrap py-1 text-[14px] tracking-[-0.01em] transition-colors duration-200 ${
                  active
                    ? "font-medium text-white"
                    : "font-normal text-white/60 hover:text-white/90"
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </nav>

        <div className="hidden sm:block sm:w-9 shrink-0" aria-hidden="true" />
      </header>

      <main className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-center">
        {generatedResult || isGenerating ? (
          <div
            data-testid="imagen-result-stage"
            className="flex w-full max-w-[680px] flex-col items-center justify-center px-4 pb-4"
          >
            <motion.div
              initial={reducedMotion ? false : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className={`relative w-full max-w-[390px] overflow-hidden rounded-[24px] border border-white/20 bg-white/[0.06] shadow-[0_28px_72px_rgba(0,0,0,0.55)] backdrop-blur-xl ${getAspectClassForRatio(
                aspectFormat,
              )}`}
            >
              {isGenerating ? (
                <div className="relative flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center">
                  <div className="nb-gen-mist-a pointer-events-none absolute -left-10 -top-10 h-56 w-56 rounded-full bg-sky-400/25 blur-3xl" />
                  <div className="nb-gen-mist-b pointer-events-none absolute -bottom-10 -right-10 h-56 w-56 rounded-full bg-indigo-400/25 blur-3xl" />
                  <Sparkles className="h-7 w-7 animate-spin text-sky-300" />
                  <span className="text-sm font-medium text-white">
                    Création avec Imagen en cours…
                  </span>
                  <span className="line-clamp-3 max-w-xs text-xs text-white/65">
                    {effectivePrompt}
                  </span>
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
            </motion.div>

            {generatedResult && !isGenerating && (
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  data-testid="imagen-result-edit-btn"
                  onClick={() =>
                    onEditGeneratedImage(
                      generatedResult.src,
                      generatedResult.prompt,
                    )
                  }
                  className="inline-flex h-9 items-center gap-2 rounded-full bg-white px-4 text-xs font-semibold text-slate-950 shadow-md transition-transform hover:scale-[1.02]"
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
                  className="inline-flex h-9 items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 text-xs font-medium text-white backdrop-blur-md hover:bg-white/20"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Télécharger</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onSendToChat(generatedResult.prompt, generatedResult.src)
                  }
                  className="inline-flex h-9 items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 text-xs font-medium text-white backdrop-blur-md hover:bg-white/20"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>Continuer dans le chat</span>
                </button>

                <button
                  type="button"
                  onClick={() => setGeneratedResult(null)}
                  aria-label="Revenir aux styles"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white/85 backdrop-blur-md hover:bg-white/20 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="group/carousel relative flex w-full items-center">
            <button
              type="button"
              aria-label="Faire défiler vers la gauche"
              onClick={() => stepSpotlight(-1)}
              className="hidden sm:flex absolute left-4 z-20 h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/35 text-white/85 opacity-0 backdrop-blur-md transition-all duration-200 hover:scale-105 hover:bg-black/60 hover:text-white group-hover/carousel:opacity-100 focus-visible:opacity-100"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>

            <div
              ref={carouselRef}
              data-testid="imagen-carousel-track"
              onMouseDown={handleCarouselMouseDown}
              onScroll={handleCarouselScroll}
              onClickCapture={(e) => {
                if (dragSuppressClickRef.current) {
                  e.preventDefault();
                  e.stopPropagation();
                  dragSuppressClickRef.current = false;
                }
              }}
              onWheel={handleCarouselWheel}
              className="nb-no-scrollbar flex w-full cursor-grab snap-x snap-mandatory sm:snap-none items-center gap-2 overflow-x-auto px-[max(24px,calc(50%-133px))] py-4 touch-pan-x overscroll-x-contain active:cursor-grabbing sm:gap-3.5 sm:px-[max(32px,calc(50%-128px))] sm:py-6"
            >
              <button
                ref={startCardRef}
                type="button"
                data-testid="imagen-start-card"
                onClick={handleResetToFreeform}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const file = e.dataTransfer.files?.[0];
                  if (file) {
                    if (!hasAcceptedConsent) {
                      setShowConsentModal(true);
                    } else {
                      readFileAsPhoto(file);
                    }
                  }
                }}
                className={`group relative flex h-[360px] w-[266px] shrink-0 snap-center flex-col items-center justify-center overflow-hidden rounded-[24px] px-5 text-center transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] sm:h-[346px] sm:w-[254px] ${
                  selectedCard === null
                    ? "scale-100 bg-[linear-gradient(155deg,rgba(61,80,118,0.56)_0%,rgba(37,51,82,0.44)_56%,rgba(74,94,138,0.58)_100%)] shadow-[0_24px_64px_rgba(0,0,0,0.42)] ring-1 ring-white/[0.08] backdrop-blur-xl"
                    : "scale-[0.88] bg-transparent opacity-80 shadow-none ring-0 hover:scale-[0.90] hover:opacity-100 sm:scale-[0.86]"
                }`}
              >
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 overflow-hidden rounded-[24px] transition-opacity duration-500 ${
                    selectedCard === null ? "opacity-100" : "opacity-0"
                  }`}
                >
                  <div className="nb-start-halftone-drift absolute -inset-8" />
                  <div className="nb-start-aurora-ring absolute -left-16 -top-16 h-[320px] w-[320px] rounded-full blur-2xl" />
                  <div className="nb-start-aurora-glow absolute -bottom-16 -right-14 h-[260px] w-[260px] rounded-full blur-2xl" />
                </div>

                <div className="relative z-10 flex flex-col items-center">
                  <div className="mb-3.5 flex h-11 w-11 items-center justify-center rounded-full bg-white/[0.12] text-white/90 ring-1 ring-white/[0.08] transition-transform duration-300 group-hover:scale-110">
                    <ImagePlus className="h-5 w-5" />
                  </div>
                  <h2 className="text-[18px] font-medium leading-[1.3] text-white">
                    Commencez avec une idée ou une photo
                  </h2>
                  <p className="mt-2.5 text-[12.5px] leading-relaxed text-white/70 sm:text-[12px]">
                    Décrivez ce que vous souhaitez voir ou déposez une photo
                  </p>
                </div>
              </button>

              {isCategoryLoading
                ? visibleCards.slice(0, 5).map((card, idx) => {
                    const isFocused = idx === 0 && activeCategory !== "selection";
                    return (
                      <div
                        key={`skeleton-${activeCategory}-${card.id}`}
                        ref={idx === 0 ? firstSkeletonRef : undefined}
                        className={`relative h-[360px] w-[266px] shrink-0 snap-center overflow-hidden rounded-[24px] border transition-all duration-300 sm:h-[346px] sm:w-[254px] ${
                          isFocused
                            ? "z-10 scale-100 border-white/25 bg-white/[0.12] shadow-[0_24px_64px_rgba(0,0,0,0.45)]"
                            : "scale-[0.88] border-white/10 bg-white/[0.07] sm:scale-[0.86]"
                        } backdrop-blur-xl`}
                      >
                        <div className="nb-imagen-glass-shimmer pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-white/15 to-transparent" />
                      </div>
                    );
                  })
                : visibleCards.map((card, idx) => {
                    const isFocused = selectedCard?.id === card.id;
                    return (
                      <button
                        key={`${revealEpoch}-${card.id}`}
                        ref={(el) => {
                          cardRefs.current[card.id] = el;
                        }}
                        type="button"
                        data-testid={`imagen-card-${card.id}`}
                        aria-pressed={isFocused}
                        onClick={() => handleSelectCard(card)}
                        onMouseEnter={() => setHoveredCard(card)}
                        onMouseLeave={() => setHoveredCard(null)}
                        className={`group relative h-[360px] w-[266px] shrink-0 snap-center overflow-hidden rounded-[24px] border text-left transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] sm:h-[346px] sm:w-[254px] ${
                          isFocused
                            ? "z-10 scale-100 border-white/30 opacity-100 shadow-[0_28px_72px_rgba(0,0,0,0.58)]"
                            : "scale-[0.88] border-white/12 opacity-85 shadow-[0_14px_34px_rgba(0,0,0,0.36)] hover:scale-[0.90] hover:border-white/25 hover:opacity-100 sm:scale-[0.86]"
                        }`}
                      >
                        <img
                          src={card.imageSrc}
                          alt={card.title}
                          crossOrigin="anonymous"
                          loading={idx < 6 ? "eager" : "lazy"}
                          decoding="async"
                          draggable={false}
                          style={
                            reducedMotion
                              ? undefined
                              : { animationDelay: `${Math.min(idx, 5) * 75}ms` }
                          }
                          className={`nb-imagen-blur-reveal h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105 ${
                            card.imageFilterClass ?? ""
                          }`}
                        />

                        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/75 to-transparent px-4 pb-3.5 pt-20">
                          <div className="truncate text-[15px] font-medium tracking-[-0.01em] text-white drop-shadow-xs">
                            {card.title}
                          </div>
                          <p className="mt-1 line-clamp-2 text-[11.5px] leading-snug text-white/80">
                            {getCardDescription(card.pixloopPrompt)}
                          </p>
                        </div>
                      </button>
                    );
                  })}
            </div>

            <button
              type="button"
              aria-label="Faire défiler vers la droite"
              onClick={() => stepSpotlight(1)}
              className="hidden sm:flex absolute right-4 z-20 h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/35 text-white/85 opacity-0 backdrop-blur-md transition-all duration-200 hover:scale-105 hover:bg-black/60 hover:text-white group-hover/carousel:opacity-100 focus-visible:opacity-100"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        )}
      </main>

      {generationError && (
        <div className="relative z-30 mx-auto mb-2 rounded-full border border-amber-300/60 bg-amber-950/80 px-4 py-1.5 text-xs text-amber-100 backdrop-blur-md">
          {generationError}
        </div>
      )}

      <footer className="relative z-30 mx-auto w-full max-w-[568px] shrink-0 px-3 pb-3 pt-1 sm:px-4 sm:pb-5">
        <motion.div
          ref={composerRef}
          layout={!reducedMotion}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          data-testid="imagen-composer"
          className="relative rounded-[24px] border border-white/80 bg-[#eef1f6]/95 text-slate-900 shadow-[0_18px_48px_rgba(0,0,0,0.42)] backdrop-blur-md sm:bg-[#f8fafc]"
        >
          {attachedPhoto && (
            <div className="flex items-center gap-2 px-4 pt-3">
              <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-1 pr-2.5 shadow-2xs">
                <img
                  src={attachedPhoto.src}
                  alt={attachedPhoto.name}
                  className="h-7 w-7 rounded-lg object-cover"
                />
                <span className="max-w-[160px] truncate text-xs font-medium text-slate-800">
                  {attachedPhoto.name}
                </span>
                <button
                  type="button"
                  onClick={() => setAttachedPhoto(null)}
                  aria-label="Retirer la photo importée"
                  className="rounded-full p-0.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {selectedCard && effectiveTemplate ? (
            <div
              data-testid="imagen-template-prompt"
              className="px-4 pt-3.5 pb-1.5 text-[14px] leading-relaxed text-slate-900"
            >
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1.5">
                <span className="font-normal text-slate-800">
                  {effectiveTemplate.verb}
                </span>

                {effectiveTemplate.subjectMode === "photo" ? (
                  <button
                    type="button"
                    data-testid="imagen-add-photo-chip"
                    onClick={handleRequestPhotoUpload}
                    className={`inline-flex items-center gap-1.5 rounded-[10px] px-2.5 py-0.5 text-[13.5px] font-medium text-slate-800 transition-colors ${
                      attachedPhoto
                        ? "bg-[#dce2eb] hover:bg-[#cfd7e3]"
                        : "border border-dashed border-slate-400/80 bg-slate-200/35 hover:bg-slate-200/65"
                    }`}
                  >
                    <ImagePlus className="h-3.5 w-3.5 text-slate-700" />
                    <span>
                      {attachedPhoto ? attachedPhoto.name : "ajouter une photo"}
                    </span>
                  </button>
                ) : (
                  <div className="relative inline-block">
                    <button
                      type="button"
                      data-testid="imagen-subject-dropdown"
                      onClick={() =>
                        setOpenPopover((p) =>
                          p === "subject" ? null : "subject",
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-[10px] bg-[#e2e7ef] px-2.5 py-0.5 text-[13.5px] font-medium text-slate-800 transition-colors hover:bg-[#d5dce8]"
                    >
                      <span>{subjectChoice}</span>
                      <ChevronDown className="h-3.5 w-3.5 text-slate-600" />
                    </button>

                    {openPopover === "subject" &&
                      effectiveTemplate.subjectOptions && (
                        <div className="absolute bottom-9 left-0 z-40 w-52 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
                          {effectiveTemplate.subjectOptions.map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => {
                                setSubjectChoice(opt);
                                setOpenPopover(null);
                              }}
                              className={`flex w-full items-center justify-between rounded-xl px-3 py-1.5 text-left text-xs ${
                                subjectChoice === opt
                                  ? "bg-blue-50 font-semibold text-blue-900"
                                  : "text-slate-700 hover:bg-slate-100"
                              }`}
                            >
                              <span>{opt}</span>
                              {subjectChoice === opt && (
                                <Check className="h-3 w-3 text-blue-600" />
                              )}
                            </button>
                          ))}
                        </div>
                      )}
                  </div>
                )}

                <span className="font-normal text-slate-800">
                  {effectiveTemplate.connector}
                </span>

                <div className="relative inline-block">
                  <button
                    type="button"
                    data-testid="imagen-tag-dropdown"
                    onClick={() =>
                      setOpenPopover((p) => (p === "tag" ? null : "tag"))
                    }
                    className="inline-flex items-center gap-1 rounded-[10px] bg-[#e2e7ef] px-2.5 py-0.5 text-[13.5px] font-medium text-slate-800 transition-colors hover:bg-[#d5dce8]"
                  >
                    <span>{styleTag}</span>
                    <ChevronDown className="h-3.5 w-3.5 text-slate-600" />
                  </button>

                  {openPopover === "tag" && (
                    <div className="absolute bottom-9 left-0 z-40 max-h-64 w-64 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
                      {allStyleTags.map((item) => (
                        <button
                          key={item.cardId}
                          type="button"
                          onClick={() => {
                            const target = cards.find(
                              (c) => c.id === item.cardId,
                            );
                            if (target) handleSelectCard(target);
                            setOpenPopover(null);
                          }}
                          className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs ${
                            styleTag === item.tag
                              ? "bg-blue-50 font-semibold text-blue-900"
                              : "text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          <span className="truncate font-medium">
                            {item.label}
                          </span>
                          <span className="ml-2 truncate text-[11px] text-slate-400">
                            {item.tag}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {effectiveTemplate.hasDetailsField && (
                  <>
                    {effectiveTemplate.connector === "dans" && (
                      <span className="font-normal text-slate-800">avec</span>
                    )}
                    {isEditingDetails ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          setIsEditingDetails(false);
                        }}
                        className="inline-flex items-center"
                      >
                        <input
                          ref={detailsInputRef}
                          type="text"
                          data-testid="imagen-details-input"
                          value={customDetails}
                          onChange={(e) => setCustomDetails(e.target.value)}
                          onBlur={() => setIsEditingDetails(false)}
                          placeholder={detailsPlaceholderHint}
                          className="h-7 w-44 rounded-[10px] border border-blue-400 bg-white px-2.5 text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none select-text"
                        />
                      </form>
                    ) : (
                      <button
                        type="button"
                        data-testid="imagen-details-chip"
                        onClick={() => setIsEditingDetails(true)}
                        className={`inline-flex items-center gap-1.5 rounded-[10px] px-2.5 py-0.5 text-[13.5px] font-medium text-slate-800 transition-colors ${
                          customDetails.trim()
                            ? "bg-[#dce2eb] hover:bg-[#cfd7e3]"
                            : "border border-dashed border-slate-400/80 bg-slate-200/35 hover:bg-slate-200/65"
                        }`}
                      >
                        <Pencil className="h-3 w-3 text-slate-700" />
                        <span className="max-w-[200px] truncate">
                          {customDetails.trim() || detailsPlaceholderHint}
                        </span>
                      </button>
                    )}
                  </>
                )}
              </div>

              {showFullPromptDrawer && (
                <div className="mt-2.5 rounded-2xl border border-slate-200/90 bg-white p-3">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-slate-500">
                      Prompt Pixloop · {selectedCard.modelLabel}
                    </span>
                    <button
                      type="button"
                      data-testid="imagen-copy-prompt-btn"
                      onClick={() => {
                        if (navigator.clipboard) {
                          void navigator.clipboard.writeText(effectivePrompt);
                        }
                        setCopiedPrompt(true);
                        window.setTimeout(() => setCopiedPrompt(false), 1400);
                      }}
                      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                    >
                      {copiedPrompt ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-600" />
                          <span className="text-emerald-700">Copié</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>Copier</span>
                        </>
                      )}
                    </button>
                  </div>
                  <label htmlFor="imagen-prompt-editor" className="sr-only">
                    Prompt Pixloop complet
                  </label>
                  <textarea
                    id="imagen-prompt-editor"
                    data-testid="imagen-prompt-editor"
                    rows={5}
                    value={editedCardPrompt}
                    onChange={(e) => setEditedCardPrompt(e.target.value)}
                    className="max-h-56 w-full resize-none overflow-y-auto bg-transparent text-left text-[12.5px] leading-relaxed text-slate-700 focus:outline-none select-text"
                  />
                </div>
              )}
            </div>
          ) : (
            <div className="px-4 pt-3.5 pb-1.5">
              <label htmlFor="imagen-freeform-input" className="sr-only">
                Décrivez votre image
              </label>
              <textarea
                id="imagen-freeform-input"
                data-testid="imagen-freeform-input"
                rows={1}
                value={freeformPrompt}
                onChange={(e) => setFreeformPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void handleGenerate();
                  }
                }}
                placeholder="Décrivez votre image"
                className="w-full resize-none bg-transparent text-left text-[15px] leading-6 text-slate-900 placeholder:text-slate-500 focus:outline-none select-text"
              />
            </div>
          )}

          <div className="flex items-center justify-between gap-2 px-3 pb-2.5 pt-1">
            <div className="relative flex items-center gap-1.5">
              <div className="relative">
                <button
                  type="button"
                  onClick={() =>
                    setOpenPopover((p) => (p === "plus" ? null : "plus"))
                  }
                  aria-label="Options supplémentaires Imagen"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-slate-700 transition-colors hover:bg-slate-200/70"
                >
                  <Plus className="h-[18px] w-[18px]" />
                </button>

                {openPopover === "plus" && (
                  <div className="absolute bottom-10 left-0 z-40 w-56 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
                    <button
                      type="button"
                      onClick={handleRequestPhotoUpload}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs text-slate-800 hover:bg-slate-100"
                    >
                      <ImagePlus className="h-3.5 w-3.5" />
                      <span>Importer une photo</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setOpenPopover("samples")}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs text-slate-800 hover:bg-slate-100"
                    >
                      <Wand2 className="h-3.5 w-3.5" />
                      <span>Choisir une photo d'exemple</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setOpenPopover("format")}
                      className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs text-slate-800 hover:bg-slate-100"
                    >
                      <span>Format ({aspectFormat})</span>
                      <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setOpenPopover("quality")}
                      className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs text-slate-800 hover:bg-slate-100"
                    >
                      <span>Qualité ({qualityMode})</span>
                      <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                    </button>
                    {selectedCard && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setShowFullPromptDrawer((v) => !v);
                            setOpenPopover(null);
                          }}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs text-slate-800 hover:bg-slate-100"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          <span>
                            {showFullPromptDrawer
                              ? "Masquer le prompt Pixloop"
                              : "Voir le prompt Pixloop"}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={handleResetToFreeform}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs text-slate-600 hover:bg-slate-100"
                        >
                          <X className="h-3.5 w-3.5" />
                          <span>Effacer le modèle actif</span>
                        </button>
                      </>
                    )}
                  </div>
                )}

                {openPopover === "samples" && (
                  <div className="absolute bottom-10 left-0 z-40 w-60 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
                    <div className="mb-1.5 px-2 text-[11px] font-medium text-slate-500">
                      Photos d'exemple
                    </div>
                    {SAMPLE_UPLOAD_PHOTOS.map((sample) => (
                      <button
                        key={sample.name}
                        type="button"
                        onClick={() => {
                          setHasAcceptedConsent(true);
                          setAttachedPhoto(sample);
                          setOpenPopover(null);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left text-xs text-slate-800 hover:bg-slate-100"
                      >
                        <img
                          src={sample.src}
                          alt={sample.name}
                          className="h-7 w-7 rounded-md object-cover"
                        />
                        <span className="truncate">{sample.name}</span>
                      </button>
                    ))}
                  </div>
                )}

                {openPopover === "format" && (
                  <div className="absolute bottom-10 left-0 z-40 w-36 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
                    {IMAGEN_FORMATS.map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => {
                          setAspectFormat(fmt);
                          setOpenPopover(null);
                        }}
                        className={`flex w-full items-center justify-between rounded-xl px-3 py-1.5 text-xs ${
                          aspectFormat === fmt
                            ? "bg-blue-50 font-semibold text-blue-900"
                            : "text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        <span>{fmt}</span>
                        {aspectFormat === fmt && (
                          <Check className="h-3 w-3 text-blue-600" />
                        )}
                      </button>
                    ))}
                  </div>
                )}

                {openPopover === "quality" && (
                  <div className="absolute bottom-10 left-0 z-40 w-36 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
                    {IMAGEN_QUALITY_MODES.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => {
                          setQualityMode(q);
                          setOpenPopover(null);
                        }}
                        className={`flex w-full items-center justify-between rounded-xl px-3 py-1.5 text-xs ${
                          qualityMode === q
                            ? "bg-blue-50 font-semibold text-blue-900"
                            : "text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        <span>{q}</span>
                        {qualityMode === q && (
                          <Check className="h-3 w-3 text-blue-600" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="inline-flex h-8 items-center rounded-[10px] bg-[#dde3ec] pl-2.5 pr-1.5 text-[12.5px] font-medium text-slate-800 transition-colors hover:bg-[#d3dbe7]">
                <button
                  type="button"
                  data-testid="imagen-images-button"
                  onClick={handleRequestPhotoUpload}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap pr-1.5 text-slate-800"
                >
                  <Images className="h-3.5 w-3.5 text-slate-700" />
                  <span>Images</span>
                </button>
                <button
                  type="button"
                  data-testid="imagen-exit-images-chip"
                  onClick={onBackToChat}
                  aria-label="Quitter le mode Images"
                  className="flex h-4 w-4 items-center justify-center rounded-full bg-white/85 text-slate-700 transition-colors hover:bg-white hover:text-slate-950"
                >
                  <X className="h-2.5 w-2.5 stroke-[2.5]" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {selectedCard && (
                <button
                  type="button"
                  data-testid="imagen-toggle-full-prompt"
                  onClick={() => setShowFullPromptDrawer((v) => !v)}
                  aria-expanded={showFullPromptDrawer}
                  aria-label="Afficher ou modifier le prompt Pixloop complet"
                  title="Prompt complet"
                  className={`inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-medium transition-colors ${
                    showFullPromptDrawer
                      ? "bg-blue-100 text-blue-700"
                      : "text-slate-700 hover:bg-slate-200/70 hover:text-slate-900"
                  }`}
                >
                  <FileText className="h-[15px] w-[15px]" />
                  <span>Prompt</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  if (selectedCard) {
                    setCustomDetails((prev) =>
                      prev.trim()
                        ? prev
                        : "lumière dorée studio, détails cinématiques",
                    );
                  } else if (!freeformPrompt.trim()) {
                    setFreeformPrompt(
                      "Une serre baignée de lumière dorée au petit matin",
                    );
                  }
                }}
                aria-label="Dicter une idée d'image"
                className="flex h-8 w-8 items-center justify-center rounded-full text-slate-700 transition-colors hover:bg-slate-200/70"
              >
                <Mic className="h-[17px] w-[17px]" />
              </button>

              <AnimatePresence initial={false}>
                {(canSubmit || isGenerating) && (
                  <motion.button
                    key="submit-arrow"
                    type="button"
                    data-testid="imagen-submit-button"
                    initial={reducedMotion ? false : { opacity: 0, scale: 0.75 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={reducedMotion ? undefined : { opacity: 0, scale: 0.75 }}
                    transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                    onClick={() => void handleGenerate()}
                    disabled={!canSubmit || isGenerating}
                    aria-label="Générer l'image"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-[#a8c7fa] text-[#041e49] shadow-xs transition-colors hover:bg-[#8ab4f8]"
                  >
                    <ArrowUp className="h-4 w-4 stroke-[2.2]" />
                  </motion.button>
                )}
              </AnimatePresence>
            </div>
          </div>
        </motion.div>
      </footer>

      <AnimatePresence>
        {showConsentModal && (
          <motion.div
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 px-4 backdrop-blur-xs"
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
              <h2
                id="imagen-consent-title"
                className="text-[18px] font-medium leading-snug text-slate-900"
              >
                Création de contenus à partir d'images et de fichiers
              </h2>
              <p className="mt-3 text-[13px] leading-relaxed text-slate-600">
                Assurez-vous de disposer des droits nécessaires sur tous les
                fichiers et images que vous importez. Ne générez pas de contenus
                trompeurs, préjudiciables ou qui relèvent du harcèlement. Lorsque
                vous utilisez Gemini, vous devez respecter le{" "}
                <span className="underline decoration-slate-300">
                  Règlement sur les utilisations interdites de Google
                </span>
                .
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
