/**
 * Feature-surface endpoints required by the original Onyx web app — TypeScript
 * ports of the corresponding Python handlers. These are the read paths the
 * /app chat surface calls on load; unimplemented feature data returns its
 * faithful "empty" shape, never fabricated content:
 *
 *   - GET /input_prompt                -> list (server/features/input_prompt/api.py)
 *   - GET /mcp/servers                 -> MCPServersResponse (server/features/mcp/api.py:1531)
 *   - GET /mcp/servers/persona/{id}    -> MCPServersResponse (server/features/mcp/api.py:1489)
 *   - GET /query/valid-tags            -> TagResponse (server/query_and_chat/query_backend.py:85)
 *   - GET /notifications/summary       -> NotificationSummary (features/notifications)
 *   - GET /manage/document-set         -> list (server/manage/document_set/api.py)
 *   - GET /manage/connector-status     -> list (server/documents/connector.py)
 *   - GET /user/projects               -> list (server/features/projects/api.py)
 *   - GET /user/files/recent           -> list (user files)
 *   - GET /enterprise-settings         -> EnterpriseSettings (OSS null-branding shape)
 *   - GET /voice/status                -> VoiceStatusResponse (manage/voice/user_api.py:50)
 *   - GET /federated                   -> list (federated connectors)
 *   - GET /federated/oauth-status      -> list
 *   - GET /user-oauth-token/status     -> list
 *   - GET /chat/incognito-availability -> bool
 */
import { randomUUID } from "node:crypto";
import { Hono } from "hono";
import { query, queryOne } from "../../db/client";
import { requireAuth } from "../../auth/middleware";
import { getAuthContext } from "./chat";
import { deleteFile, putFile } from "../../storage/file_store";
import { catalogMcpServers } from "./mcp_catalog_view";

export const featuresRoutes = new Hono();

// ---------------------------------------------------------------------------
// Input prompts (server/features/input_prompt/api.py list_input_prompts)
// ---------------------------------------------------------------------------

featuresRoutes.get("/input_prompt", requireAuth, async (c) => {
  // No input_prompt table in this port yet — the user has no saved prompts,
  // which is the same result as fetch_input_prompts_by_user for a fresh user.
  return c.json([]);
});

// ---------------------------------------------------------------------------
// MCP servers (server/features/mcp/api.py)
// ---------------------------------------------------------------------------

featuresRoutes.get("/mcp/servers", requireAuth, async (c) => {
  // get_mcp_servers_for_user — cloud-parity plugin catalog (see
  // mcp_catalog_view.ts): every entry is an available-to-connect server.
  return c.json({ mcp_servers: catalogMcpServers() });
});

featuresRoutes.get("/mcp/servers/craft", requireAuth, async (c) => {
  // Craft-surface listing (SWR_KEYS.mcpServersCraft): catalog entries marked
  // available_in_craft.
  return c.json({
    mcp_servers: catalogMcpServers().filter(
      (s) => (s as Record<string, unknown>).available_in_craft === true,
    ),
  });
});

featuresRoutes.get("/mcp/servers/persona/:assistantId", requireAuth, async (c) => {
  // get_mcp_servers_for_assistant — persona-scoped listing; the default
  // assistant exposes the full catalog (no per-agent restriction in this port).
  return c.json({
    assistant_id: c.req.param("assistantId"),
    mcp_servers: catalogMcpServers(),
  });
});

// ---------------------------------------------------------------------------
// Valid tags (server/query_and_chat/query_backend.py get_tags)
// ---------------------------------------------------------------------------

featuresRoutes.get("/query/valid-tags", requireAuth, async (c) => {
  // TagResponse { tags: list[SourceTag] } — tags come from indexed documents'
  // metadata; return the distinct tag_key/tag_value pairs stored on chunks.
  const result = await query<{ tag_key: string; tag_value: string }>(
    `SELECT DISTINCT tag_key, tag_value FROM (
       SELECT metadata->>'tag_key' AS tag_key, metadata->>'tag_value' AS tag_value
       FROM chunk
     ) t WHERE tag_key IS NOT NULL AND tag_value IS NOT NULL LIMIT 50`,
  );
  return c.json({ tags: result.rows });
});

// ---------------------------------------------------------------------------
// Notifications summary (server/features/notifications)
// ---------------------------------------------------------------------------

featuresRoutes.get("/notifications/summary", requireAuth, async (c) => {
  // NotificationSummary { total_items, undismissed_count } — the notifications
  // table is not part of this port; the empty summary is the faithful result.
  return c.json({ total_items: 0, undismissed_count: 0 });
});

// ---------------------------------------------------------------------------
// Document sets (server/manage/document_set/api.py list_document_sets)
// ---------------------------------------------------------------------------

featuresRoutes.get("/manage/document-set", requireAuth, async (c) => {
  // list[DocumentSetSnapshot] — no document_set rows in this port yet.
  return c.json([]);
});

// ---------------------------------------------------------------------------
// Connector status (server/documents/connector.py)
// ---------------------------------------------------------------------------

featuresRoutes.get("/manage/connector-status", requireAuth, async (c) => {
  // list[ConnectorStatus] — derived from index attempts; none recorded yet.
  return c.json([]);
});

// ---------------------------------------------------------------------------
// User projects (server/features/projects/api.py)
// ---------------------------------------------------------------------------

featuresRoutes.get("/user/projects", requireAuth, async (c) => {
  // list[ProjectSnapshot] — projects feature not ported yet.
  return c.json([]);
});

type UserFileRow = {
  id: string;
  user_id: string;
  name: string;
  file_id: string;
  content_type: string;
  chat_file_type: string;
  status: string;
  token_count: number | null;
  chunk_count: number | null;
  project_id: number | null;
  created_at: Date | string;
  last_accessed_at: Date | string;
};

function toUserFileSnapshot(row: UserFileRow, tempId?: string | null) {
  return {
    id: row.id,
    temp_id: tempId ?? null,
    name: row.name,
    project_id: row.project_id,
    user_id: row.user_id,
    file_id: row.file_id,
    created_at: new Date(row.created_at).toISOString(),
    status: row.status,
    file_type: row.content_type,
    last_accessed_at: new Date(row.last_accessed_at).toISOString(),
    chat_file_type: row.chat_file_type,
    token_count: row.token_count,
    chunk_count: row.chunk_count,
  };
}

function classifyUploadedFile(
  filename: string,
  mimeType: string,
): { chatFileType: string; ext: string; contentType: string } {
  const lowerMime = mimeType.toLowerCase();
  const extMatch = filename.toLowerCase().match(/(\.[a-z0-9]{1,8})$/);
  const rawExt = extMatch?.[1] ?? "";

  if (
    lowerMime.startsWith("image/") ||
    [".png", ".jpg", ".jpeg", ".webp", ".gif"].includes(rawExt)
  ) {
    let ext = rawExt;
    if (![".png", ".jpg", ".jpeg", ".webp", ".gif"].includes(ext)) {
      if (lowerMime.includes("jpeg") || lowerMime.includes("jpg")) ext = ".jpg";
      else if (lowerMime.includes("webp")) ext = ".webp";
      else if (lowerMime.includes("gif")) ext = ".gif";
      else ext = ".png";
    }
    const contentType =
      ext === ".jpg" || ext === ".jpeg"
        ? "image/jpeg"
        : ext === ".webp"
          ? "image/webp"
          : ext === ".gif"
            ? "image/gif"
            : "image/png";
    return { chatFileType: "image", ext, contentType };
  }

  if (
    lowerMime.includes("csv") ||
    lowerMime.includes("spreadsheet") ||
    rawExt === ".csv" ||
    rawExt === ".xlsx" ||
    rawExt === ".xls"
  ) {
    return {
      chatFileType: "tabular",
      ext: rawExt || ".csv",
      contentType: mimeType || "text/csv",
    };
  }

  if (
    lowerMime.startsWith("text/") ||
    lowerMime === "application/json" ||
    [".txt", ".md", ".json", ".log"].includes(rawExt)
  ) {
    return {
      chatFileType: "plain_text",
      ext: rawExt || ".txt",
      contentType: mimeType || "text/plain",
    };
  }

  return {
    chatFileType: "document",
    ext: rawExt || ".bin",
    contentType: mimeType || "application/octet-stream",
  };
}

// POST /user/projects/file/upload — port of server/features/projects/api.py
featuresRoutes.post("/user/projects/file/upload", async (c) => {
  const auth = await getAuthContext(c);
  const form = await c.req.formData();
  const rawFiles = form.getAll("files");
  const projectIdRaw = form.get("project_id");
  const projectId =
    typeof projectIdRaw === "string" && /^\d+$/.test(projectIdRaw)
      ? Number(projectIdRaw)
      : null;

  let tempIdMap: Record<string, string> = {};
  const tempIdMapRaw = form.get("temp_id_map");
  if (typeof tempIdMapRaw === "string" && tempIdMapRaw.trim()) {
    try {
      const parsed: unknown = JSON.parse(tempIdMapRaw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        tempIdMap = parsed as Record<string, string>;
      }
    } catch {
      tempIdMap = {};
    }
  }

  const userFiles: Array<ReturnType<typeof toUserFileSnapshot>> = [];
  const rejectedFiles: Array<{ file_name: string; reason: string }> = [];

  for (const item of rawFiles) {
    if (typeof item === "string") continue;
    const file = item as File;
    const filename = file.name || "upload";
    const bytes = new Uint8Array(await file.arrayBuffer());
    const { chatFileType, ext, contentType } = classifyUploadedFile(
      filename,
      file.type || "",
    );
    const id = randomUUID();
    const fileId = `${id}${ext}`;
    const tempKey = `${file.size}|${filename.slice(0, 50)}`;
    const tempId = tempIdMap[tempKey] ?? null;

    try {
      await putFile(fileId, bytes);
    } catch (err) {
      rejectedFiles.push({
        file_name: filename,
        reason: err instanceof Error ? err.message : String(err),
      });
      continue;
    }

    const row = await queryOne<UserFileRow>(
      `INSERT INTO user_file (
         id, user_id, name, file_id, content_type, chat_file_type,
         status, token_count, chunk_count, project_id, created_at, last_accessed_at
       ) VALUES ($1, $2, $3, $4, $5, $6, 'COMPLETED', NULL, NULL, $7, now(), now())
       RETURNING id, user_id, name, file_id, content_type, chat_file_type,
                 status, token_count, chunk_count, project_id, created_at, last_accessed_at`,
      [id, auth.user.id, filename, fileId, contentType, chatFileType, projectId],
    );
    if (row) {
      userFiles.push(toUserFileSnapshot(row, tempId));
    }
  }

  return c.json({
    user_files: userFiles,
    rejected_files: rejectedFiles,
  });
});

// POST /user/projects/file/statuses — port of get_user_file_statuses
featuresRoutes.post("/user/projects/file/statuses", async (c) => {
  const auth = await getAuthContext(c);
  const body = (await c.req.json().catch(() => ({}))) as {
    file_ids?: unknown;
  };
  const ids = Array.isArray(body.file_ids)
    ? body.file_ids.filter(
        (v): v is string =>
          typeof v === "string" &&
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
            v,
          ),
      )
    : [];
  if (ids.length === 0) return c.json([]);
  const res = await query<UserFileRow>(
    `SELECT id, user_id, name, file_id, content_type, chat_file_type,
            status, token_count, chunk_count, project_id, created_at, last_accessed_at
     FROM user_file
     WHERE user_id = $1 AND id = ANY($2::uuid[])`,
    [auth.user.id, ids],
  );
  return c.json(res.rows.map((row) => toUserFileSnapshot(row)));
});

// DELETE /user/projects/file/:fileId — port of delete_user_file
featuresRoutes.delete("/user/projects/file/:fileId", async (c) => {
  const auth = await getAuthContext(c);
  const id = c.req.param("fileId");
  const deleted = await queryOne<{ file_id: string }>(
    `DELETE FROM user_file WHERE id = $1::uuid AND user_id = $2 RETURNING file_id`,
    [id, auth.user.id],
  ).catch(() => null);
  if (deleted?.file_id) {
    await deleteFile(deleted.file_id).catch(() => {});
  }
  return c.json({
    has_associations: false,
    project_names: [],
    assistant_names: [],
  });
});

// ---------------------------------------------------------------------------
// Recent user files
// ---------------------------------------------------------------------------

featuresRoutes.get("/user/files/recent", async (c) => {
  const auth = await getAuthContext(c);
  const res = await query<UserFileRow>(
    `SELECT id, user_id, name, file_id, content_type, chat_file_type,
            status, token_count, chunk_count, project_id, created_at, last_accessed_at
     FROM user_file
     WHERE user_id = $1
     ORDER BY created_at DESC
     LIMIT 50`,
    [auth.user.id],
  );
  return c.json(res.rows.map((row) => toUserFileSnapshot(row)));
});

// ---------------------------------------------------------------------------
// Enterprise settings (OSS shape — null branding, no custom navigation)
// ---------------------------------------------------------------------------

featuresRoutes.get("/enterprise-settings", requireAuth, async (c) => {
  return c.json({
    application_name: null,
    use_custom_logo: false,
    use_custom_logotype: false,
    logo_display_style: null,
    custom_nav_items: [],
    custom_lower_disclaimer_content: null,
    custom_header_content: null,
    two_lines_for_chat_header: null,
    custom_popup_header: null,
    custom_popup_content: null,
    enable_consent_screen: null,
    consent_screen_prompt: null,
    show_first_visit_notice: null,
    custom_greeting_message: null,
    custom_login_subtitle: null,
    custom_help_link_url: null,
    custom_help_link_label: null,
  });
});

// ---------------------------------------------------------------------------
// Voice status moved to voice.ts (TTS provisioned via the z-ai audio surface).
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Application logo (web/src/app/app/components/AppPopup.tsx and other
// consumers request /api/enterprise-settings/logo; the Python backend serves
// the uploaded file). This port serves the default Nelth-IA mark — the same SVG
// the frontend ships at web/public/logo.svg — so every <img> consumer renders
// the real logo instead of a broken image.
// ---------------------------------------------------------------------------

const ONYX_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 497 502"><path d="M380 85.5c-.8.7-6.9 5.3-13.5 10-33.7 24.3-107.8 79.8-108.2 81.1-.4 1.1 14.6 9.6 47.7 27.1l18.5 9.8.3 40.5c.1 22.2-.1 40.7-.6 41.2-.4.4-6.6-2.8-13.7-7.1-39.9-24-52.5-31.2-53.5-30.6-.6.4-1 11.8-1 33.4 0 32.7 0 32.8 2.3 34.8 2.5 2.4 6.9 5.1 21.7 13.8 5.8 3.4 17.6 10.5 26.3 15.8 19.9 12.2 23.9 14.3 31.5 15.8 14.7 3.1 33-5.4 40.9-18.8 5.5-9.4 5.3-4.5 5.3-141.6 0-132.7.1-129.4-4-125.2m-225.9 45c-12.4 3.5-20.9 10.6-26.4 22.3l-3.2 6.7-.1 128.8c-.2 113.3 0 128.8 1.3 128.3 1.8-.7 16.9-11.6 33.6-24.1 6.5-5 21.7-16.1 33.6-24.8 40.9-29.8 57.1-41.9 57.1-42.8 0-1.4-5.4-4.5-34.5-19.9-14.8-7.9-28-14.9-29.1-15.6-2-1.2-2.2-2.3-2.9-27.3-.8-29.7.1-56.1 1.9-56.1.7 0 4.5 2.1 8.6 4.7 19.8 12.5 56.6 34.1 57.2 33.7.5-.3.8-15.5.8-33.9v-33.3l-3-2.6c-4.7-3.9-66.6-40.6-72-42.7-6.9-2.6-16.4-3.2-22.9-1.4"/></svg>`;

featuresRoutes.get("/enterprise-settings/logo", (c) => {
  return new Response(ONYX_LOGO_SVG, {
    headers: {
      "Content-Type": "image/svg+xml",
      "Cache-Control": "public, max-age=86400",
    },
  });
});

// ---------------------------------------------------------------------------
// Federated connectors + oauth token status
// ---------------------------------------------------------------------------

featuresRoutes.get("/federated", requireAuth, async (c) => {
  return c.json([]);
});

featuresRoutes.get("/federated/oauth-status", requireAuth, async (c) => {
  return c.json([]);
});

featuresRoutes.get("/user-oauth-token/status", requireAuth, async (c) => {
  return c.json([]);
});

// ---------------------------------------------------------------------------
// Incognito availability (chat/api.py)
// ---------------------------------------------------------------------------

featuresRoutes.get("/chat/incognito-availability", requireAuth, async (c) => {
  // Incognito chat requires an ephemeral-model provider; not configured here.
  return c.json(false);
});

// GET /voice/status — VoiceStatusResponse
// (server/manage/voice/user_api.py get_voice_status; consumer
// web/src/lib/voice/hooks.ts). No STT/TTS providers configured in this port.
featuresRoutes.get("/voice/status", requireAuth, async (c) => {
  return c.json({ stt_enabled: false, tts_enabled: false });
});

// GET /enterprise-settings/custom-analytics-script — string | null
// (consumer: web/src/lib/analytics/hooks.ts useCustomAnalyticsScript via
// web/src/lib/swr-keys.ts customAnalyticsScript + the SSR settings fetch in
// web/src/lib/settings/svcSS.ts; the script text is injected into a <script>
// tag by web/src/lib/analytics/shared.tsx). No custom analytics configured
// in this deployment: JSON null.
featuresRoutes.get(
  "/enterprise-settings/custom-analytics-script",
  requireAuth,
  (c) => {
    return c.json(null);
  },
);

// GET /user/projects/session/:sessionId/files — ProjectFile[]
// (consumer: web/src/lib/projects/svc.ts getProjectFilesForSession; the
// frontend treats a non-OK response as an empty list). The projects feature
// is not deployed in this port: every session has no project files.
featuresRoutes.get(
  "/user/projects/session/:sessionId/files",
  requireAuth,
  (c) => {
    return c.json([]);
  },
);
