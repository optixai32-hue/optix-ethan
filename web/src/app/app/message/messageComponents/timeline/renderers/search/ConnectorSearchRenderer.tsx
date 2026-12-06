"use client";

import React from "react";
import { useTranslations } from "next-intl";
import { Section } from "@opal/layouts";
import Text from "@/refresh-components/texts/Text";
import { SvgGlobe } from "@opal/icons";
import { getActionIcon } from "@/lib/tools/utils";
import { ConnectorSearchPacket } from "@/app/app/services/streamingModels";
import { MessageRenderer } from "@/app/app/message/messageComponents/types";

/**
 * ConnectorSearchRenderer — shows a "Searching connectors" timeline step with
 * just the mentioned service's OFFICIAL logo + name (no card, no button).
 */
export const ConnectorSearchRenderer: MessageRenderer<
  ConnectorSearchPacket,
  {}
> = ({ packets, onComplete, renderType, children }) => {
  const t = useTranslations("chat.messages.timeline");

  const start = packets.find(
    (p) => (p.obj.type as string) === "connector_search_start",
  )?.obj as { connector?: string } | undefined;
  const connector = start?.connector ?? "";
  const ServiceIcon = connector ? getActionIcon("", connector) : SvgGlobe;

  React.useEffect(() => {
    onComplete();
  }, [onComplete]);

  const header = t("header.searchingConnectors.label");

  const content = (
    <Section flexDirection="row" alignItems="center" gap={2} width="fit">
      <ServiceIcon size={20} />
      <Text as="p" mainContentBody text03>
        {connector}
      </Text>
    </Section>
  );

  return children([
    {
      icon: SvgGlobe,
      status: header,
      content,
      supportsCollapsible: false,
      timelineLayout: "timeline",
    },
  ]);
};

export default ConnectorSearchRenderer;
