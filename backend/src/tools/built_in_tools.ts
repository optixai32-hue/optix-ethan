/**
 * Built-in tools registration — TypeScript port of
 * backend/onyx/tools/built_in_tools.py (the registry bootstrap that
 * instantiates the built-in tool set) onto the static Tool registry
 * (src/tools/registry.ts).
 *
 * Idempotent: each tool is registered only when absent, so calling this at
 * module load or per-request is safe.
 */

import { getTool, registerTool } from "./registry";
import { webSearchTool } from "./implementations/web_search";
import { imageGenTool } from "./implementations/image_gen";
import { videoGenTool } from "./implementations/video_gen";

/** Register the built-in tools exactly once each.
 *  Internal search is intentionally NOT registered: its timeline step was
 *  removed by product decision (connectors/web search cover retrieval). */
export function registerBuiltInTools(): void {
  for (const tool of [webSearchTool, imageGenTool, videoGenTool]) {
    if (!getTool(tool.id)) {
      registerTool(tool);
    }
  }
}
