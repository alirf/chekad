"use client";

import { useEffect, useState } from "react";

export type MediaPickerAsset = {
  id: number;
  url: string;
  preview_url: string;
  display_name: string;
  mime_type: string;
  size_bytes: number;
  width: number;
  height: number;
  alt_text?: string | null;
  is_decorative: boolean;
  status: "draft" | "published";
};

type Props = {
  onSelect: (asset: MediaPickerAsset) => void;
  currentUrl?: string | null;
};

function sizeLabel(value: number) {
  return value >= 1024 * 1024 ? (value / 1024 / 1024).toFixed(2) + " MB" : Math.ceil(value / 1024) + " KB";
}

export function MediaAssetPicker({ onSelect, currentUrl }: Props) {
  const [assets, setAssets] = useState<MediaPickerAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedId, setSelectedId] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/content/admin/media", { credentials: "same-origin", cache: "no-store" })
      .then(async (response) => {
        const data = await response.json().catch(() => []);
        if (!response.ok || !Array.isArray(data)) throw new Error("دریافت کتابخانه رسانه ممکن نیست.");
        if (active) setAssets(data as MediaPickerAsset[]);
      })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : "خطای ارتباط"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  function selectAsset(value: string) {
    setSelectedId(value);
    const asset = assets.find((item) => item.id === Number(value));
    if (asset) onSelect(asset);
    setSelectedId("");
  }

  return (
    <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
      <label className="block text-xs font-semibold text-slate-700">
        انتخاب از کتابخانه رسانه
        <select value={selectedId} onChange={(event) => selectAsset(event.target.value)} disabled={loading || assets.length === 0} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 disabled:bg-slate-100">
          <option value="">{loading ? "در حال دریافت رسانه‌ها…" : "یک رسانه موجود انتخاب کنید"}</option>
          {assets.map((asset) => <option key={asset.id} value={asset.id}>{asset.display_name} · {asset.width}×{asset.height} · {asset.status === "published" ? "عمومی" : "پیش‌نویس"}</option>)}
        </select>
      </label>
      {error ? <p role="status" className="mt-2 text-[11px] text-amber-700">{error}</p> : null}
      {!loading && !error && assets.length === 0 ? <p className="mt-2 text-[11px] text-slate-500">رسانه‌ای در کتابخانه ثبت نشده است.</p> : null}
      {currentUrl ? <p className="mt-2 break-all text-[10px] text-slate-500" dir="ltr">انتخاب فعلی: {assets.find((item) => item.url === currentUrl)?.display_name || "تصویر خارجی یا رسانه قدیمی"}</p> : null}
      {assets.find((item) => item.url === currentUrl) ? <p className="mt-1 text-[10px] text-slate-500">{sizeLabel(assets.find((item) => item.url === currentUrl)!.size_bytes)} · نسخه‌های Responsive در زمان نمایش خودکار انتخاب می‌شوند.</p> : null}
    </div>
  );
}
