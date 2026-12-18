"use client";

import { useCallback, useEffect, useState } from "react";

type Attachment = {
  id: number;
  display_title: string;
  description: string;
  attachment_kind: "booklet" | "answer_key" | "solution" | "supplement";
  media_type: string;
  size_bytes: number;
  sort_order: number;
  resource_id: number;
  original_filename: string;
  status: "draft" | "published";
  publication_permission_status: "unknown" | "under_review" | "approved" | "rejected" | "revoked";
  permission_reference?: string | null;
  permission_note?: string | null;
  pdf_title?: string | null;
  pdf_author?: string | null;
  pdf_subject?: string | null;
  pdf_keywords?: string[];
  pdf_language?: string | null;
};

type Props = { resourceId: number | null };

const kindLabels: Record<Attachment["attachment_kind"], string> = {
  booklet: "دفترچه آزمون",
  answer_key: "پاسخ‌نامه",
  solution: "راه‌حل تشریحی",
  supplement: "ضمیمه",
};

const permissionLabels: Record<Attachment["publication_permission_status"], string> = {
  unknown: "نامشخص",
  under_review: "در حال بررسی",
  approved: "تأییدشده",
  rejected: "ردشده",
  revoked: "لغوشده",
};

export function ResourceAttachmentManager({ resourceId }: Props) {
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [kind, setKind] = useState<Attachment["attachment_kind"]>("supplement");
  const [status, setStatus] = useState<"draft" | "published">("draft");
  const [permission, setPermission] = useState<Attachment["publication_permission_status"]>("unknown");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [pdfTitle, setPdfTitle] = useState("");
  const [pdfAuthor, setPdfAuthor] = useState("");
  const [pdfSubject, setPdfSubject] = useState("");
  const [pdfKeywords, setPdfKeywords] = useState("");
  const [pdfLanguage, setPdfLanguage] = useState("");
  const [sortOrder, setSortOrder] = useState("0");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    if (!resourceId) return;
    const response = await fetch(`/api/content/admin/resources/${resourceId}/attachments`, { credentials: "same-origin", cache: "no-store" });
    const data = await response.json().catch(() => []);
    if (!response.ok || !Array.isArray(data)) throw new Error(typeof data.detail === "string" ? data.detail : "دریافت ضمیمه‌ها ناموفق بود.");
    setAttachments(data as Attachment[]);
  }, [resourceId]);

  useEffect(() => {
    let active = true;
    if (!resourceId) return;
    fetch(`/api/content/admin/resources/${resourceId}/attachments`, { credentials: "same-origin", cache: "no-store" })
      .then(async (response) => {
        const data = await response.json().catch(() => []);
        if (!response.ok || !Array.isArray(data)) throw new Error("دریافت ضمیمه‌ها ناموفق بود.");
        if (active) setAttachments(data as Attachment[]);
      })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : "خطای ارتباط"); });
    return () => { active = false; };
  }, [resourceId]);

  function reset() {
    setEditingId(null);
    setFile(null);
    setTitle("");
    setDescription("");
    setKind("supplement");
    setStatus("draft");
    setPermission("unknown");
    setReference("");
    setNote("");
    setPdfTitle("");
    setPdfAuthor("");
    setPdfSubject("");
    setPdfKeywords("");
    setPdfLanguage("");
    setSortOrder("0");
    setError("");
  }

  function edit(item: Attachment) {
    setEditingId(item.id);
    setFile(null);
    setTitle(item.display_title);
    setDescription(item.description || "");
    setKind(item.attachment_kind);
    setStatus(item.status);
    setPermission(item.publication_permission_status);
    setReference(item.permission_reference || "");
    setNote(item.permission_note || "");
    setPdfTitle(item.pdf_title || "");
    setPdfAuthor(item.pdf_author || "");
    setPdfSubject(item.pdf_subject || "");
    setPdfKeywords((item.pdf_keywords || []).join(", "));
    setPdfLanguage(item.pdf_language || "");
    setSortOrder(String(item.sort_order));
    setError("");
    setNotice("");
  }

  async function save() {
    if (!resourceId) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const metadata = {
        display_title: title.trim(),
        description,
        attachment_kind: kind,
        sort_order: Number(sortOrder || 0),
        status,
        publication_permission_status: permission,
        permission_reference: reference.trim() || null,
        permission_note: note.trim() || null,
        pdf_title: pdfTitle.trim() || null,
        pdf_author: pdfAuthor.trim() || null,
        pdf_subject: pdfSubject.trim() || null,
        pdf_keywords: pdfKeywords.split(",").map((item) => item.trim()).filter(Boolean).slice(0, 40),
        pdf_language: pdfLanguage.trim() || null,
      };
      let response: Response;
      if (editingId) {
        response = await fetch(`/api/content/admin/resources/${resourceId}/attachments/${editingId}`, {
          method: "PUT", credentials: "same-origin",
          headers: { "Content-Type": "application/json" }, body: JSON.stringify(metadata),
        });
      } else {
        if (!file) throw new Error("فایل PDF را انتخاب کنید.");
        const form = new FormData();
        form.append("file", file);
        for (const [key, value] of Object.entries(metadata)) {
          if (value !== null) form.append(key, String(value));
        }
        response = await fetch(`/api/content/admin/resources/${resourceId}/attachments`, {
          method: "POST", credentials: "same-origin", body: form,
        });
      }
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(typeof data.detail === "string" ? data.detail : "ذخیره ضمیمه ناموفق بود.");
      await load();
      setNotice(editingId ? "ضمیمه به‌روزرسانی شد." : "ضمیمه بارگذاری شد.");
      reset();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "خطای ارتباط");
    } finally {
      setBusy(false);
    }
  }

  async function remove(item: Attachment) {
    if (!resourceId || !window.confirm(`ضمیمه «${item.display_title}» حذف شود؟`)) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/content/admin/resources/${resourceId}/attachments/${item.id}`, { method: "DELETE", credentials: "same-origin" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(typeof data.detail === "string" ? data.detail : "حذف ضمیمه ناموفق بود.");
      await load();
      if (editingId === item.id) reset();
      setNotice("ضمیمه حذف شد.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "خطای ارتباط");
    } finally {
      setBusy(false);
    }
  }

  if (!resourceId) {
    return <section className="sm:col-span-2 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm leading-7 text-slate-600">برای مدیریت چند فایل، دفترچه و پاسخ‌نامه، ابتدا منبع را ذخیره کنید؛ سپس این بخش فعال می‌شود.</section>;
  }

  return (
    <section className="sm:col-span-2 rounded-2xl border border-slate-200 bg-slate-50 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-extrabold text-slate-800">ضمیمه‌ها و فایل‌های مرتبط</h3><p className="mt-1 text-xs leading-6 text-slate-500">برای یک منبع می‌توانید چند PDF مانند دفترچه، پاسخ‌نامه و راه‌حل ثبت کنید. هر فایل مجوز انتشار مستقل دارد و فایل پیش‌نویس عمومی نیست.</p></div><a href={`/admin/content/resources/${resourceId}/preview`} className="rounded-lg border border-blue-200 bg-white px-3 py-2 text-xs font-bold text-blue-700">پیش‌نمایش خصوصی منبع</a></div>
      {error && <p role="alert" className="mb-3 rounded-lg bg-red-50 p-3 text-xs text-red-700">{error}</p>}
      {notice && <p role="status" className="mb-3 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-700">{notice}</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {!editingId && <label className="text-xs font-semibold text-slate-700 sm:col-span-2">فایل PDF (حداکثر ۲۵ مگابایت)<input type="file" accept="application/pdf,.pdf" onChange={(event) => setFile(event.target.files?.[0] || null)} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2" /></label>}
        <label className="text-xs font-semibold text-slate-700">عنوان نمایشی<input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={240} required className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5" /></label>
        <label className="text-xs font-semibold text-slate-700">نقش فایل<select value={kind} onChange={(event) => setKind(event.target.value as Attachment["attachment_kind"])} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5">{Object.entries(kindLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label className="text-xs font-semibold text-slate-700">وضعیت انتشار<select value={status} onChange={(event) => setStatus(event.target.value as "draft" | "published")} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5"><option value="draft">پیش‌نویس</option><option value="published">منتشرشده</option></select></label>
        <label className="text-xs font-semibold text-slate-700">وضعیت مجوز<select value={permission} onChange={(event) => setPermission(event.target.value as Attachment["publication_permission_status"])} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5">{Object.entries(permissionLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label className="text-xs font-semibold text-slate-700">مرجع مجوز (HTTPS)<input value={reference} onChange={(event) => setReference(event.target.value)} maxLength={1000} dir="ltr" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5" /></label>
        <label className="text-xs font-semibold text-slate-700">ترتیب نمایش<input type="number" min={0} max={100000} value={sortOrder} onChange={(event) => setSortOrder(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5" /></label>
        <label className="text-xs font-semibold text-slate-700 sm:col-span-2">یادداشت مستند مجوز<textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={3000} rows={2} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5" /></label>
        <label className="text-xs font-semibold text-slate-700 sm:col-span-2">توضیحات<textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={5000} rows={2} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5" /></label>
        <div className="sm:col-span-2 flex gap-2"><button type="button" disabled={busy || !title.trim() || (!editingId && !file)} onClick={() => void save()} className="rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50">{busy ? "در حال ذخیره..." : editingId ? "ذخیره تغییرات ضمیمه" : "بارگذاری ضمیمه"}</button>{editingId && <button type="button" disabled={busy} onClick={reset} className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold">انصراف</button>}</div>
      </div>
      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
        {attachments.map((item) => <li key={item.id} className="rounded-xl border border-slate-200 bg-white p-3">
          <div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="truncate text-sm font-bold text-slate-800">{item.display_title}</p><p className="mt-1 text-[11px] text-slate-500">{kindLabels[item.attachment_kind]} · {item.status === "published" ? "منتشرشده" : "پیش‌نویس"} · {permissionLabels[item.publication_permission_status]} · {(item.size_bytes / 1024 / 1024).toFixed(2)} MB</p><p className="mt-1 truncate text-[11px] text-slate-400" dir="ltr">{item.original_filename}</p></div><div className="flex shrink-0 gap-1"><button type="button" disabled={busy} onClick={() => edit(item)} className="rounded-md border px-2 py-1 text-[11px]">ویرایش</button><button type="button" disabled={busy} onClick={() => void remove(item)} className="rounded-md border border-red-200 px-2 py-1 text-[11px] text-red-700">حذف</button></div></div>
        </li>)}
      </ul>
      {attachments.length === 0 && <p className="mt-3 text-xs text-slate-500">برای این منبع هنوز ضمیمه‌ای ثبت نشده است.</p>}
    </section>
  );
}
