"use client";

import { useEffect, useState } from "react";
import { ProcessedImage, downloadImage } from "@/lib/imageProcessor";

interface ImageCompareCanvasProps {
  image: ProcessedImage;
}

interface LightboxProps {
  src: string;
  label: string;
  onClose: () => void;
}

function Lightbox({ src, label, onClose }: LightboxProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative max-w-[90vw] max-h-[90vh] flex flex-col items-center gap-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between w-full px-1">
          <span className="text-xs font-semibold text-white/70 uppercase tracking-wide">
            {label}
          </span>
          <button
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={label}
          className="max-w-[90vw] max-h-[80vh] object-contain rounded-lg shadow-2xl"
        />
        <p className="text-xs text-white/40">ESC 또는 배경 클릭으로 닫기</p>
      </div>
    </div>
  );
}

async function estimateSize(
  url: string,
  format: "png" | "jpeg",
): Promise<number> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = reject;
    el.src = url;
  });
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  canvas.getContext("2d")!.drawImage(img, 0, 0);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(Math.round(blob.size / 1024)) : reject()),
      format === "png" ? "image/png" : "image/jpeg",
      format === "jpeg" ? 0.92 : undefined,
    );
  });
}

export default function ImageCompareCanvas({ image }: ImageCompareCanvasProps) {
  const [downloadFormat, setDownloadFormat] = useState<"png" | "jpeg">("jpeg");
  const [lightbox, setLightbox] = useState<{
    src: string;
    label: string;
  } | null>(null);
  const [asyncEstimatedKB, setAsyncEstimatedKB] = useState<number | null>(null);

  const originalFormat = image.originalFile.type.split("/")[1]?.toLowerCase();
  const skipReencode =
    !image.wasResized &&
    image.convertedFormat?.toLowerCase() === originalFormat &&
    downloadFormat === originalFormat;

  // skipReencode 시엔 실제 파일 크기를 직접 사용, 그 외엔 canvas 재인코딩 추정값 사용
  const estimatedKB = skipReencode ? image.convertedSizeKB : asyncEstimatedKB;

  useEffect(() => {
    if (!image.convertedUrl || skipReencode) return;
    let cancelled = false;
    estimateSize(image.convertedUrl, downloadFormat).then((kb) => {
      if (!cancelled) setAsyncEstimatedKB(kb);
    });
    return () => {
      cancelled = true;
    };
  }, [image.convertedUrl, downloadFormat, skipReencode]);

  const baseName = image.originalFile.name.replace(/\.[^/.]+$/, "");

  const handleDownload = () => {
    if (!image.convertedUrl) return;
    downloadImage(image.convertedUrl, `${baseName}_optimized`, downloadFormat, skipReencode);
  };

  return (
    <>
      {lightbox && (
        <Lightbox
          src={lightbox.src}
          label={lightbox.label}
          onClose={() => setLightbox(null)}
        />
      )}

      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
        {/* Header */}
        <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between gap-2 flex-wrap">
          <p
            className="text-sm font-medium text-gray-700 truncate max-w-xs"
            title={image.originalFile.name}
          >
            {image.originalFile.name}
          </p>
          <div className="flex items-center gap-2">
            {image.status === "processing" && (
              <span className="text-xs text-blue-500 flex items-center gap-1">
                <svg
                  className="animate-spin w-3 h-3"
                  viewBox="0 0 24 24"
                  fill="none"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8v8H4z"
                  />
                </svg>
                처리 중
              </span>
            )}
          </div>
        </div>

        {/* Compare panels */}
        <div className="grid grid-cols-2 divide-x divide-gray-100">
          {/* Original */}
          <div className="p-3 flex flex-col gap-2">
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">
              원본
            </p>
            <div
              className="bg-gray-50 rounded-lg overflow-hidden flex items-center justify-center min-h-40 cursor-zoom-in relative group"
              onClick={() =>
                setLightbox({ src: image.originalUrl, label: "원본" })
              }
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={image.originalUrl}
                alt="original"
                className="max-w-full max-h-64 object-contain"
              />
              <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/20 rounded-lg">
                <div className="bg-white/90 rounded-full p-2 shadow">
                  <svg
                    className="w-4 h-4 text-gray-700"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7"
                    />
                  </svg>
                </div>
              </div>
            </div>
            <div className="text-xs text-gray-500 space-y-0.5">
              <div className="flex justify-between">
                <span>크기</span>
                <span className="font-medium text-gray-700">
                  {image.originalWidth} × {image.originalHeight}px
                </span>
              </div>
              <div className="flex justify-between">
                <span>용량</span>
                <span className="font-medium text-gray-700">
                  {image.originalSizeKB} KB
                </span>
              </div>
              <div className="flex justify-between">
                <span>포맷</span>
                <span className="font-medium text-gray-700">
                  {image.originalFile.type.split("/")[1]?.toUpperCase() ?? "—"}
                </span>
              </div>
            </div>
          </div>

          {/* Converted */}
          <div className="p-3 flex flex-col gap-2">
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">
              변환됨
            </p>
            <div
              className={`bg-gray-50 rounded-lg overflow-hidden flex items-center justify-center min-h-40 relative group ${image.convertedUrl ? "cursor-zoom-in" : image.status === "error" ? "border border-red-200 bg-red-50" : ""}`}
              onClick={() => {
                if (image.convertedUrl)
                  setLightbox({ src: image.convertedUrl, label: "변환됨" });
              }}
            >
              {image.status === "error" ? (
                <div className="p-4 flex flex-col items-center gap-2 text-center">
                  <svg
                    className="w-8 h-8 text-red-400"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.5}
                      d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126z"
                    />
                  </svg>
                  <p className="text-xs text-red-500 leading-relaxed">
                    {image.errorMessage ?? "오류 발생"}
                  </p>
                </div>
              ) : image.convertedUrl ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={image.convertedUrl}
                    alt="converted"
                    className="max-w-full max-h-64 object-contain"
                  />
                  <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/20 rounded-lg">
                    <div className="bg-white/90 rounded-full p-2 shadow">
                      <svg
                        className="w-4 h-4 text-gray-700"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7"
                        />
                      </svg>
                    </div>
                  </div>
                </>
              ) : (
                <div className="text-xs text-gray-400 p-4 text-center">
                  {image.status === "processing" ? "변환 중..." : "대기 중"}
                </div>
              )}
            </div>
            {image.convertedUrl && (
              <div className="text-xs text-gray-500 space-y-0.5">
                <div className="flex justify-between">
                  <span>크기</span>
                  <span className="font-medium text-gray-700">
                    {image.convertedWidth} × {image.convertedHeight}px
                    {image.wasResized && (
                      <span className="ml-1 text-orange-400">(리사이징됨)</span>
                    )}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>용량</span>
                  <span className="font-medium text-gray-700">
                    {image.convertedSizeKB} KB
                    {image.originalSizeKB &&
                      image.convertedSizeKB &&
                      (() => {
                        const diff = Math.round(
                          (1 - image.convertedSizeKB / image.originalSizeKB) *
                            100,
                        );
                        if (diff === 0) return null;
                        return diff > 0 ? (
                          <span className="ml-1 text-green-500">
                            ({diff}% 감소)
                          </span>
                        ) : (
                          <span className="ml-1 text-red-400">
                            (+{Math.abs(diff)}% 증가)
                          </span>
                        );
                      })()}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>포맷</span>
                  <span className="font-medium text-gray-700">
                    {image.convertedFormat ?? "—"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>품질</span>
                  <span className="font-medium text-gray-700">
                    {image.finalQuality}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Download bar */}
        {image.convertedUrl && (
          <div className="px-4 py-3 border-t border-gray-100 flex items-center gap-3 flex-wrap">
            <span className="text-xs text-gray-500">다운로드 형식</span>
            <div className="flex rounded-lg overflow-hidden border border-gray-300">
              {(["jpeg", "png"] as const).map((fmt) => (
                <button
                  key={fmt}
                  onClick={() => setDownloadFormat(fmt)}
                  className={`px-3 py-1.5 text-xs font-medium transition-colors ${
                    downloadFormat === fmt
                      ? "bg-blue-600 text-white"
                      : "bg-white text-gray-600 hover:bg-gray-50"
                  }`}
                >
                  {fmt.toUpperCase()}
                </button>
              ))}
            </div>
            {estimatedKB !== null && (
              <span className="text-xs text-gray-400">
                예상 용량 (약){" "}
                <span className="font-medium text-gray-600">
                  {estimatedKB} KB
                </span>
              </span>
            )}
            <button
              onClick={handleDownload}
              className="ml-auto px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-colors flex items-center gap-1"
            >
              <svg
                className="w-3.5 h-3.5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                />
              </svg>
              다운로드
            </button>
          </div>
        )}
      </div>
    </>
  );
}
