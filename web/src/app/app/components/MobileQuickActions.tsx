"use client";

import { useTranslations } from "next-intl";
import { Button } from "@opal/components";
import { SvgBookOpen, SvgCode, SvgHome, SvgPenSmall } from "@opal/icons";
import { SvgGmail } from "@opal/logos";
import type { IconFunctionComponent } from "@opal/types";
import { Section } from "@opal/layouts";

interface MobileQuickActionsProps {
  onAction: (prompt: string) => void;
}

/** Mobile-only two-row quick action layout (3 + 2), centered as a group. */
export default function MobileQuickActions({
  onAction,
}: MobileQuickActionsProps) {
  const t = useTranslations("chat.welcome.quickActions");

  const rows: Array<Array<{ label: string; icon: IconFunctionComponent }>> = [
    [
      { label: t("write"), icon: SvgPenSmall },
      { label: t("learn"), icon: SvgBookOpen },
      { label: t("code"), icon: SvgCode },
    ],
    [
      { label: t("dailyLife"), icon: SvgHome },
      { label: t("fromGmail"), icon: SvgGmail },
    ],
  ];

  return (
    <Section
      flexDirection="column"
      alignItems="center"
      justifyContent="center"
      gap={2}
      height="auto"
      className="mt-4"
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
                className="rounded-full bg-background-tint-02 hover:bg-background-tint-03"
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
