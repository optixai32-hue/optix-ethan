import { MethodSpec, ToolSnapshot } from "@/lib/tools/types";
import { SOURCE_METADATA_MAP } from "@/lib/connectors/constants";
import { pluginDetailHref } from "@/lib/plugins/routes";
import {
  ADMIN_CONFIG_LINKS,
  OPENAPI_ADMIN_CONFIG,
} from "@/lib/tools/constants";
import type { IconProps } from "@opal/types";
import { SvgFileText, SvgServer } from "@opal/icons";
import {
  SvgAirtable,
  SvgAsana,
  SvgAWS,
  SvgAzure,
  SvgBitbucket,
  SvgBox,
  SvgCloudflare,
  SvgConfluence,
  SvgDiscord,
  SvgDropbox,
  SvgFigma,
  SvgGitHub,
  SvgGitLab,
  SvgGmail,
  SvgGoogle,
  SvgGoogleCalendar,
  SvgGoogleDrive,
  SvgHubSpot,
  SvgJira,
  SvgLinear,
  SvgNotion,
  SvgSalesforce,
  SvgSentry,
  SvgSlack,
  SvgVercel,
  SvgWikipedia,
  SvgZendesk,
  SvgZoom,
} from "@opal/logos";

/**
 * Official logos for the plugin catalog services. Keyed by lowercase name /
 * URL fragment so every catalog entry resolves to its real brand icon
 * (e.g. Vercel → SvgVercel) instead of a generic SvgServer placeholder.
 */
const OFFICIAL_SERVICE_LOGOS: Array<[RegExp, React.FunctionComponent<IconProps>]> = [
  [/vercel/i, SvgVercel],
  [/google.?drive|drive\.google/i, SvgGoogleDrive],
  [/google.?calendar|calendar\.google/i, SvgGoogleCalendar],
  [/gmail|google.?mail/i, SvgGmail],
  [/google/i, SvgGoogle],
  [/slack/i, SvgSlack],
  [/notion/i, SvgNotion],
  [/github/i, SvgGitHub],
  [/gitlab/i, SvgGitLab],
  [/bitbucket/i, SvgBitbucket],
  [/linear/i, SvgLinear],
  [/jira|atlassian/i, SvgJira],
  [/confluence/i, SvgConfluence],
  [/sentry/i, SvgSentry],
  [/airtable/i, SvgAirtable],
  [/asana/i, SvgAsana],
  [/box\.com|\bbox\b/i, SvgBox],
  [/dropbox/i, SvgDropbox],
  [/figma/i, SvgFigma],
  [/hubspot/i, SvgHubSpot],
  [/salesforce/i, SvgSalesforce],
  [/zendesk/i, SvgZendesk],
  [/zoom/i, SvgZoom],
  [/discord/i, SvgDiscord],
  [/cloudflare/i, SvgCloudflare],
  [/wikipedia/i, SvgWikipedia],
  [/aws|amazon/i, SvgAWS],
  [/azure|microsoft/i, SvgAzure],
];

const SUPPORTED_HTTP_METHODS = new Set([
  "get",
  "post",
  "put",
  "patch",
  "delete",
  "options",
  "head",
]);

/**
 * Get an appropriate icon for an MCP server based on its URL and name.
 * Leverages the existing SOURCE_METADATA_MAP for connector icons.
 */
export function getActionIcon(
  serverUrl: string,
  serverName: string
): React.FunctionComponent<IconProps> {
  const url = serverUrl.toLowerCase();
  const name = serverName.toLowerCase();

  // Official brand logos first (e.g. Vercel → SvgVercel), so connectors never
  // fall back to a generic server placeholder.
  for (const [pattern, Icon] of OFFICIAL_SERVICE_LOGOS) {
    if (pattern.test(serverUrl) || pattern.test(serverName)) {
      return Icon;
    }
  }

  for (const [sourceKey, metadata] of Object.entries(SOURCE_METADATA_MAP)) {
    const keyword = sourceKey.toLowerCase();

    if (url.includes(keyword) || name.includes(keyword)) {
      const Icon = metadata.icon;
      return Icon;
    }
  }

  if (
    url.includes("postgres") ||
    url.includes("mysql") ||
    url.includes("mongodb") ||
    url.includes("redis")
  ) {
    return SvgServer;
  }
  if (url.includes("filesystem") || name.includes("file system")) {
    return SvgFileText;
  }

  return SvgServer;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function extractMethodSpecsFromDefinition(
  definition?: Record<string, unknown> | null
): MethodSpec[] {
  if (!isPlainRecord(definition) || !isPlainRecord(definition.paths)) {
    return [];
  }

  const pathEntries = Object.entries(definition.paths);
  const methods: MethodSpec[] = [];

  for (const [path, operations] of pathEntries) {
    if (!isPlainRecord(operations)) {
      continue;
    }

    for (const [methodName, spec] of Object.entries(operations)) {
      if (!isPlainRecord(spec)) {
        continue;
      }

      if (!SUPPORTED_HTTP_METHODS.has(methodName.toLowerCase())) {
        continue;
      }

      const name = spec.operationId ?? spec.operationID;
      const summary = spec.summary ?? spec.description;

      if (
        typeof name !== "string" ||
        !name ||
        typeof summary !== "string" ||
        !summary
      ) {
        continue;
      }

      methods.push({
        name,
        summary,
        path,
        method: methodName.toUpperCase(),
        spec,
        custom_headers: [],
      });
    }
  }

  return methods;
}

/**
 * The tooltip for an action row: what the tool does, plus how to turn it on
 * when it is not configured yet.
 */
export interface ToolTooltipMessages {
  descriptions: Record<string, string>;
  defaultDescription: string;
  configure: string;
  askAdmin: string;
}

export function buildTooltipMessage(
  actionDescription: string,
  isConfigured: boolean,
  canManageAction: boolean,
  messages: Pick<ToolTooltipMessages, "configure" | "askAdmin">
): string {
  if (isConfigured) return actionDescription;
  return canManageAction
    ? `${actionDescription} ${messages.configure}`
    : `${actionDescription} ${messages.askAdmin}`;
}

/** {@link buildTooltipMessage}, with the description resolved from the tool. */
export function getToolTooltip(
  tool: ToolSnapshot,
  isConfigured: boolean,
  canManageAction: boolean,
  messages: ToolTooltipMessages
): string {
  const description =
    (tool.in_code_tool_id && messages.descriptions[tool.in_code_tool_id]) ||
    tool.description ||
    messages.defaultDescription;
  return buildTooltipMessage(
    description,
    isConfigured,
    canManageAction,
    messages
  );
}

/** Where an admin configures this tool, or null when there is nowhere to go. */
export function getAdminConfigureInfo(
  tool: ToolSnapshot,
  configureTooltips: Record<string, string>
): { href: string; tooltip: string } | null {
  if (tool.in_code_tool_id && ADMIN_CONFIG_LINKS[tool.in_code_tool_id]) {
    const link = ADMIN_CONFIG_LINKS[tool.in_code_tool_id];
    if (!link) return null;
    return {
      href: link.href,
      tooltip: configureTooltips[tool.in_code_tool_id] ?? link.tooltip,
    };
  }
  if (!tool.in_code_tool_id && !tool.mcp_server_id) {
    return {
      href: pluginDetailHref({ kind: "openapi", id: tool.id }),
      tooltip: configureTooltips.openapi ?? OPENAPI_ADMIN_CONFIG.tooltip,
    };
  }
  return null;
}
