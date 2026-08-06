"use client";

import { useRef, useState } from "react";
import SettingsPanel from "@/components/SettingsPanel";
import ImageCompareCanvas from "@/components/ImageCompareCanvas";
import {
  DEFAULT_SETTINGS,
  ImageSettings,
  ProcessedImage,
  processImage,
} from "@/lib/imageProcessor";

let idCounter = 0;

export default function Home() {
  const [settings, setSettings] = useState<ImageSettings>(DEFAULT_SETTINGS);
  const [images, setImages] = useState<ProcessedImage[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imagesRef = useRef<ProcessedImage[]>([]);
  imagesRef.current = images;

  const patchImage = (id: string, patch: Partial<ProcessedImage>) => {
    setImages((prev) => prev.map((img) => (img.id === id ? { ...img, ...patch } : img)));
  };

  const handleFiles = async (files: FileList | File[], currentSettings: ImageSettings) => {
    const fileArr = Array.from(files).filter((f) => f.type.startsWith("image/"));
    if (fileArr.length === 0) return;

    const currentCount = imagesRef.current.length;
    const slots = currentSettings.maxFileCount - currentCount;
    if (slots <= 0) {
      alert(`최대 ${currentSettings.maxFileCount}개까지 업로드할 수 있습니다.`);
      return;
    }

    const toProcess = fileArr.slice(0, slots);

    // Build initial ProcessedImage list
    const newImages: ProcessedImage[] = await Promise.all(
      toProcess.map(async (file) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        await new Promise<void>((res) => { img.onload = () => res(); img.src = url; });
        return {
          id: String(++idCounter),
          originalFile: file,
          originalUrl: url,
          originalSizeKB: Math.round(file.size / 1024),
          originalWidth: img.naturalWidth,
          originalHeight: img.naturalHeight,
          convertedUrl: null,
          convertedSizeKB: null,
          convertedWidth: null,
          convertedHeight: null,
          convertedFormat: null,
          finalQuality: currentSettings.minQuality,
          wasResized: false,
          settings: currentSettings,
          status: "pending" as const,
        };
      })
    );

    setImages((prev) => [...prev, ...newImages]);

    // Process each sequentially
    for (const ni of newImages) {
      patchImage(ni.id, { status: "processing" });
      try {
        const result = await processImage(ni.originalFile, currentSettings);
        patchImage(ni.id, {
          status: "done",
          convertedUrl: result.convertedUrl,
          convertedSizeKB: result.sizeKB,
          convertedWidth: result.width,
          convertedHeight: result.height,
          convertedFormat: result.format,
          finalQuality: result.quality,
          wasResized: result.wasResized,
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : "처리 중 오류가 발생했습니다.";
        patchImage(ni.id, { status: "error", errorMessage: message });
      }
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) handleFiles(e.target.files, settings);
    e.target.value = "";
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    handleFiles(e.dataTransfer.files, settings);
  };

  const handleRemove = (id: string) => {
    setImages((prev) => {
      const img = prev.find((i) => i.id === id);
      if (img) {
        URL.revokeObjectURL(img.originalUrl);
        if (img.convertedUrl) URL.revokeObjectURL(img.convertedUrl);
      }
      return prev.filter((i) => i.id !== id);
    });
  };

  const handleClearAll = () => {
    setImages((prev) => {
      prev.forEach((img) => {
        URL.revokeObjectURL(img.originalUrl);
        if (img.convertedUrl) URL.revokeObjectURL(img.convertedUrl);
      });
      return [];
    });
  };

  return (
    <main className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center gap-3">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
            <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
          <div>
            <h1 className="text-lg font-bold text-gray-900">Image Optimizer</h1>
            <p className="text-xs text-gray-500">이미지 최적화 및 비교 도구</p>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 py-6 space-y-5">
        {/* Settings */}
        <SettingsPanel settings={settings} onChange={setSettings} />

        {/* Upload area */}
        <div
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`border-2 border-dashed rounded-xl p-10 text-center transition-colors cursor-pointer ${
            isDragging
              ? "border-blue-400 bg-blue-50"
              : "border-gray-300 bg-white hover:border-blue-300 hover:bg-blue-50/30"
          }`}
          onClick={() => fileInputRef.current?.click()}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={handleInputChange}
          />
          <svg className="w-10 h-10 mx-auto text-gray-400 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
              d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
          </svg>
          <p className="text-sm font-medium text-gray-700">클릭하거나 드래그하여 이미지 업로드</p>
          <p className="text-xs text-gray-400 mt-1">
            최대 {settings.maxFileCount}개 · PNG, JPEG, WebP 등 지원
          </p>
          {images.length > 0 && (
            <p className="text-xs text-blue-500 mt-1">
              현재 {images.length}개 업로드됨 (추가 {settings.maxFileCount - images.length}개 가능)
            </p>
          )}
        </div>

        {/* Image list */}
        {images.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-gray-700">
                이미지 목록 ({images.length}개)
              </h2>
              <button
                onClick={handleClearAll}
                className="text-xs text-red-500 hover:text-red-600 font-medium"
              >
                전체 삭제
              </button>
            </div>
            <div className="space-y-4">
              {images.map((img) => (
                <div key={img.id} className="relative">
                  <button
                    onClick={() => handleRemove(img.id)}
                    className="absolute top-3 right-3 z-10 w-6 h-6 rounded-full bg-white border border-gray-200 shadow-sm flex items-center justify-center text-gray-400 hover:text-red-500 hover:border-red-300 transition-colors"
                    title="삭제"
                  >
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                  <ImageCompareCanvas image={img} />
                </div>
              ))}
            </div>
          </div>
        )}

        {images.length === 0 && (
          <div className="text-center py-8 text-gray-400 text-sm">
            이미지를 업로드하면 여기에 비교 화면이 표시됩니다.
          </div>
        )}
      </div>
    </main>
  );
}
