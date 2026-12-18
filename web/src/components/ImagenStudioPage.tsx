"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useTheme } from "next-themes";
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
  buildImageKitCards,
  extractPromptPlaceholders,
  fetchImageKitPromptsManifest,
  getAllStyleTagOptions,
  getCardDescription,
  getImagenCardsForCategory,
  resolveImagenCardPrompt,
} from "@/utils/imagenStudio";
import {
  applyMockDescribeEdit,
  applyMockStyleEdit,
} from "@/utils/nanoBananaCanvasEdit";
import { getAspectClassForRatio } from "@/utils/nanoBananaEditor";
import { ImageGeneration } from "@/components/agents/image-generation";
import AppInputBar, {
  type AppInputBarHandle,
} from "@/sections/input/AppInputBar";
import { useLlmManager } from "@/lib/hooks";
import { useToolConfiguration } from "@/lib/tools/hooks";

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
  const { resolvedTheme } = useTheme();
  const isLight = resolvedTheme === "light";
  const llmManager = useLlmManager();
  const toolConfiguration = useToolConfiguration();
  const inputBarRef = useRef<AppInputBarHandle>(null);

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
    | null
    | "subject"
    | "tag"
    | "format"
    | "quality"
    | "plus"
    | "samples"
    | "media"
    | "ratio"
    | "variation"
  >(null);
  const [aspectFormat, setAspectFormat] = useState<ImagenAspectFormat>("1:1");
  const [qualityMode, setQualityMode] = useState<ImagenQualityMode>("Auto");
  const [mediaKind, setMediaKind] = useState<"image" | "video">("image");
  const [imageRatio, setImageRatio] = useState<ImagenAspectFormat>("1:1");
  const [videoRatio, setVideoRatio] = useState<"16:9" | "1:1" | "9:16">("16:9");
  const [variation, setVariation] = useState(2);
  const [videoResolution, setVideoResolution] = useState<"480p" | "720p">("480p");
  const [attachedPhotos, setAttachedPhotos] = useState<AttachedPhoto[]>([]);

  const [attachedPhoto, setAttachedPhoto] = useState<AttachedPhoto | null>(null);
  const [hasAcceptedConsent, setHasAcceptedConsent] = useState(false);
  const [showConsentModal, setShowConsentModal] = useState(false);

  const [isGenerating, setIsGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [generatedResult, setGeneratedResult] = useState<{
    src: string;
    urls: string[];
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
        setCards(buildImageKitCards(entries));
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

  const handleGenerate = async (instruction?: string) => {
    if (isGenerating) return;
    const typed = (instruction ?? "").trim();
    if (typed) {
      if (selectedCard) setCustomDetails(typed);
      else setFreeformPrompt(typed);
    }
    const promptToRun =
      effectivePrompt ||
      typed ||
      (attachedPhoto
        ? `Sublimer la photo ${attachedPhoto.name} en studio Imagen`
        : "Création visuelle Nano Banana 3");
    if (!promptToRun) return;

    inputBarRef.current?.reset();
    setOpenPopover(null);
    setIsEditingDetails(false);
    setGenerationError(null);
    setIsGenerating(true);

    const finalPrompt =
      mediaKind === "image"
        ? `${promptToRun} — EXACTEMENT ${variation} variation${variation > 1 ? "s" : ""}, pas plus (format ${imageRatio})`
        : promptToRun;

    try {
      let outputSrc: string;
      let outputUrls: string[] = [];

      if (mockMode) {
        await new Promise((r) => window.setTimeout(r, 850));
        const baseSrc =
          attachedPhotos[0]?.src ??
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
              ? await applyMockDescribeEdit(styled, finalPrompt)
              : styled;
        } else {
          outputSrc = await applyMockDescribeEdit(baseSrc, finalPrompt);
        }
      } else if (mediaKind === "video") {
        const res = await fetch("/api/video/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            prompt: finalPrompt,
            aspectRatio: videoRatio,
            resolution: videoResolution,
            variations: variation,
            sourceUrl: attachedPhotos[0]?.src ?? attachedPhoto?.src,
          }),
          signal: AbortSignal.timeout(240_000),
        });
        const data = (await res.json().catch(() => ({}))) as {
          url?: string;
          urls?: string[];
          detail?: string;
        };
        if (!res.ok) throw new Error(data.detail || "Génération vidéo impossible.");
        if (!data.url) throw new Error("Aucune vidéo retournée par le modèle.");
        outputSrc = data.url;
        outputUrls = data.urls ?? [data.url];
      } else {
        const res = await fetch("/api/image/edit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            prompt: finalPrompt,
            sourceUrls: attachedPhotos.map((photo) => photo.src),
            sourceUrl: attachedPhoto?.src,
            count: variation,
          }),
          signal: AbortSignal.timeout(240_000),
        });
        const data = (await res.json().catch(() => ({}))) as {
          url?: string;
          urls?: string[];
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
        outputUrls = data.urls ?? [data.url];
      }

      setGeneratedResult({
        src: outputSrc,
        urls: outputUrls.length > 0 ? outputUrls : [outputSrc],
        prompt: finalPrompt,
        format: mediaKind === "video" ? videoRatio : imageRatio,
        tagLabel:
          mediaKind === "video"
            ? `${videoResolution} · ${variation} variations`
            : `${imageRatio} · ${variation} variations`,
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


  const templateChips = selectedCard && effectiveTemplate ? (
    <div data-testid="imagen-template-prompt" className="px-4 pt-3 pb-1">
      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1.5">
        <span className="text-[13.5px] text-slate-800">{effectiveTemplate.verb}</span>
        {effectiveTemplate.subjectMode === "photo" ? (
          <button
            type="button"
            data-testid="imagen-add-photo-chip"
            onClick={handleRequestPhotoUpload}
            className={`inline-flex items-center gap-1.5 rounded-[10px] px-2.5 py-0.5 text-[13px] font-medium text-slate-800 ${
              attachedPhoto ? "bg-[#dce2eb]" : "border border-dashed border-slate-400/80 bg-slate-200/40"
            }`}
          >
            <ImagePlus className="h-3.5 w-3.5" />
            <span className="max-w-[160px] truncate">
              {attachedPhoto ? attachedPhoto.name : "ajouter une photo"}
            </span>
          </button>
        ) : (
          <div className="relative">
            <button
              type="button"
              data-testid="imagen-subject-dropdown"
              onClick={() => setOpenPopover((p) => (p === "subject" ? null : "subject"))}
              className="inline-flex items-center gap-1 rounded-[10px] bg-[#e2e7ef] px-2.5 py-0.5 text-[13px] font-medium text-slate-800"
            >
              <span>{subjectChoice}</span>
              <ChevronDown className="h-3.5 w-3.5 text-slate-600" />
            </button>
            {openPopover === "subject" && effectiveTemplate.subjectOptions && (
              <div className="absolute bottom-9 left-0 z-40 w-52 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
                {effectiveTemplate.subjectOptions.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => { setSubjectChoice(opt); setOpenPopover(null); }}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-1.5 text-left text-xs ${
                      subjectChoice === opt ? "bg-blue-50 text-blue-900" : "text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <span>{opt}</span>
                    {subjectChoice === opt && <Check className="h-3 w-3 text-blue-600" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        <span className="text-[13.5px] text-slate-800">{effectiveTemplate.connector}</span>
        <div className="relative">
          <button
            type="button"
            data-testid="imagen-tag-dropdown"
            onClick={() => setOpenPopover((p) => (p === "tag" ? null : "tag"))}
            className="inline-flex items-center gap-1 rounded-[10px] bg-[#e2e7ef] px-2.5 py-0.5 text-[13px] font-medium text-slate-800"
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
                    const target = cards.find((c) => c.id === item.cardId);
                    if (target) handleSelectCard(target);
                    setOpenPopover(null);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs ${
                    styleTag === item.tag ? "bg-blue-50 text-blue-900" : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <span className="truncate font-medium">{item.label}</span>
                  <span className="ml-2 truncate text-[11px] text-slate-400">{item.tag}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        {effectiveTemplate.hasDetailsField && (
          <>
            {effectiveTemplate.connector === "dans" && (
              <span className="text-[13.5px] text-slate-800">avec</span>
            )}
            {isEditingDetails ? (
              <input
                ref={detailsInputRef}
                type="text"
                data-testid="imagen-details-input"
                value={customDetails}
                onChange={(e) => setCustomDetails(e.target.value)}
                onBlur={() => setIsEditingDetails(false)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    setIsEditingDetails(false);
                    void handleGenerate(customDetails);
                  }
                }}
                placeholder={detailsPlaceholderHint}
                className="h-7 w-44 rounded-[10px] border border-blue-400 bg-white px-2.5 text-[13px] text-slate-900 focus:outline-none"
              />
            ) : (
              <button
                type="button"
                data-testid="imagen-details-chip"
                onClick={() => setIsEditingDetails(true)}
                className={`inline-flex items-center gap-1.5 rounded-[10px] px-2.5 py-0.5 text-[13px] font-medium text-slate-800 ${
                  customDetails.trim() ? "bg-[#dce2eb]" : "border border-dashed border-slate-400/80 bg-slate-200/40"
                }`}
              >
                <Pencil className="h-3 w-3" />
                <span className="max-w-[200px] truncate">
                  {customDetails.trim() || detailsPlaceholderHint}
                </span>
              </button>
            )}
          </>
        )}
      </div>
      {showFullPromptDrawer && (
        <div className="mt-2 rounded-2xl border border-slate-200/90 bg-white p-3">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[11px] text-slate-500">Prompt Pixloop · {selectedCard.modelLabel}</span>
            <button
              type="button"
              data-testid="imagen-copy-prompt-btn"
              onClick={() => {
                void navigator.clipboard?.writeText(effectivePrompt);
                setCopiedPrompt(true);
                window.setTimeout(() => setCopiedPrompt(false), 1400);
              }}
              className="inline-flex items-center gap-1 text-[11px] text-slate-600"
            >
              {copiedPrompt ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
              {copiedPrompt ? "Copié" : "Copier"}
            </button>
          </div>
          <textarea
            id="imagen-prompt-editor"
            data-testid="imagen-prompt-editor"
            rows={5}
            value={editedCardPrompt}
            onChange={(e) => setEditedCardPrompt(e.target.value)}
            className="max-h-56 w-full resize-none bg-transparent text-[12.5px] text-slate-700 focus:outline-none"
          />
        </div>
      )}
    </div>
  ) : null;

  const ratioOptions: readonly string[] =
    mediaKind === "video"
      ? (["16:9", "1:1", "9:16"] as const)
      : IMAGEN_FORMATS;
  const activeRatio = mediaKind === "video" ? videoRatio : imageRatio;

  const imagenBottomLeftSlot = (
    <div className="flex flex-wrap items-center gap-1.5">
      {/* Media type selector (Images / Vidéo) */}
      <div className="relative inline-flex h-8 items-center rounded-[10px] bg-[#dde3ec] pl-2.5 pr-1.5 text-[12.5px] font-medium text-slate-800">
        <button
          type="button"
          data-testid="imagen-media-button"
          onClick={() => setOpenPopover((p) => (p === "media" ? null : "media"))}
          className="inline-flex items-center gap-1.5"
        >
          <Images className="h-3.5 w-3.5" />
          <span>{mediaKind === "image" ? "Images" : "Vidéo"}</span>
          <ChevronDown className="h-3.5 w-3.5 opacity-70" />
        </button>
        {openPopover === "media" && (
          <div className="absolute bottom-10 left-0 z-40 w-40 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
            <button
              type="button"
              onClick={() => { setMediaKind("image"); setOpenPopover(null); }}
              className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs ${mediaKind === "image" ? "bg-blue-50 text-blue-900" : "text-slate-700 hover:bg-slate-100"}`}
            >
              Images {mediaKind === "image" && <Check className="h-3 w-3 text-blue-600" />}
            </button>
            <button
              type="button"
              onClick={() => { setMediaKind("video"); setOpenPopover(null); }}
              className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs ${mediaKind === "video" ? "bg-blue-50 text-blue-900" : "text-slate-700 hover:bg-slate-100"}`}
            >
              Vidéo {mediaKind === "video" && <Check className="h-3 w-3 text-blue-600" />}
            </button>
          </div>
        )}
      </div>

      {/* Ratio selector */}
      <div className="relative inline-flex h-8 items-center rounded-[10px] bg-[#e2e7ef] px-2.5 text-[12.5px] font-medium text-slate-800">
        <button
          type="button"
          data-testid="imagen-ratio-button"
          onClick={() => setOpenPopover((p) => (p === "ratio" ? null : "ratio"))}
          className="inline-flex items-center gap-1.5"
        >
          <span>Ratio {activeRatio}</span>
          <ChevronDown className="h-3.5 w-3.5 opacity-70" />
        </button>
        {openPopover === "ratio" && (
          <div className="absolute bottom-10 left-0 z-40 w-36 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
            {ratioOptions.map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => {
                  if (mediaKind === "video") setVideoRatio(fmt as "16:9" | "1:1" | "9:16");
                  else setImageRatio(fmt as ImagenAspectFormat);
                  setOpenPopover(null);
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-1.5 text-xs ${activeRatio === fmt ? "bg-blue-50 text-blue-900" : "text-slate-700 hover:bg-slate-100"}`}
              >
                {fmt} {activeRatio === fmt && <Check className="h-3 w-3 text-blue-600" />}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Quality selector (video only) */}
      {mediaKind === "video" && (
        <div className="relative inline-flex h-8 items-center rounded-[10px] bg-[#e2e7ef] px-2.5 text-[12.5px] font-medium text-slate-800">
          <button
            type="button"
            data-testid="imagen-quality-button"
            onClick={() => setOpenPopover((p) => (p === "quality" ? null : "quality"))}
            className="inline-flex items-center gap-1.5"
          >
            <span>Qualité {videoResolution}</span>
            <ChevronDown className="h-3.5 w-3.5 opacity-70" />
          </button>
          {openPopover === "quality" && (
            <div className="absolute bottom-10 left-0 z-40 w-32 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
              {(["480p", "720p"] as const).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => { setVideoResolution(q); setOpenPopover(null); }}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-1.5 text-xs ${videoResolution === q ? "bg-blue-50 text-blue-900" : "text-slate-700 hover:bg-slate-100"}`}
                >
                  {q} {videoResolution === q && <Check className="h-3 w-3 text-blue-600" />}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Variation selector (1-4, default 2) */}
      <div className="relative inline-flex h-8 items-center rounded-[10px] bg-[#e2e7ef] px-2.5 text-[12.5px] font-medium text-slate-800">
        <button
          type="button"
          data-testid="imagen-variation-button"
          onClick={() => setOpenPopover((p) => (p === "variation" ? null : "variation"))}
          className="inline-flex items-center gap-1.5"
        >
          <span>Variation {variation}</span>
          <ChevronDown className="h-3.5 w-3.5 opacity-70" />
        </button>
        {openPopover === "variation" && (
          <div className="absolute bottom-10 left-0 z-40 w-32 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
            {[1, 2, 3, 4].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => { setVariation(n); setOpenPopover(null); }}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-1.5 text-xs ${variation === n ? "bg-blue-50 text-blue-900" : "text-slate-700 hover:bg-slate-100"}`}
              >
                {n} {variation === n && <Check className="h-3 w-3 text-blue-600" />}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div
      data-testid="imagen-studio-page"
      style={{ backgroundColor: isLight ? "#ffffff" : activeAmbient.secondary }}
      className={`relative flex h-full w-full flex-col overflow-hidden select-none transition-colors duration-700 ease-out ${
        isLight ? "text-slate-900" : "text-white"
      }`}
    >
      <div
        aria-hidden="true"
        style={{
          background: isLight
            ? "radial-gradient(ellipse 74% 68% at 50% 44%, rgba(219,234,254,0.55) 0%, rgba(255,255,255,0.95) 62%, #ffffff 100%)"
            : `radial-gradient(ellipse 74% 68% at 50% 44%, ${activeAmbient.primary} 0%, ${activeAmbient.secondary} 62%, #070b14 100%)`,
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
        multiple={mediaKind === "image"}
        aria-label="Importer une photo depuis votre appareil"
        className="hidden"
        onChange={async (e) => {
          const files = Array.from(e.target.files ?? [])
            .filter((file) => file.type.startsWith("image/"));
          const limit = mediaKind === "image" ? 8 : 1;
          const accepted = files.slice(0, limit);
          const next = await Promise.all(
            accepted.map(
              (file) =>
                new Promise<AttachedPhoto>((resolve) => {
                  const reader = new FileReader();
                  reader.onload = () =>
                    resolve({ name: file.name, src: String(reader.result) });
                  reader.readAsDataURL(file);
                }),
            ),
          );
          setAttachedPhotos((prev) =>
            (mediaKind === "image" ? [...prev, ...next] : next).slice(0, limit),
          );
          setAttachedPhoto(next[0] ?? attachedPhoto);
          setOpenPopover(null);
          e.target.value = "";
        }}
      />

      <header className="relative z-30 flex shrink-0 flex-col px-3 pt-3 pb-1 sm:h-16 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-0">
        <div className="hidden sm:flex sm:w-auto items-center">
          <button
            type="button"
            onClick={onBackToChat}
            aria-label="Retour au chat"
            className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-blue-400 ${
              isLight
                ? "bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-slate-950"
                : "bg-white/[0.06] text-white/80 hover:bg-white/[0.15] hover:text-white"
            }`}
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
                    ? isLight
                      ? "font-medium text-slate-950"
                      : "font-medium text-white"
                    : isLight
                      ? "font-normal text-slate-500 hover:text-slate-900"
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
            <div className="flex w-full flex-wrap items-start justify-center gap-4 px-4 pb-2">
              {isGenerating
                ? Array.from({ length: variation }, (_, index) => (
                    <motion.div
                      key={`generating-${index}`}
                      initial={reducedMotion ? false : { opacity: 0, scale: 0.96 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.3, delay: index * 0.05 }}
                      className={`w-[min(42vw,290px)] max-w-[290px] rounded-2xl border p-2 ${
                        isLight
                          ? "border-slate-200 bg-white/80"
                          : "border-white/15 bg-white/5"
                      }`}
                    >
                      <ImageGeneration
                        status="generating"
                        size="fluid"
                        className="w-full"
                        statusText={mediaKind === "video" ? "Création vidéo…" : "Création image…"}
                        aspectRatio={mediaKind === "video" ? videoRatio : imageRatio}
                      />
                    </motion.div>
                  ))
                : generatedResult?.urls.map((src, index) => (
                    <motion.div
                      key={`${src}-${index}`}
                      initial={reducedMotion ? false : { opacity: 0, scale: 0.96 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.3, delay: index * 0.04 }}
                      className={`w-[min(42vw,290px)] max-w-[290px] rounded-2xl border p-2 ${
                        isLight
                          ? "border-slate-200 bg-white/80"
                          : "border-white/15 bg-white/5"
                      }`}
                    >
                      <ImageGeneration
                        status="complete"
                        size="fluid"
                        className="w-full"
                        showStatus={false}
                        aspectRatio={generatedResult.format}
                      >
                        {mediaKind === "video" ? (
                          <video
                            src={src}
                            controls
                            loop
                            muted
                            playsInline
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <img
                            src={src}
                            alt={`${generatedResult.prompt} — variation ${index + 1}`}
                            className="h-full w-full object-cover"
                          />
                        )}
                      </ImageGeneration>
                    </motion.div>
                  ))}
            </div>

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
              className={`hidden sm:flex absolute left-4 z-20 h-10 w-10 items-center justify-center rounded-full opacity-0 backdrop-blur-md transition-all duration-200 hover:scale-105 group-hover/carousel:opacity-100 focus-visible:opacity-100 ${
                isLight ? "border border-slate-200 bg-white/85 text-slate-700 hover:bg-white hover:text-slate-950" : "border border-white/15 bg-black/35 text-white/85 hover:bg-black/60 hover:text-white"
              }`}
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
                    ? isLight
                      ? "scale-100 bg-[linear-gradient(155deg,rgba(226,232,240,0.95)_0%,rgba(248,250,252,0.95)_56%,rgba(219,234,254,0.95)_100%)] shadow-[0_18px_48px_rgba(15,23,42,0.12)] ring-1 ring-slate-200"
                      : "scale-100 bg-[linear-gradient(155deg,rgba(61,80,118,0.56)_0%,rgba(37,51,82,0.44)_56%,rgba(74,94,138,0.58)_100%)] shadow-[0_24px_64px_rgba(0,0,0,0.42)] ring-1 ring-white/[0.08] backdrop-blur-xl"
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
                  <div className={`mb-3.5 flex h-11 w-11 items-center justify-center rounded-full transition-transform duration-300 group-hover:scale-110 ${
                    isLight ? "bg-white/80 text-slate-700 ring-1 ring-slate-200" : "bg-white/[0.12] text-white/90 ring-1 ring-white/[0.08]"
                  }`}>
                    <ImagePlus className="h-5 w-5" />
                  </div>
                  <h2 className={`text-[18px] font-medium leading-[1.3] ${isLight ? "text-slate-900" : "text-white"}`}>
                    Commencez avec une idée ou une photo
                  </h2>
                  <p className={`mt-2.5 text-[12.5px] leading-relaxed sm:text-[12px] ${isLight ? "text-slate-600" : "text-white/70"}`}>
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
              className={`hidden sm:flex absolute right-4 z-20 h-10 w-10 items-center justify-center rounded-full opacity-0 backdrop-blur-md transition-all duration-200 hover:scale-105 group-hover/carousel:opacity-100 focus-visible:opacity-100 ${
                isLight ? "border border-slate-200 bg-white/85 text-slate-700 hover:bg-white hover:text-slate-950" : "border border-white/15 bg-black/35 text-white/85 hover:bg-black/60 hover:text-white"
              }`}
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

      {/* Composer de la vue principale, avec les actions du composeur Imagen */}
      <footer
        ref={composerRef}
        className="relative z-30 mx-auto w-full max-w-[568px] shrink-0 px-3 pb-3 pt-1 sm:px-4 sm:pb-5"
      >
        <AppInputBar
          ref={inputBarRef}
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
          onSubmit={(message) => void handleGenerate(message)}
          topSlot={templateChips ?? undefined}
          bottomLeftSlot={imagenBottomLeftSlot}
        />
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
