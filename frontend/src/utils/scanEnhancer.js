/**
 * scanEnhancer.js
 * HTML5 Canvas enhancement pipeline for medical prescriptions:
 * 1. Upscale low-res images (min 1400px short edge, max 2400px long edge).
 * 2. Level uneven phone lighting and shadows via a downsampled background illumination pass.
 * 3. Percentile contrast stretching (2nd to 98th percentile).
 * 4. Light 3x3 sharpening convolution to crisp up faint pen strokes.
 * 5. Optimal Otsu threshold binarization for Tesseract OCR.
 */

/**
 * Normalizes crop rectangle against the source image natural dimensions
 */
export function normalizeCropRect(cropRect, naturalWidth, naturalHeight) {
  if (!cropRect) {
    return { x: 0, y: 0, width: naturalWidth, height: naturalHeight };
  }

  let { x, y, width, height } = cropRect;

  // If crop coordinates are relative (0 to 1)
  if (width <= 1 && height <= 1) {
    x = Math.round(x * naturalWidth);
    y = Math.round(y * naturalHeight);
    width = Math.round(width * naturalWidth);
    height = Math.round(height * naturalHeight);
  }

  // Bound within image
  x = Math.max(0, Math.min(naturalWidth - 10, Math.round(x)));
  y = Math.max(0, Math.min(naturalHeight - 10, Math.round(y)));
  width = Math.max(10, Math.min(naturalWidth - x, Math.round(width)));
  height = Math.max(10, Math.min(naturalHeight - y, Math.round(height)));

  return { x, y, width, height };
}

/**
 * Main enhancement pipeline running client-side on HTML5 Canvas
 *
 * @param {HTMLImageElement|HTMLCanvasElement} sourceImage - Loaded image element
 * @param {Object} [cropRect] - Optional { x, y, width, height } selection
 * @returns {Promise<Object>} Processed URLs and canvas handles
 */
export async function enhanceScan(sourceImage, cropRect = null) {
  if (!sourceImage) {
    throw new Error("No source image provided to enhanceScan.");
  }

  const naturalWidth = sourceImage.naturalWidth || sourceImage.width;
  const naturalHeight = sourceImage.naturalHeight || sourceImage.height;

  const crop = normalizeCropRect(cropRect, naturalWidth, naturalHeight);

  // 1. Calculate resolution scaling: min short edge 1400px, max long edge 2400px
  const minShortEdge = 1400;
  const maxLongEdge = 2400;

  const shortEdge = Math.min(crop.width, crop.height);
  const longEdge = Math.max(crop.width, crop.height);

  let scale = 1;
  if (shortEdge < minShortEdge) {
    scale = minShortEdge / shortEdge;
  }
  if (longEdge * scale > maxLongEdge) {
    scale = maxLongEdge / longEdge;
  }

  const targetW = Math.max(100, Math.round(crop.width * scale));
  const targetH = Math.max(100, Math.round(crop.height * scale));

  // 2. Draw source / crop onto standard canvas
  const origCanvas = document.createElement("canvas");
  origCanvas.width = targetW;
  origCanvas.height = targetH;
  const origCtx = origCanvas.getContext("2d", { willReadFrequently: true });
  origCtx.imageSmoothingEnabled = true;
  origCtx.imageSmoothingQuality = "high";
  origCtx.drawImage(
    sourceImage,
    crop.x,
    crop.y,
    crop.width,
    crop.height,
    0,
    0,
    targetW,
    targetH
  );

  const origData = origCtx.getImageData(0, 0, targetW, targetH);
  const numPixels = targetW * targetH;

  // 3. Downsampled background illumination pass to level shadows
  const dsW = 48;
  const dsH = 48;
  const dsCanvas = document.createElement("canvas");
  dsCanvas.width = dsW;
  dsCanvas.height = dsH;
  const dsCtx = dsCanvas.getContext("2d");
  dsCtx.imageSmoothingEnabled = true;
  dsCtx.imageSmoothingQuality = "medium";
  dsCtx.drawImage(origCanvas, 0, 0, dsW, dsH);

  // Bilinear interpolation back to full size generates smooth lighting field
  const bgCanvas = document.createElement("canvas");
  bgCanvas.width = targetW;
  bgCanvas.height = targetH;
  const bgCtx = bgCanvas.getContext("2d", { willReadFrequently: true });
  bgCtx.imageSmoothingEnabled = true;
  bgCtx.imageSmoothingQuality = "high";
  bgCtx.drawImage(dsCanvas, 0, 0, targetW, targetH);
  const bgData = bgCtx.getImageData(0, 0, targetW, targetH);

  const d = origData.data;
  const bg = bgData.data;
  const leveledLuminance = new Float32Array(numPixels);
  const targetPaperLum = 230;

  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    const bgLum = 0.299 * bg[i] + 0.587 * bg[i + 1] + 0.114 * bg[i + 2];
    const leveled = (lum / Math.max(bgLum, 25)) * targetPaperLum;
    leveledLuminance[p] = Math.min(255, Math.max(0, leveled));
  }

  // 4. Percentile contrast stretching (2nd to 98th percentile)
  const hist = new Int32Array(256);
  for (let p = 0; p < numPixels; p++) {
    const bin = Math.min(255, Math.max(0, Math.round(leveledLuminance[p])));
    hist[bin]++;
  }

  const p2Count = numPixels * 0.02;
  const p98Count = numPixels * 0.98;

  let cum = 0;
  let pMin = 0;
  let pMax = 255;

  for (let i = 0; i < 256; i++) {
    cum += hist[i];
    if (pMin === 0 && cum >= p2Count) {
      pMin = i;
    }
    if (cum >= p98Count) {
      pMax = i;
      break;
    }
  }

  const range = Math.max(1, pMax - pMin);
  const stretchedLuminance = new Float32Array(numPixels);
  for (let p = 0; p < numPixels; p++) {
    const v = ((leveledLuminance[p] - pMin) / range) * 255;
    stretchedLuminance[p] = Math.min(255, Math.max(0, v));
  }

  // 5. Light 3x3 sharpening convolution
  // Kernel: [0, -0.25, 0; -0.25, 2.0, -0.25; 0, -0.25, 0]
  const enhancedLuminance = new Uint8ClampedArray(numPixels);
  for (let y = 0; y < targetH; y++) {
    const yOffset = y * targetW;
    const yPrev = Math.max(0, y - 1) * targetW;
    const yNext = Math.min(targetH - 1, y + 1) * targetW;

    for (let x = 0; x < targetW; x++) {
      const xPrev = Math.max(0, x - 1);
      const xNext = Math.min(targetW - 1, x + 1);
      const p = yOffset + x;

      const center = stretchedLuminance[p];
      const up = stretchedLuminance[yPrev + x];
      const down = stretchedLuminance[yNext + x];
      const left = stretchedLuminance[yOffset + xPrev];
      const right = stretchedLuminance[yOffset + xNext];

      const sharp = 2.0 * center - 0.25 * (up + down + left + right);
      enhancedLuminance[p] = Math.min(255, Math.max(0, Math.round(sharp)));
    }
  }

  // Render Enhanced Canvas
  const enhancedCanvas = document.createElement("canvas");
  enhancedCanvas.width = targetW;
  enhancedCanvas.height = targetH;
  const enhCtx = enhancedCanvas.getContext("2d");
  const enhImgData = enhCtx.createImageData(targetW, targetH);
  const ed = enhImgData.data;
  for (let p = 0, i = 0; p < numPixels; p++, i += 4) {
    const val = enhancedLuminance[p];
    ed[i] = val;
    ed[i + 1] = val;
    ed[i + 2] = val;
    ed[i + 3] = 255;
  }
  enhCtx.putImageData(enhImgData, 0, 0);

  // 6. Otsu's optimal threshold binarization
  const enhHist = new Int32Array(256);
  for (let p = 0; p < numPixels; p++) {
    enhHist[enhancedLuminance[p]]++;
  }

  let totalSum = 0;
  for (let i = 0; i < 256; i++) totalSum += i * enhHist[i];

  let sumB = 0;
  let wB = 0;
  let varMax = 0;
  let otsuThreshold = 128;

  for (let t = 0; t < 256; t++) {
    wB += enhHist[t];
    if (wB === 0) continue;
    const wF = numPixels - wB;
    if (wF === 0) break;

    sumB += t * enhHist[t];
    const mB = sumB / wB;
    const mF = (totalSum - sumB) / wF;
    const varBetween = wB * wF * (mB - mF) * (mB - mF);
    if (varBetween > varMax) {
      varMax = varBetween;
      otsuThreshold = t;
    }
  }
  // Clamp threshold between 90 and 160 to prevent over-darkening or washing out
  const clampedThreshold = Math.min(160, Math.max(90, otsuThreshold));

  // Render Binarized Canvas
  const binarizedCanvas = document.createElement("canvas");
  binarizedCanvas.width = targetW;
  binarizedCanvas.height = targetH;
  const binCtx = binarizedCanvas.getContext("2d");
  const binImgData = binCtx.createImageData(targetW, targetH);
  const bd = binImgData.data;

  for (let p = 0, i = 0; p < numPixels; p++, i += 4) {
    const bit = enhancedLuminance[p] < clampedThreshold ? 0 : 255;
    bd[i] = bit;
    bd[i + 1] = bit;
    bd[i + 2] = bit;
    bd[i + 3] = 255;
  }
  binCtx.putImageData(binImgData, 0, 0);

  // Render Softer Adaptive Canvas specifically for cursive handwriting stroke continuity
  // Slightly higher threshold (more ink pixels) connects thin loops and faint ballpoint ascenders
  const softThreshold = Math.min(175, Math.max(105, clampedThreshold + 18));
  const softCanvas = document.createElement("canvas");
  softCanvas.width = targetW;
  softCanvas.height = targetH;
  const softCtx = softCanvas.getContext("2d");
  const softImgData = softCtx.createImageData(targetW, targetH);
  const sd = softImgData.data;

  for (let p = 0, i = 0; p < numPixels; p++, i += 4) {
    const bit = enhancedLuminance[p] < softThreshold ? 0 : 255;
    sd[i] = bit;
    sd[i + 1] = bit;
    sd[i + 2] = bit;
    sd[i + 3] = 255;
  }
  softCtx.putImageData(softImgData, 0, 0);

  return {
    originalUrl: origCanvas.toDataURL("image/jpeg", 0.92),
    enhancedUrl: enhancedCanvas.toDataURL("image/png"),
    binarizedUrl: binarizedCanvas.toDataURL("image/png"),
    softHandwritingUrl: softCanvas.toDataURL("image/png"),
    width: targetW,
    height: targetH,
    canvas: enhancedCanvas,
    binarizedCanvas,
    softCanvas,
    threshold: clampedThreshold
  };
}
