"use client";

import React from "react";
import { useTranslations } from "next-intl";
import { MessageCard } from "@opal/components";
import { Button } from "@opal/components";
import { SvgGlobe } from "@opal/icons";
import { getActionIcon } from "@/lib/tools/utils";
import { ConnectorSearchPacket } from "@/app/app/services/streamingModels";
import { MessageRenderer, RenderType } from "@/app/app/message/messageComponents/types";

/**
 * ConnectorSearchRenderer — shows a "Searching connectors" timeline step and
 * a suggestion card with the mentioned service's OFFICIAL logo + a Connect
 * button, mirroring the reference product's connector suggestion card.
 */
export const ConnectorSearchRenderer: MessageRenderer<
  ConnectorSearchPacket,
  {}
> = ({ packets, onComplete, renderType, children }) => {
  const t = useTranslations("chat.messages.timeline");
  const tCard = useTranslations("chat.messages.customToolAuth");

  const start = packets.find(
    (p) => (p.obj.type as string) === "connector_search_start",
  )?.obj as { connector?: string } | undefined;
  const connector = start?.connector ?? "";
  const serviceIcon = connector ? getActionIcon("", connector) : SvgGlobe;

  React.useEffect(() => {
    onComplete();
  }, [onComplete]);

  const header = t("header.searchingConnectors.label");

  const card = (
    <MessageCard
      outerPadding={1}
      innerPadding={1}
      icon={serviceIcon}
      title={header}
      description={tCard("card.description", { toolName: connector })}
      rightChildren={
        <Button
          prominence="primary"
          onClick={() => {
            if (typeof window !== "undefined") {
              window.location.href = "/app/settings/connectors";
            }
          }}
        >
          {tCard("connectButton.label")}
        </Button>
      }
    />
  );

  if (renderType === RenderType.HIGHLIGHT || renderType === RenderType.INLINE) {
    return children([
      {
        icon: SvgGlobe,
        status: header,
        content: card,
        supportsCollapsible: false,
        timelineLayout: "timeline",
      },
    ]);
  }

  return children([
    {
      icon: SvgGlobe,
      status: header,
      supportsCollapsible: false,
      timelineLayout: "timeline",
      content: card,
    },
  ]);
};

export default ConnectorSearchRenderer;
