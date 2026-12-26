import { cn } from "@opal/utils";
import Text from "@/refresh-components/texts/Text";
import React, { useState, ReactNode, useCallback, useEffect, useId, useMemo, useRef, memo } from "react";
import { SvgCheck, SvgCode, SvgCopy, SvgEye, SvgChevronUp, SvgChevronDown } from "@opal/icons";
import { useTranslations } from "next-intl";
import {
  isArtifactLang,
  useArtifactsStore,
} from "@/lib/artifacts/store";
import { useCurrentChatState } from "@/app/app/stores/useChatSessionStore";

interface CodeBlockProps {
  className?: string;
  children?: ReactNode;
  codeText: string;
  showHeader?: boolean;
  noPadding?: boolean;
  /** True once the closing ``` of the fenced block has been streamed. */
  fenceClosed?: boolean;
}

const MemoizedCodeLine = memo(({ content }: { content: ReactNode }) => (
  <>{content}</>
));

let blockSequence = 0;

export const CodeBlock = memo(function CodeBlock({
  className = "",
  children,
  codeText,
  showHeader = true,
  noPadding = false,
  fenceClosed = false,
}: CodeBlockProps) {
  const t = useTranslations("chat.messages");
  const [copied, setCopied] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const blockId = useId();
  const seqRef = useRef<number | null>(null);
  if (seqRef.current === null) seqRef.current = ++blockSequence;

  const registerBlock = useArtifactsStore((s) => s.registerBlock);
  const unregisterBlock = useArtifactsStore((s) => s.unregisterBlock);
  const openPreview = useArtifactsStore((s) => s.openPreview);
  const autoOpenArtifact = useArtifactsStore((s) => s.autoOpenArtifact);
  const chatState = useCurrentChatState();

  const language = useMemo(() => {
    return className
      .split(" ")
      .filter((cls) => cls.startsWith("language-"))
      .map((cls) => cls.replace("language-", ""))
      .join(" ");
  }, [className]);

  const canPreview = useMemo(
    () => isArtifactLang(language, codeText),
    [language, codeText]
  );

  useEffect(() => {
    registerBlock({
      id: blockId,
      lang: language,
      code: codeText,
      seq: seqRef.current ?? 0,
    });
    return () => unregisterBlock(blockId);
  }, [blockId, language, codeText, registerBlock, unregisterBlock]);

  // Auto-open the Artifacts panel once an html/svg fence completes during a
  // live response. Use "was seen open then closed" instead of gating on
  // chatState === "streaming": chatState flips back to "input" before the
  // final markdown re-render, which made the gate miss the closing fence.
  const sawOpenFenceRef = useRef(false);
  useEffect(() => {
    if (!fenceClosed) {
      sawOpenFenceRef.current = true;
      return;
    }
    if (canPreview && (sawOpenFenceRef.current || chatState === "streaming")) {
      autoOpenArtifact(codeText);
    }
  }, [fenceClosed, canPreview, codeText, chatState, autoOpenArtifact]);

  const handleCopy = useCallback(() => {
    if (!codeText) return;
    navigator.clipboard.writeText(codeText).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [codeText]);

  const HeaderButton = ({
    label,
    onClick,
    children,
  }: {
    label: string;
    onClick: () => void;
    children: ReactNode;
  }) => (
    <button
      type="button"
      className="cursor-pointer select-none rounded-md px-1.5 py-0.5 hover:bg-background-tint-01"
      title={label}
      aria-label={label}
      onClick={onClick}
    >
      {children}
    </button>
  );

  if (typeof children === "string" && !language) {
    return (
      // dir="ltr": code is always LTR, even inside RTL prose. The dir
      // attribute also bidi-isolates the run from the surrounding text.
      <span
        dir="ltr"
        data-testid="code-block"
        className={cn(
          "font-mono",
          "text-text-05",
          "bg-background-tint-00",
          "rounded-sm",
          "text-[0.75em]",
          "inline",
          "whitespace-pre-wrap",
          "wrap-break-word",
          "py-0.5",
          "px-1",
          className
        )}
      >
        {children}
      </span>
    );
  }

  // Concentric with the wrapper: inner radius = outer radius - the gap between
  // the two boxes. Both come from vars the wrapper sets, so they stay in sync.
  const innerRounding =
    "rounded-[calc(var(--code-block-radius,0px)-var(--code-block-gap,0px))]!";

  const CodeContent = () => {
    if (!language) {
      return (
        // dir="ltr" on both pre branches: code is always LTR, even when
        // the surrounding message resolved to RTL.
        <pre
          dir="ltr"
          className={cn(
            "p-2! m-0 overflow-x-auto w-0 min-w-full hljs",
            innerRounding
          )}
        >
          <code className={`text-sm hljs ${className}`}>
            {Array.isArray(children)
              ? children.map((child, index) => (
                  <MemoizedCodeLine key={index} content={child} />
                ))
              : children}
          </code>
        </pre>
      );
    }

    return (
      <pre
        dir="ltr"
        className={cn(
          "p-2! m-0 overflow-x-auto w-0 min-w-full hljs",
          innerRounding
        )}
      >
        <code className="text-xs">
          {Array.isArray(children)
            ? children.map((child, index) => (
                <MemoizedCodeLine key={index} content={child} />
              ))
            : children}
        </code>
      </pre>
    );
  };

  return (
    <>
      {showHeader ? (
        <div
          className={cn(
            "bg-background-tint-00 rounded-12 max-w-full min-w-0",
            "[--code-block-radius:var(--radius-12)]",
            noPadding
              ? "[--code-block-gap:0px]"
              : "px-1 pb-1 [--code-block-gap:0.25rem]"
          )}
        >
          {language && (
            <div className="flex items-center px-2 py-1 text-sm text-text-04 gap-x-2">
              <SvgCode
                height={12}
                width={12}
                stroke="currentColor"
                className="my-auto shrink-0"
              />
              <Text secondaryMono>{language}</Text>
              <div className="ms-auto flex items-center gap-1">
                <HeaderButton
                  label={collapsed ? t("codeBlock.expandButton.label") : t("codeBlock.collapseButton.label")}
                  onClick={() => setCollapsed((v) => !v)}
                >
                  <span className="flex items-center gap-1">
                    {collapsed ? (
                      <SvgChevronDown height={13} width={13} stroke="currentColor" />
                    ) : (
                      <SvgChevronUp height={13} width={13} stroke="currentColor" />
                    )}
                    <Text secondaryMono>
                      {collapsed
                        ? t("codeBlock.expandButton.label")
                        : t("codeBlock.collapseButton.label")}
                    </Text>
                  </span>
                </HeaderButton>
                {canPreview && (
                  <HeaderButton
                    label={t("codeBlock.previewButton.label")}
                    onClick={() => openPreview(codeText)}
                  >
                    <span className="flex items-center gap-1">
                      <SvgEye height={13} width={13} stroke="currentColor" />
                      <Text secondaryMono>{t("codeBlock.previewButton.label")}</Text>
                    </span>
                  </HeaderButton>
                )}
                {codeText && (
                  <HeaderButton
                    label={copied ? t("codeBlock.copyButton.copiedLabel") : t("codeBlock.copyButton.label")}
                    onClick={handleCopy}
                  >
                    <span className="flex items-center gap-1">
                      {copied ? (
                        <SvgCheck height={14} width={14} stroke="currentColor" />
                      ) : (
                        <SvgCopy height={14} width={14} stroke="currentColor" />
                      )}
                      <Text secondaryMono>
                        {copied
                          ? t("codeBlock.copyButton.copiedLabel")
                          : t("codeBlock.copyButton.label")}
                      </Text>
                    </span>
                  </HeaderButton>
                )}
              </div>
            </div>
          )}
          {collapsed ? (
            <div className="px-3 py-2 text-xs text-text-03 italic">
              {t("codeBlock.collapsedLines", { COUNT: codeText.split("\n").length })}
            </div>
          ) : (
            <CodeContent />
          )}
        </div>
      ) : (
        <CodeContent />
      )}
    </>
  );
});

CodeBlock.displayName = "CodeBlock";
MemoizedCodeLine.displayName = "MemoizedCodeLine";
