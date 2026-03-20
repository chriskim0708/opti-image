export interface ImageSettings {
  maxFileSizeKB: number;
  maxDimension: number;
  maxQuality: number;
  maxFileCount: number;
}

export interface ProcessedImage {
  id: string;
  originalFile: File;
  originalUrl: string;
  originalSizeKB: number;
  originalWidth: number;
  originalHeight: number;
  convertedUrl: string | null;
  convertedSizeKB: number | null;
  convertedWidth: number | null;
  convertedHeight: number | null;
  convertedFormat: string | null;
  finalQuality: number;
  wasResized: boolean;
  status: "pending" | "processing" | "done" | "error";
  errorMessage?: string;
}

export const DEFAULT_SETTINGS: ImageSettings = {
  maxFileSizeKB: 1000,
  maxDimension: 1920,
  maxQuality: 0.9,
  maxFileCount: 5,
};

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function getResizeDimensions(
  width: number,
  height: number,
  maxDimension: number,
): { width: number; height: number; resized: boolean } {
  const longest = Math.max(width, height);
  if (longest <= maxDimension) {
    return { width, height, resized: false };
  }
  const ratio = maxDimension / longest;
  return {
    width: Math.round(width * ratio),
    height: Math.round(height * ratio),
    resized: true,
  };
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Canvas toBlob failed"));
      },
      mimeType,
      quality,
    );
  });
}

export async function processImage(
  file: File,
  settings: ImageSettings,
): Promise<{
  convertedUrl: string;
  sizeKB: number;
  width: number;
  height: number;
  quality: number;
  wasResized: boolean;
  format: string;
}> {
  const originalUrl = URL.createObjectURL(file);
  const img = await loadImage(originalUrl);
  URL.revokeObjectURL(originalUrl);

  const { width, height, resized } = getResizeDimensions(
    img.naturalWidth,
    img.naturalHeight,
    settings.maxDimension,
  );

  const maxSizeBytes = settings.maxFileSizeKB * 1024;

  // 리사이징도 불필요하고 용량도 이미 충족하면 변환 없이 원본 반환
  if (!resized && file.size <= maxSizeBytes) {
    const originalUrl = URL.createObjectURL(file);
    return {
      convertedUrl: originalUrl,
      sizeKB: Math.round(file.size / 1024),
      width,
      height,
      quality: 1.0,
      wasResized: false,
      format: file.type.split("/")[1]?.toUpperCase() ?? "ORIGINAL",
    };
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, 0, 0, width, height);

  const minQuality = settings.maxQuality;
  // PNG doesn't support quality, use jpeg for compression loop
  const compressMime = "image/jpeg";

  let quality = 1.0;
  let blob = await canvasToBlob(canvas, compressMime, quality);

  while (blob.size > maxSizeBytes && quality > minQuality) {
    quality = Math.round((quality - 0.1) * 10) / 10;
    blob = await canvasToBlob(canvas, compressMime, quality);
  }

  if (blob.size > maxSizeBytes) {
    throw new Error(
      `설정된 최소 품질(${minQuality})까지 낮춰도 목표 용량(${settings.maxFileSizeKB}KB)을 초과합니다. (현재 ${Math.round(blob.size / 1024)}KB)`
    );
  }

  const convertedUrl = URL.createObjectURL(blob);
  return {
    convertedUrl,
    sizeKB: Math.round(blob.size / 1024),
    width,
    height,
    quality,
    wasResized: resized,
    format: "JPEG",
  };
}

export async function downloadImage(
  url: string,
  filename: string,
  format: "png" | "jpeg",
  skipReencode = false,
): Promise<void> {
  // 변환이 없었고 동일 포맷으로 다운로드하는 경우 canvas 재인코딩 없이 직접 다운로드
  if (skipReencode) {
    const a = document.createElement("a");
    a.href = url;
    a.download = `${filename}.${format}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return;
  }

  const img = await loadImage(url);
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, 0, 0);

  const mimeType = format === "png" ? "image/png" : "image/jpeg";
  const quality = format === "jpeg" ? 0.92 : undefined;

  const blob = await canvasToBlob(canvas, mimeType, quality ?? 1);
  const blobUrl = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = blobUrl;
  a.download = `${filename}.${format}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(blobUrl);
}
