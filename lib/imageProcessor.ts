export interface ImageSettings {
  maxFileSizeKB: number;
  maxDimension: number;
  /** 목표 용량을 맞추려 품질을 낮출 때의 하한. 이 값 아래로는 내리지 않는다. */
  minQuality: number;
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
  /** 이 이미지를 처리한 시점의 설정. 다운로드 재인코딩도 같은 기준을 따른다. */
  settings: ImageSettings;
  status: "pending" | "processing" | "done" | "error";
  errorMessage?: string;
}

export const DEFAULT_SETTINGS: ImageSettings = {
  maxFileSizeKB: 1000,
  maxDimension: 1920,
  minQuality: 0.9,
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

// 품질을 1.0부터 0.1씩 낮춰가며 목표 용량 이하를 찾는다.
// 하한까지 낮춰도 목표를 못 맞추면 하한 품질 결과를 그대로 반환한다(판단은 호출부 몫).
async function compressToTarget(
  canvas: HTMLCanvasElement,
  maxSizeBytes: number,
  minQuality: number,
): Promise<{ blob: Blob; quality: number }> {
  let quality = 1.0;
  let blob = await canvasToBlob(canvas, "image/jpeg", quality);

  while (blob.size > maxSizeBytes && quality > minQuality) {
    quality = Math.round((quality - 0.1) * 10) / 10;
    blob = await canvasToBlob(canvas, "image/jpeg", quality);
  }

  return { blob, quality };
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

  // PNG doesn't support quality, use jpeg for compression loop
  const { blob, quality } = await compressToTarget(
    canvas,
    maxSizeBytes,
    settings.minQuality,
  );

  if (blob.size > maxSizeBytes) {
    throw new Error(
      `설정된 최소 품질(${settings.minQuality})까지 낮춰도 목표 용량(${settings.maxFileSizeKB}KB)을 초과합니다. (현재 ${Math.round(blob.size / 1024)}KB)`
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

/**
 * 변환 결과를 요청한 포맷으로 다시 인코딩한다.
 * JPEG는 변환 때와 같은 규칙(목표 용량 + 품질 하한)을 적용하므로
 * 예상 용량과 실제 다운로드 결과가 어긋나지 않는다.
 */
export async function encodeForDownload(
  url: string,
  format: "png" | "jpeg",
  settings: ImageSettings,
): Promise<Blob> {
  const img = await loadImage(url);
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  canvas.getContext("2d")!.drawImage(img, 0, 0);

  // PNG는 무손실이라 품질 개념이 없다
  if (format === "png") {
    return canvasToBlob(canvas, "image/png", 1);
  }

  const { blob } = await compressToTarget(
    canvas,
    settings.maxFileSizeKB * 1024,
    settings.minQuality,
  );
  return blob;
}

export async function downloadImage(
  url: string,
  filename: string,
  format: "png" | "jpeg",
  settings: ImageSettings,
  skipReencode = false,
): Promise<void> {
  // 변환 결과가 이미 요청한 포맷인 경우 canvas 재인코딩 없이 직접 다운로드
  if (skipReencode) {
    const a = document.createElement("a");
    a.href = url;
    a.download = `${filename}.${format}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return;
  }

  const blob = await encodeForDownload(url, format, settings);
  const blobUrl = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = blobUrl;
  a.download = `${filename}.${format}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(blobUrl);
}
