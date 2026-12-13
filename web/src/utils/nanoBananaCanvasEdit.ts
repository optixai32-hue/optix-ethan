import {
  type AspectRatioOption,
  type StylePreset,
  getDescribeTransformKind,
} from "@/utils/nanoBananaEditor";

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

export async function sampleDominantRgb(
  src: string,
): Promise<[number, number, number]> {
  try {
    const img = await loadImageElement(src);
    const canvas = document.createElement("canvas");
    canvas.width = 24;
    canvas.height = 24;
    const ctx = canvas.getContext("2d");
    if (!ctx) return [72, 40, 44];
    ctx.drawImage(img, 0, 0, 24, 24);
    const data = ctx.getImageData(0, 0, 24, 24).data;
    let r = 0;
    let g = 0;
    let b = 0;
    let count = 0;
    for (let i = 0; i < data.length; i += 4) {
      r += data[i] ?? 0;
      g += data[i + 1] ?? 0;
      b += data[i + 2] ?? 0;
      count++;
    }
    if (count === 0) return [72, 40, 44];
    return [Math.round(r / count), Math.round(g / count), Math.round(b / count)];
  } catch {
    return [72, 40, 44];
  }
}

export async function applyMockDescribeEdit(
  src: string,
  prompt: string,
): Promise<string> {
  const img = await loadImageElement(src);
  const w = img.naturalWidth || 800;
  const h = img.naturalHeight || 800;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return src;
  const kind = getDescribeTransformKind(prompt);

  if (kind === "dark-bg") {
    ctx.filter = "contrast(1.12) saturate(1.06)";
    ctx.drawImage(img, 0, 0, w, h);
    ctx.filter = "none";
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        const r = d[idx] ?? 0;
        const g = d[idx + 1] ?? 0;
        const b = d[idx + 2] ?? 0;
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const distCenter = Math.hypot(x / w - 0.5, y / h - 0.5);
        const isWarmSubject = r - b > 18 && r > 90;
        const isCoolOrNeutralBg = b >= r - 10 || Math.max(r, g, b) - Math.min(r, g, b) < 24;
        if (!isWarmSubject && ((lum > 185 && isCoolOrNeutralBg && distCenter > 0.2) || (lum > 170 && distCenter > 0.42))) {
          const edgeBlend = Math.min(1, Math.max(0, (distCenter - 0.18) * 2.2));
          const factor = Math.max(0.06, 1 - edgeBlend * Math.min(1, (lum - 135) / 85));
          d[idx] = Math.round(r * factor);
          d[idx + 1] = Math.round(g * factor);
          d[idx + 2] = Math.round(b * factor);
        }
      }
    }
    ctx.putImageData(imgData, 0, 0);
    const vignette = ctx.createRadialGradient(w / 2, h / 2, w * 0.24, w / 2, h / 2, w * 0.65);
    vignette.addColorStop(0, "rgba(0,0,0,0)");
    vignette.addColorStop(1, "rgba(5,6,10,0.68)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, w, h);
  } else if (kind === "cool-blue") {
    ctx.filter = "saturate(1.22) hue-rotate(-14deg) contrast(1.05)";
    ctx.drawImage(img, 0, 0, w, h);
    ctx.filter = "none";
    ctx.fillStyle = "rgba(37, 99, 235, 0.16)";
    ctx.fillRect(0, 0, w, h);
  } else if (kind === "monochrome") {
    ctx.filter = "grayscale(1) contrast(1.24) brightness(1.04)";
    ctx.drawImage(img, 0, 0, w, h);
  } else if (kind === "warm-gold") {
    ctx.filter = "sepia(0.28) saturate(1.28) brightness(1.04)";
    ctx.drawImage(img, 0, 0, w, h);
    ctx.filter = "none";
    ctx.fillStyle = "rgba(245, 158, 11, 0.14)";
    ctx.fillRect(0, 0, w, h);
  } else {
    ctx.filter = "contrast(1.12) saturate(1.18) brightness(1.03)";
    ctx.drawImage(img, 0, 0, w, h);
  }
  return canvas.toDataURL("image/png");
}

export async function applyMockStyleEdit(
  src: string,
  presetId: StylePreset["id"],
): Promise<string> {
  const img = await loadImageElement(src);
  const w = img.naturalWidth || 800;
  const h = img.naturalHeight || 800;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return src;

  if (presetId === "retro-chunky") {
    ctx.drawImage(img, 0, 0, w, h);
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const lum = 0.299 * (d[i] ?? 0) + 0.587 * (d[i + 1] ?? 0) + 0.114 * (d[i + 2] ?? 0);
      if (lum < 58) {
        d[i] = 18; d[i + 1] = 16; d[i + 2] = 14;
      } else if (lum < 155) {
        d[i] = 250; d[i + 1] = 216; d[i + 2] = 18;
      } else {
        d[i] = 249; d[i + 1] = 115; d[i + 2] = 22;
      }
    }
    ctx.putImageData(imgData, 0, 0);
  } else if (presetId === "inkless-papercraft") {
    ctx.filter = "saturate(1.15) contrast(1.18) brightness(1.06)";
    ctx.drawImage(img, 0, 0, w, h);
    ctx.filter = "none";
    ctx.fillStyle = "rgba(16, 185, 129, 0.12)";
    ctx.fillRect(0, 0, w, h);
  } else if (presetId === "art-toy") {
    ctx.filter = "saturate(1.32) contrast(1.06) brightness(1.08)";
    ctx.drawImage(img, 0, 0, w, h);
    ctx.filter = "none";
    const sheen = ctx.createLinearGradient(0, 0, w, h);
    sheen.addColorStop(0, "rgba(255,255,255,0.22)");
    sheen.addColorStop(0.5, "rgba(56,189,248,0.08)");
    sheen.addColorStop(1, "rgba(15,23,42,0.08)");
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, w, h);
  } else {
    ctx.filter = "sepia(0.52) contrast(1.15) brightness(0.98)";
    ctx.drawImage(img, 0, 0, w, h);
  }
  return canvas.toDataURL("image/png");
}

export async function applyMockResizeEdit(
  src: string,
  ratio: AspectRatioOption,
): Promise<string> {
  const img = await loadImageElement(src);
  const iw = img.naturalWidth || 800;
  const ih = img.naturalHeight || 800;
  const base = 768;
  const targetRatio = ratio.widthRatio / ratio.heightRatio;
  const cw = targetRatio >= 1 ? base : Math.round(base * targetRatio);
  const ch = targetRatio >= 1 ? Math.round(base / targetRatio) : base;
  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d");
  if (!ctx) return src;

  const containScale = Math.min(cw / iw, ch / ih);
  const dw = iw * containScale;
  const dh = ih * containScale;
  const dx = (cw - dw) / 2;
  const dy = (ch - dh) / 2;

  ctx.filter = "blur(42px) saturate(1.04)";
  if (cw > dw + 4) {
    const edgeW = Math.max(8, Math.round(iw * 0.08));
    ctx.drawImage(img, 0, 0, edgeW, ih, -24, -24, dx + 48, ch + 48);
    ctx.drawImage(img, iw - edgeW, 0, edgeW, ih, dx + dw - 24, -24, cw - (dx + dw) + 48, ch + 48);
  }
  if (ch > dh + 4) {
    const edgeH = Math.max(8, Math.round(ih * 0.08));
    ctx.drawImage(img, 0, 0, iw, edgeH, -24, -24, cw + 48, dy + 48);
    ctx.drawImage(img, 0, ih - edgeH, iw, edgeH, -24, dy + dh - 24, cw + 48, ch - (dy + dh) + 48);
  }
  ctx.filter = "none";

  const fgCanvas = document.createElement("canvas");
  fgCanvas.width = cw;
  fgCanvas.height = ch;
  const fgCtx = fgCanvas.getContext("2d");
  if (!fgCtx) {
    ctx.drawImage(img, dx, dy, dw, dh);
    return canvas.toDataURL("image/png");
  }
  fgCtx.drawImage(img, dx, dy, dw, dh);
  if (cw > dw + 4) {
    fgCtx.globalCompositeOperation = "destination-in";
    const hMask = fgCtx.createLinearGradient(dx, 0, dx + dw, 0);
    hMask.addColorStop(0, "rgba(0,0,0,0)");
    hMask.addColorStop(0.14, "rgba(0,0,0,1)");
    hMask.addColorStop(0.86, "rgba(0,0,0,1)");
    hMask.addColorStop(1, "rgba(0,0,0,0)");
    fgCtx.fillStyle = hMask;
    fgCtx.fillRect(0, 0, cw, ch);
  }
  if (ch > dh + 4) {
    fgCtx.globalCompositeOperation = "destination-in";
    const vMask = fgCtx.createLinearGradient(0, dy, 0, dy + dh);
    vMask.addColorStop(0, "rgba(0,0,0,0)");
    vMask.addColorStop(0.14, "rgba(0,0,0,1)");
    vMask.addColorStop(0.86, "rgba(0,0,0,1)");
    vMask.addColorStop(1, "rgba(0,0,0,0)");
    fgCtx.fillStyle = vMask;
    fgCtx.fillRect(0, 0, cw, ch);
  }
  ctx.drawImage(fgCanvas, 0, 0);
  return canvas.toDataURL("image/png");
}

export async function applyMockEraseMask(
  src: string,
  maskCanvas: HTMLCanvasElement,
): Promise<string> {
  const img = await loadImageElement(src);
  const w = img.naturalWidth || 800;
  const h = img.naturalHeight || 800;
  const baseCanvas = document.createElement("canvas");
  baseCanvas.width = w;
  baseCanvas.height = h;
  const baseCtx = baseCanvas.getContext("2d");
  if (!baseCtx) return src;
  baseCtx.drawImage(img, 0, 0, w, h);

  const blurCanvas = document.createElement("canvas");
  blurCanvas.width = w;
  blurCanvas.height = h;
  const blurCtx = blurCanvas.getContext("2d");
  if (!blurCtx) return src;
  blurCtx.filter = "blur(32px) saturate(0.95)";
  blurCtx.drawImage(img, 0, 0, w, h);
  blurCtx.filter = "none";

  const scaledMask = document.createElement("canvas");
  scaledMask.width = w;
  scaledMask.height = h;
  const maskCtx = scaledMask.getContext("2d");
  if (!maskCtx) return src;
  maskCtx.filter = "blur(8px)";
  maskCtx.drawImage(maskCanvas, 0, 0, w, h);
  maskCtx.filter = "none";

  const patchCanvas = document.createElement("canvas");
  patchCanvas.width = w;
  patchCanvas.height = h;
  const patchCtx = patchCanvas.getContext("2d");
  if (!patchCtx) return src;
  patchCtx.drawImage(blurCanvas, 0, 0);
  patchCtx.globalCompositeOperation = "destination-in";
  patchCtx.drawImage(scaledMask, 0, 0);

  baseCtx.drawImage(patchCanvas, 0, 0);
  return baseCanvas.toDataURL("image/png");
}
