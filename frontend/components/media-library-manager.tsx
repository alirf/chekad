"use client";

import { useCallback, useEffect, useState } from "react";

type MediaVariant = { url: string; mime_type: string; width: number; height: number; size_bytes: number };
type MediaReference = { owner_type: string; owner_id: string; purpose: string; alt_text?: string | null; caption?: string | null; is_decorative: boolean; is_public: boolean; sort_order: number };
type MediaAsset = {
  id: number; url: string; preview_url: string; original_filename: string; display_name: string;
  mime_type: string; size_bytes: number; width: number; height: number; alt_text?: string | null;
  caption?: string | null; is_decorative: boolean; focal_x: number; focal_y: number;
  status: "draft" | "published"; created_at?: string | null; variants: MediaVariant[]; references: MediaReference[];
};

function bytesLabel(value: number) {
  return value >= 1024 * 1024 ? `${(value / 1024 / 1024).toFixed(2)} MB` : `${Math.ceil(value / 1024)} KB`;
}

export function MediaLibraryManager() {
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [altText, setAltText] = useState("");
  const [caption, setCaption] = useState("");
  const [decorative, setDecorative] = useState(false);
  const [focalX, setFocalX] = useState(50);
  const [focalY, setFocalY] = useState(50);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    const response = await fetch("/api/content/admin/media", { credentials: "same-origin", cache: "no-store" });
    const data = await response.json().catch(() => []);
    if (!response.ok || !Array.isArray(data)) {
      throw new Error(typeof data.detail === "string" ? data.detail : "دریافت کتابخانه رسانه ناموفق بود.");
    }
    setAssets(data as MediaAsset[]);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/content/admin/media", { credentials: "same-origin", cache: "no-store" })
      .then(async (response) => {
        const data = await response.json().catch(() => []);
        if (!response.ok || !Array.isArray(data)) throw new Error(typeof data.detail === "string" ? data.detail : "دریافت کتابخانه رسانه ناموفق بود.");
        if (active) setAssets(data as MediaAsset[]);
      })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : "خطای ارتباط"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const asset = assets.find((item) => item.id === selected) || null;
  const requiresDefaultAlt = Boolean(asset?.references.some(
    (reference) => reference.is_public && !reference.is_decorative && !(reference.alt_text || "").trim(),
  ));
  const previewAlt = decorative ? "" : altText.trim() || asset?.references.find(
    (reference) => reference.is_public && !reference.is_decorative && reference.alt_text?.trim(),
  )?.alt_text || "";

  function choose(item: MediaAsset) {
    setSelected(item.id);
    setDisplayName(item.display_name);
    setAltText(item.alt_text || "");
    setCaption(item.caption || "");
    setDecorative(item.is_decorative);
    setFocalX(Math.round((item.focal_x ?? 0.5) * 100));
    setFocalY(Math.round((item.focal_y ?? 0.5) * 100));
    setError("");
    setNotice("");
  }

  async function save() {
    if (!asset) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/content/admin/media/${asset.id}`, {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          display_name: displayName.trim(),
          alt_text: decorative ? null : altText.trim() || null,
          caption: caption.trim() || null,
          is_decorative: decorative,
          focal_x: focalX / 100,
          focal_y: focalY / 100,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(typeof data.detail === "string" ? data.detail : "ذخیره مشخصات رسانه ناموفق بود.");
      await load();
      setNotice("پیش‌فرض‌های رسانه ذخیره شد؛ Alt و زیرنویس اختصاصی هر محتوا حفظ شدند.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "خطای ارتباط");
    } finally { setBusy(false); }
  }

  async function remove() {
    if (!asset || !window.confirm(`رسانه «${asset.display_name}» حذف شود؟`)) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/content/admin/media/${asset.id}`, {
        method: "DELETE", credentials: "same-origin",
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(typeof data.detail === "string" ? data.detail : "حذف رسانه ناموفق بود.");
      setSelected(null);
      await load();
      setNotice("رسانه و نسخه‌های تولیدشده حذف شدند.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "خطای ارتباط");
    } finally { setBusy(false); }
  }

  return (
    <main id="main-content" className="min-h-screen bg-slate-50 px-4 py-10" dir="rtl">
      <div className="mx-auto max-w-7xl">
        <header className="mb-7 flex flex-wrap items-center justify-between gap-3">
          <div><p className="text-sm font-bold text-blue-700">CHEKAD MEDIA</p><h1 className="mt-1 text-3xl font-black text-slate-900">کتابخانه رسانه</h1><p className="mt-2 text-sm leading-7 text-slate-600">فایل‌های تصویری، نسخه‌های Responsive و پیش‌فرض‌های رسانه را مدیریت کنید. Alt و زیرنویس اختصاصی هر محتوا جداگانه نگهداری می‌شوند.</p></div>
          <a href="/admin/content" className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold">بازگشت به مدیریت محتوا</a>
        </header>
        {error && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>}
        {notice && <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</p>}
        {loading ? <p className="rounded-xl bg-white p-6 text-sm text-slate-500">در حال دریافت رسانه‌ها…</p> : (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(320px,0.85fr)]">
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="mb-4 flex items-center justify-between"><h2 className="font-extrabold text-slate-900">فایل‌های ثبت‌شده</h2><span className="text-xs text-slate-500">{assets.length.toLocaleString("fa-IR")} رسانه</span></div>
              {assets.length ? <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {assets.map((item) => <li key={item.id}>
                  <button type="button" onClick={() => choose(item)} aria-pressed={selected === item.id} className={`w-full rounded-xl border p-3 text-right transition ${selected === item.id ? "border-blue-500 bg-blue-50" : "border-slate-200 hover:border-blue-300"}`}>
                    <span className="block aspect-[4/3] overflow-hidden rounded-lg bg-slate-100"><img src={item.preview_url} alt="" className="h-full w-full object-contain" /></span>
                    <span className="mt-2 block truncate text-sm font-bold text-slate-900">{item.display_name}</span>
                    <span className="mt-1 block text-[11px] text-slate-500">{item.width}×{item.height} · {bytesLabel(item.size_bytes)}</span>
                    <span className="mt-1 block text-[11px] text-slate-500">{item.status === "published" ? "متصل به محتوای عمومی" : "پیش‌نویس / خصوصی"} · {item.references.length} اتصال</span>
                  </button>
                </li>)}
              </ul> : <p className="rounded-xl bg-slate-50 p-6 text-sm text-slate-500">هنوز رسانه‌ای ثبت نشده است. از بخش مدیریت محتوا تصویر بارگذاری کنید.</p>}
            </section>
            <section className="h-fit rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="mb-4 font-extrabold text-slate-900">پیش‌نمایش و تنظیمات تصویر</h2>
              {asset ? <>
                <div className="mb-4 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                  <div className="aspect-video overflow-hidden">
                    <img src={asset.preview_url} alt={previewAlt} className="h-full w-full object-cover" style={{ objectPosition: `${focalX}% ${focalY}%` }} />
                  </div>
                  <p className="border-t border-slate-200 bg-white p-2 text-[11px] text-slate-500">پیش‌نمایش برش Responsive با نقطه کانونی انتخاب‌شده</p>
                </div>
                <div className="grid gap-3">
                  <label className="text-xs font-semibold text-slate-700">نام نمایشی<input value={displayName} onChange={(event) => setDisplayName(event.target.value)} maxLength={240} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
                  <label className="text-xs font-semibold text-slate-700">متن جایگزین (Alt)<input value={altText} onChange={(event) => setAltText(event.target.value)} disabled={decorative} maxLength={250} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 disabled:bg-slate-100" /></label>
                  <label className="text-xs font-semibold text-slate-700">زیرنویس تصویر<textarea value={caption} onChange={(event) => setCaption(event.target.value)} maxLength={300} rows={2} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-700"><input type="checkbox" checked={decorative} onChange={(event) => setDecorative(event.target.checked)} /> تصویر تزئینی است و باید برای فناوری‌های کمکی نادیده گرفته شود.</label>
                  <label className="text-xs font-semibold text-slate-700">نقطه کانونی افقی: {focalX}%<input type="range" min={0} max={100} value={focalX} onChange={(event) => setFocalX(Number(event.target.value))} className="mt-2 w-full" /></label>
                  <label className="text-xs font-semibold text-slate-700">نقطه کانونی عمودی: {focalY}%<input type="range" min={0} max={100} value={focalY} onChange={(event) => setFocalY(Number(event.target.value))} className="mt-2 w-full" /></label>
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs"><div><dt className="text-slate-500">نوع</dt><dd className="mt-1 font-bold" dir="ltr">{asset.mime_type}</dd></div><div><dt className="text-slate-500">حجم</dt><dd className="mt-1 font-bold">{bytesLabel(asset.size_bytes)}</dd></div><div><dt className="text-slate-500">ابعاد اصلی</dt><dd className="mt-1 font-bold">{asset.width}×{asset.height}</dd></div><div><dt className="text-slate-500">نسخه Responsive</dt><dd className="mt-1 font-bold">{asset.variants.length} نسخه</dd></div></dl>
                <div className="mt-4 flex flex-wrap gap-2"><button type="button" disabled={busy || !displayName.trim() || (!decorative && !altText.trim() && requiresDefaultAlt)} onClick={() => void save()} className="rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50">{busy ? "در حال ذخیره…" : "ذخیره تنظیمات"}</button><button type="button" disabled={busy} onClick={() => void remove()} className="rounded-lg border border-red-200 px-4 py-2.5 text-xs font-bold text-red-700 disabled:opacity-50">حذف رسانه</button></div>
                {asset.references.length ? <div className="mt-5 border-t border-slate-200 pt-4"><h3 className="mb-2 text-sm font-extrabold">اتصال‌های محتوا</h3><ul className="space-y-2">{asset.references.map((reference,index) => <li key={index} className="rounded-lg bg-slate-50 p-3 text-xs"><strong>{reference.owner_type} · #{reference.owner_id}</strong><span className="mr-2 text-slate-500">{reference.purpose}</span><p className="mt-1 text-slate-500">{reference.is_public ? "نمایش عمومی" : "خصوصی"}{reference.alt_text ? " · Alt اختصاصی ثبت شده" : ""}</p></li>)}</ul></div> : null}
              </> : <p className="rounded-xl bg-slate-50 p-5 text-sm leading-7 text-slate-500">یک رسانه را از فهرست انتخاب کنید تا پیش‌نمایش، نسخه‌ها، Metadata و اتصال‌های آن نمایش داده شود.</p>}
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
