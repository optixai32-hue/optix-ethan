"use client";

import { useTranslations } from "next-intl";
import { MessageCard } from "@opal/components";
import { Button } from "@opal/components";
import { Section } from "@opal/layouts";
import Text from "@/refresh-components/texts/Text";
import { SvgGlobe } from "@opal/icons";
import { getActionIcon } from "@/lib/tools/utils";
import { ConnectorSearchPacket } from "@/app/app/services/streamingModels";
import { MessageRenderer } from "@/app/app/message/messageComponents/types";

/**
 * ConnectorSearchRenderer — two presentations:
 *  - In the TIMELINE step: just the OFFICIAL logo + connector name.
 *  - In the FINAL ANSWER (hasTimelineThinking is passed by AgentMessage): the
 *    full suggestion card with a Connect button.
 */
export const ConnectorSearchRenderer: MessageRenderer<
  ConnectorSearchPacket,
  {}
> = ({ packets, hasTimelineThinking, children }) => {
  const t = useTranslations("chat.messages.timeline");
  const tCard = useTranslations("chat.messages.customToolAuth");

  const start = packets.find(
    (p) => (p.obj.type as string) === "connector_search_start",
  )?.obj as { connector?: string } | undefined;
  const connector = start?.connector ?? "";
  const header = t("header.searchingConnectors.label");

  // Nothing to show until the connector_search_start packet actually arrives
  // with a connector name. This prevents the logo+name from flashing early at
  // the very first render before the "Searching connectors" step exists.
  if (!connector) {
    return children([
      {
        icon: SvgGlobe,
        status: header,
        content: <></>,
        supportsCollapsible: false,
        timelineLayout: "timeline",
      },
    ]);
  }

  const ServiceIcon = getActionIcon("", connector);

  // Timeline step — logo + name only (hasTimelineThinking is NOT passed here).
  if (!hasTimelineThinking) {
    return children([
      {
        icon: SvgGlobe,
        status: header,
        content: (
          <Section flexDirection="row" alignItems="center" gap={2} width="fit">
            <ServiceIcon size={20} />
            <Text as="p" mainContentBody text03>
              {connector}
            </Text>
          </Section>
        ),
        supportsCollapsible: false,
        timelineLayout: "timeline",
      },
    ]);
  }

  // Final answer — full card with Connect button.
  const card = (
    <MessageCard
      outerPadding={1}
      innerPadding={1}
      icon={ServiceIcon}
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

  return children([
    {
      icon: SvgGlobe,
      status: header,
      content: card,
      supportsCollapsible: false,
      timelineLayout: "timeline",
    },
  ]);
};

export default ConnectorSearchRenderer;
