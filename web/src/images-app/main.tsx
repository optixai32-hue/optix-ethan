/**
 * Nelth-IA Images — entry point of the standalone bundle.
 *
 * Kept for parity with the original bundle; the Next.js /imagen page mounts
 * <ImagesApp /> directly. The mount API remains available for any host that
 * wants to inject the app into a central container.
 */

import { createRoot } from "react-dom/client";
import { ImagesApp } from "@/images-app/app";

type MountApi = {
  mount(el: HTMLElement): void;
  unmount(): void;
};

declare global {
  interface Window {
    NelthImages?: MountApi;
  }
}

let root: ReturnType<typeof createRoot> | null = null;
let mountedEl: HTMLElement | null = null;

window.NelthImages = {
  mount(el: HTMLElement) {
    if (root && mountedEl !== el) {
      try { root.unmount(); } catch { /* already unmounted */ }
      root = null;
    }
    if (!root) {
      root = createRoot(el);
      mountedEl = el;
    }
    root.render(<ImagesApp />);
  },
  unmount() {
    try { root?.unmount(); } catch { /* already unmounted */ }
    root = null;
    mountedEl = null;
  },
};
