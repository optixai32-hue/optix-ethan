"use client";

/** Code-preview artifact store — Next.js port of the Svelte artifact system.
 *
 * Every fenced code block in an assistant message registers itself here. When
 * « Preview » is clicked, `openPreview(code)` stores the raw block content and
 * opens the Artifacts panel, which builds one version per html group / svg
 * block and focuses the version containing that code.
 */
import { create } from "zustand";

export interface ArtifactContent {
  id: string;
  type: "iframe" | "svg";
  content: string;
  label: string;
}

interface RegisteredBlock {
  id: string;
  lang: string;
  code: string;
  seq: number;
}

interface ArtifactsState {
  artifactCode: string | null;
  showArtifacts: boolean;
  contents: ArtifactContent[];
  registry: Record<string, RegisteredBlock>;
  registerBlock: (block: RegisteredBlock) => void;
  unregisterBlock: (id: string) => void;
  openPreview: (code: string) => void;
  autoOpenArtifact: (code: string) => void;
  closeArtifacts: () => void;
}

const autoOpenedCodes = new Set<string>();

/** A fenced block is complete when its raw source ends with the closing ```. */
export function isFenceClosed(raw = ""): boolean {
  return /(?:^|\n)```[ \t]*$/.test(raw.trimEnd());
}

export function isArtifactLang(lang: string, code = ""): boolean {
  const lower = lang.trim().toLowerCase();
  return (
    lower === "html" ||
    lower === "svg" ||
    (lower === "xml" && code.toLowerCase().includes("<svg"))
  );
}

/** Build one self-contained HTML document per adjacent html/css/js group,
 *  and one SVG entry per svg (or svg-containing xml) block. */
export function buildArtifactContents(registry: Record<string, RegisteredBlock>): ArtifactContent[] {
  const blocks = Object.values(registry)
    .filter((b) => b.code.trim())
    .sort((a, b) => a.seq - b.seq);
  const contents: ArtifactContent[] = [];
  let i = 0;

  while (i < blocks.length) {
    const block = blocks[i];
    if (!block) break;
    const lang = block.lang.trim().toLowerCase();

    if (lang === "html") {
      let css = "";
      let js = "";
      let j = i + 1;
      for (;;) {
        const next = blocks[j];
        if (!next) break;
        const nextLang = next.lang.trim().toLowerCase();
        if (!["css", "js", "javascript"].includes(nextLang)) break;
        if (nextLang === "css") css += `${next.code}\n`;
        else js += `${next.code}\n`;
        j += 1;
      }
      const content = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body { background-color: white; }
    ${css}
  </style>
</head>
<body>
  ${block.code}
  <script>${js}<\/script>
</body>
</html>`;
      contents.push({
        id: block.id,
        type: "iframe",
        content,
        label: `HTML #${contents.length + 1}`,
      });
      i = j;
      continue;
    }

    if (lang === "svg" || (lang === "xml" && block.code.toLowerCase().includes("<svg"))) {
      contents.push({
        id: block.id,
        type: "svg",
        content: block.code,
        label: `SVG #${contents.length + 1}`,
      });
    }
    i += 1;
  }

  return contents;
}

export const useArtifactsStore = create<ArtifactsState>((set) => ({
  artifactCode: null,
  showArtifacts: false,
  contents: [],
  registry: {},

  registerBlock: (block) =>
    set((state) => {
      const registry = { ...state.registry, [block.id]: block };
      return {
        registry,
        contents: state.showArtifacts ? buildArtifactContents(registry) : state.contents,
      };
    }),

  unregisterBlock: (id) =>
    set((state) => {
      const registry = { ...state.registry };
      delete registry[id];
      return {
        registry,
        contents: state.showArtifacts ? buildArtifactContents(registry) : state.contents,
      };
    }),

  openPreview: (code) => {
    autoOpenedCodes.add(code);
    set((state) => ({
      artifactCode: code,
      showArtifacts: true,
      contents: buildArtifactContents(state.registry),
    }));
  },

  /** Auto-open once per completed html/svg block while streaming (never reopen
   *  the same block after the user closed the panel). */
  autoOpenArtifact: (code) => {
    if (!code.trim() || autoOpenedCodes.has(code)) return;
    autoOpenedCodes.add(code);
    set((state) => ({
      artifactCode: code,
      showArtifacts: true,
      contents: buildArtifactContents(state.registry),
    }));
  },

  closeArtifacts: () => set({ showArtifacts: false, artifactCode: null }),
}));
