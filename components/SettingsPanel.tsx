"use client";

import { ImageSettings } from "@/lib/imageProcessor";

interface SettingsPanelProps {
  settings: ImageSettings;
  onChange: (settings: ImageSettings) => void;
}

export default function SettingsPanel({
  settings,
  onChange,
}: SettingsPanelProps) {
  const update = (key: keyof ImageSettings, value: number) => {
    onChange({ ...settings, [key]: value });
  };

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
      <h2 className="text-base font-semibold text-gray-800 mb-4">변환 설정</h2>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-gray-500 uppercase tracking-wide">
            최대 파일 수 (개)
          </label>
          <input
            type="number"
            min={1}
            max={50}
            value={settings.maxFileCount || ""}
            onChange={(e) => update("maxFileCount", Number(e.target.value))}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-gray-500 uppercase tracking-wide">
            최대 용량 (KB)
          </label>
          <input
            type="number"
            min={10}
            max={102400}
            value={settings.maxFileSizeKB || ""}
            onChange={(e) => update("maxFileSizeKB", Number(e.target.value))}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-gray-500 uppercase tracking-wide">
            최대 크기 (긴 변 px)
          </label>
          <input
            type="number"
            min={100}
            max={10000}
            value={settings.maxDimension || ""}
            onChange={(e) => update("maxDimension", Number(e.target.value))}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label
            className="text-xs font-medium text-gray-500 uppercase tracking-wide"
            title="목표 용량을 맞추려 품질을 낮출 때의 하한값입니다."
          >
            최소 품질 (0.1 ~ 1.0)
          </label>
          <div className="flex items-center gap-2">
            <button
              onClick={() =>
                update(
                  "minQuality",
                  Math.max(
                    0.1,
                    Math.round((settings.minQuality - 0.1) * 10) / 10,
                  ),
                )
              }
              className="w-8 h-9 flex items-center justify-center border border-gray-300 rounded-lg text-gray-600 hover:bg-gray-50 text-sm font-bold"
            >
              −
            </button>
            <input
              type="number"
              min={0.1}
              max={1.0}
              step={0.1}
              value={settings.minQuality}
              onChange={(e) => {
                const v = Math.round(parseFloat(e.target.value) * 10) / 10;
                if (v >= 0.1 && v <= 1.0) update("minQuality", v);
              }}
              className="border border-gray-300 rounded-lg px-2 py-2 text-sm text-center text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 w-16"
            />
            <button
              onClick={() =>
                update(
                  "minQuality",
                  Math.min(
                    1.0,
                    Math.round((settings.minQuality + 0.1) * 10) / 10,
                  ),
                )
              }
              className="w-8 h-9 flex items-center justify-center border border-gray-300 rounded-lg text-gray-600 hover:bg-gray-50 text-sm font-bold"
            >
              +
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
