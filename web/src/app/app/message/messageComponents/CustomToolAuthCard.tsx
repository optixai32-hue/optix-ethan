"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { ToolSnapshot } from "@/lib/tools/types";
import { useToolOAuthStatus } from "@/lib/hooks/useToolOAuthStatus";
import { getActionIcon } from "@/lib/tools/utils";
import { SvgArrowExchange } from "@opal/icons";
import { Button, MessageCard } from "@opal/components";

interface CustomToolAuthCardProps {
  toolName: string;
  toolId: number | null;
  tools: ToolSnapshot[];
  agentId: number;
}

function CustomToolAuthCard({
  toolName,
  toolId,
  tools,
  agentId,
}: CustomToolAuthCardProps) {
  const t = useTranslations("chat.messages");
  const { getToolAuthStatus, authenticateTool } = useToolOAuthStatus(agentId);
  const matchedTool = useMemo(() => {
    if (toolId == null) return null;
    return tools.find((t) => t.id === toolId) ?? null;
  }, [toolId, tools]);

  // Hide the card if the user already has a valid token
  const authStatus = matchedTool ? getToolAuthStatus(matchedTool) : undefined;
  if (authStatus?.hasToken && !authStatus.isTokenExpired) {
    return null;
  }

  const oauthConfigId = matchedTool?.oauth_config_id ?? null;

  // No OAuth config — nothing actionable to show
  if (!oauthConfigId) {
    return null;
  }

  const handleAuthenticate = () => {
    if (matchedTool) void authenticateTool(matchedTool);
  };

  // Resolve the service's official brand logo (e.g. Google Drive, Vercel)
  // instead of a generic icon, matching the connector catalog.
  const serviceIcon = getActionIcon("", toolName);

  return (
    <MessageCard
      outerPadding={1}
      innerPadding={1}
      icon={serviceIcon}
      title={t("customToolAuth.card.title", { toolName })}
      description={t("customToolAuth.card.description", { toolName })}
      rightChildren={
        <Button
          prominence="primary"
          icon={SvgArrowExchange}
          onClick={handleAuthenticate}
        >
          {t("customToolAuth.connectButton.label")}
        </Button>
      }
    />
  );
}

export default CustomToolAuthCard;
