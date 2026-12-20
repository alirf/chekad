"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";

type RedirectRow = {
  id: number;
  source_path: string;
  target_path: string;
  status_code: 301;
  created_at?: string;
};

export default function AdminRedirectsPage() {
  const [rows, setRows] = useState<RedirectRow[]>([]);
  const [sourcePath, setSourcePath] = useState("");
  const [targetPath, setTargetPath] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/content/admin/redirects", {
        credentials: "same-origin",
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      const data: unknown = await response.json().catch(() => []);
      if (!response.ok || !Array.isArray(data)) {
        throw new Error(response.status === 401 ? "برای مدیریت تغییرمسیرها وارد پنل شوید." : "دریافت فهرست تغییرمسیرها ناموفق بود.");
      }
      setRows(data as RedirectRow[]);
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "خطای ارتباط با سرویس محتوا");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/content/admin/redirects", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          source_path: sourcePath.trim(),
          target_path: targetPath.trim(),
        }),
      });
      const data = await response.json().catch(() => ({})) as { detail?: string };
      if (!response.ok) throw new Error(data.detail || "ثبت تغییرمسیر انجام نشد.");
      setSourcePath("");
      setTargetPath("");
      setNotice("تغییرمسیر دائمی 301 ثبت شد.");
      setLoading(true);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "ثبت تغییرمسیر ناموفق بود.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(row: RedirectRow) {
    if (!window.confirm(`تغییرمسیر ${row.source_path} حذف شود؟`)) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/content/admin/redirects/${row.id}`, {
        method: "DELETE",
        credentials: "same-origin",
        headers: { Accept: "application/json" },
      });
      const data = await response.json().catch(() => ({})) as { detail?: string };
      if (!response.ok) throw new Error(data.detail || "حذف تغییرمسیر ناموفق بود.");
      setNotice("تغییرمسیر حذف شد.");
      setLoading(true);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "حذف تغییرمسیر ناموفق بود.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main dir="rtl" className="min-h-screen bg-slate-50 px-4 py-10">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-blue-700">CHEKAD CMS</p>
            <h1 className="mt-1 text-2xl font-black text-slate-900">مدیریت تغییرمسیرها</h1>
            <p className="mt-2 text-sm leading-7 text-slate-600">تغییرمسیرهای دائمی 301 برای آدرس‌های عمومی قدیمی.</p>
          </div>
          <Link href="/admin/content" className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700">بازگشت به مدیریت محتوا</Link>
        </header>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-extrabold text-slate-900">ثبت تغییرمسیر جدید</h2>
          <p className="mt-2 text-sm leading-7 text-slate-600">هر دو مقدار باید مسیر داخلی یک صفحه عمومی معتبر باشند؛ دامنه، Query String و Fragment وارد نکنید. مقصد باید مسیر نهایی باشد و خودش نباید Redirect دیگری باشد.</p>
          <form onSubmit={create} className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-semibold text-slate-700">مسیر قدیمی (مبدأ)
              <input required minLength={2} maxLength={512} pattern="/[A-Za-z0-9/_-]+" dir="ltr" value={sourcePath} onChange={event => setSourcePath(event.target.value)} placeholder="/blog/old-slug" className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 font-mono text-sm" />
            </label>
            <label className="block text-sm font-semibold text-slate-700">مسیر جدید (مقصد)
              <input required minLength={2} maxLength={512} pattern="/[A-Za-z0-9/_-]+" dir="ltr" value={targetPath} onChange={event => setTargetPath(event.target.value)} placeholder="/blog/new-slug" className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 font-mono text-sm" />
            </label>
            <div className="sm:col-span-2">
              <button type="submit" disabled={busy} className="rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white disabled:opacity-50">{busy ? "در حال ثبت..." : "ثبت Redirect 301"}</button>
            </div>
          </form>
        </section>

        {error ? <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p> : null}
        {notice ? <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</p> : null}

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="text-lg font-extrabold text-slate-900">تغییرمسیرهای ثبت‌شده</h2><p className="mt-1 text-xs text-slate-500">{rows.length.toLocaleString("fa-IR")} مورد</p></div>
            <button type="button" disabled={loading || busy} onClick={() => { setLoading(true); void load(); }} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 disabled:opacity-50">بارگذاری مجدد</button>
          </div>
          {loading ? <p className="py-8 text-center text-sm text-slate-500">در حال دریافت فهرست…</p> : rows.length === 0 ? <p className="rounded-xl bg-slate-50 p-5 text-sm text-slate-500">هنوز Redirect دستی ثبت نشده است.</p> : (
            <div className="space-y-2">
              {rows.map(row => (
                <div key={row.id} className="grid gap-3 rounded-xl border border-slate-200 p-3 sm:grid-cols-[1fr_auto_1fr_auto] sm:items-center">
                  <code dir="ltr" className="break-all text-xs text-slate-700">{row.source_path}</code>
                  <span className="text-center text-xs font-bold text-blue-700">301 ←</span>
                  <code dir="ltr" className="break-all text-xs text-slate-700">{row.target_path}</code>
                  <button type="button" disabled={busy} onClick={() => void remove(row)} className="rounded-lg border border-red-200 px-3 py-2 text-xs font-bold text-red-700 disabled:opacity-50">حذف</button>
                </div>
              ))}
            </div>
          )}
        </section>
        <p className="text-xs leading-6 text-slate-500">سامانه از Redirect تکراری، حلقه و زنجیره جلوگیری می‌کند. حذف یک Redirect، مسیر قدیمی را دوباره به پاسخ عادی Route واگذار می‌کند؛ پیش از حذف، اثر آن بر لینک‌های ورودی را بررسی کنید.</p>
      </div>
    </main>
  );
}
