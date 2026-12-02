"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@opal/components";
import { SvgBookOpen, SvgCode, SvgHome, SvgPenSmall } from "@opal/icons";
import type { IconFunctionComponent } from "@opal/types";
import { Section } from "@opal/layouts";
import { ValidSources } from "@/lib/connectors/types/source";
import { getSourceMetadata } from "@/lib/connectors/utils";

const SWAP_STYLE_ID = "nelth-quick-swap-style";
const SWAP_CSS = [
  "@keyframes nelth-quick-swap{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}",
  ".quick-swap{animation:nelth-quick-swap 280ms ease-out both}",
  "@media (prefers-reduced-motion:reduce){.quick-swap{animation:none}}",
].join("");

interface MobileQuickActionsProps {
  onAction: (prompt: string) => void;
}

/** Mobile-only two-row quick action layout (3 + 2), centered as a group. */
export default function MobileQuickActions({
  onAction,
}: MobileQuickActionsProps) {
  const t = useTranslations("chat.welcome.quickActions");

  // The "from Gmail" action rotates every 10s through existing connectors,
  // always showing that connector's official logo.
  const SOURCES = [
    ValidSources.Gmail,
    ValidSources.GoogleDrive,
    ValidSources.Slack,
    ValidSources.Notion,
    ValidSources.Confluence,
    ValidSources.GitHub,
    ValidSources.OneDrive,
  ];
  const [sourceIndex, setSourceIndex] = useState(0);
  useEffect(() => {
    if (!document.getElementById(SWAP_STYLE_ID)) {
      const style = document.createElement("style");
      style.id = SWAP_STYLE_ID;
      style.textContent = SWAP_CSS;
      document.head.appendChild(style);
    }
    const id = window.setInterval(
      () => setSourceIndex((index) => (index + 1) % SOURCES.length),
      10_000,
    );
    return () => window.clearInterval(id);
  }, []);
  const source = getSourceMetadata(SOURCES[sourceIndex]!);

  const rows: Array<Array<{ label: string; icon: IconFunctionComponent }>> = [
    [
      { label: t("write"), icon: SvgPenSmall },
      { label: t("learn"), icon: SvgBookOpen },
      { label: t("code"), icon: SvgCode },
    ],
    [
      { label: t("dailyLife"), icon: SvgHome },
      {
        label: t("fromSource", { source: source.displayName }),
        icon: source.icon as IconFunctionComponent,
      },
    ],
  ];

  return (
    <Section
      flexDirection="column"
      alignItems="center"
      justifyContent="center"
      gap={2}
      height="auto"
      className="mt-6"
      data-testid="mobile-quick-actions"
    >
      <Section
        flexDirection="column"
        alignItems="center"
        justifyContent="center"
        gap={2}
        width="fit"
        height="auto"
      >
        {rows.map((row, index) => (
          <Section
            key={index}
            flexDirection="row"
            alignItems="center"
            justifyContent="center"
            gap={2}
            width="fit"
            height="auto"
          >
            {row.map((action) => (
              <span
                key={action.label}
                className="quick-swap rounded-full bg-background-tint-02 hover:bg-background-tint-03"
              >
                <Button
                  icon={action.icon}
                  size="md"
                  prominence="tertiary"
                  onClick={() => onAction(action.label)}
                >
                  {action.label}
                </Button>
              </span>
            ))}
          </Section>
        ))}
      </Section>
    </Section>
  );
}
