"use client";

import { useCallback, useEffect, useState } from "react";

type Topic = {
  id: number;
  parent_topic_id: number | null;
  track_scope: "olympiad" | "konkur" | null;
  field_scope: string | null;
  slug: string;
  title: string;
  description: string;
  status: "active" | "inactive";
  sort_order: number;
  resource_count?: number;
};

type Props = { selectedTopicIds: string[]; onSelectTopics: (ids: string[]) => void };

const fieldsByTrack: Record<string, Array<{ value: string; label: string }>> = {
  olympiad: [{ value: "physics", label: "فیزیک" }, { value: "computer", label: "کامپیوتر" }],
  konkur: [
    { value: "humanities", label: "علوم انسانی" },
    { value: "mathematics", label: "ریاضی" },
    { value: "experimental_sciences", label: "علوم تجربی" },
  ],
};

export function ResourceTopicManager({ selectedTopicIds, onSelectTopics }: Props) {
  const [topics, setTopics] = useState<Topic[]>([]);
  const [parentTopicId, setParentTopicId] = useState("");
  const [track, setTrack] = useState("");
  const [field, setField] = useState("");
  const [slug, setSlug] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [sortOrder, setSortOrder] = useState("0");
  const [status, setStatus] = useState<"active" | "inactive">("active");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    const response = await fetch("/api/content/admin/resource-topics", { credentials: "same-origin", cache: "no-store" });
    const data = await response.json().catch(() => []);
    if (!response.ok || !Array.isArray(data)) throw new Error("دریافت مباحث منابع ناموفق بود.");
    setTopics(data as Topic[]);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/content/admin/resource-topics", { credentials: "same-origin", cache: "no-store" })
      .then(async (response) => {
        const data = await response.json().catch(() => []);
        if (!response.ok || !Array.isArray(data)) throw new Error("دریافت مباحث منابع ناموفق بود.");
        if (active) setTopics(data as Topic[]);
      })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : "خطای ارتباط"); });
    return () => { active = false; };
  }, []);

  function reset() {
    setEditingId(null);
    setParentTopicId("");
    setTrack("");
    setField("");
    setSlug("");
    setTitle("");
    setDescription("");
    setSortOrder("0");
    setStatus("active");
    setError("");
  }

  function edit(topic: Topic) {
    setEditingId(topic.id);
    setParentTopicId(topic.parent_topic_id ? String(topic.parent_topic_id) : "");
    setTrack(topic.track_scope || "");
    setField(topic.field_scope || "");
    setSlug(topic.slug);
    setTitle(topic.title);
    setDescription(topic.description || "");
    setSortOrder(String(topic.sort_order));
    setStatus(topic.status);
    setError("");
    setNotice("");
  }

  const allowedParents = topics.filter((item) =>
    item.status === "active" && item.id !== editingId &&
    (!item.track_scope || item.track_scope === track) &&
    (!item.field_scope || item.field_scope === field)
  );

  async function save() {
    setBusy(true);
    setError("");
    setNotice("");
    const payload = {
      parent_topic_id: parentTopicId ? Number(parentTopicId) : null,
      track_scope: track || null,
      field_scope: field || null,
      slug: slug.trim(),
      title: title.trim(),
      description: description.trim(),
      sort_order: Number(sortOrder || 0),
      status,
    };
    try {
      const response = await fetch(editingId ? `/api/content/admin/resource-topics/${editingId}` : "/api/content/admin/resource-topics", {
        method: editingId ? "PUT" : "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(typeof data.detail === "string" ? data.detail : "ذخیره مبحث ناموفق بود.");
      await load();
      if (!editingId && data.id) onSelectTopics([...new Set([...selectedTopicIds, String(data.id)])]);
      setNotice(editingId ? "مبحث به‌روزرسانی شد." : "مبحث ایجاد و به منبع انتخاب‌شده متصل شد.");
      reset();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "خطای ارتباط");
    } finally {
      setBusy(false);
    }
  }

  async function remove(topic: Topic) {
    if (!window.confirm(`مبحث «${topic.title}» حذف شود؟`)) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/content/admin/resource-topics/${topic.id}`, { method: "DELETE", credentials: "same-origin" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(typeof data.detail === "string" ? data.detail : "حذف مبحث ناموفق بود.");
      onSelectTopics(selectedTopicIds.filter((id) => id !== String(topic.id)));
      await load();
      setNotice("مبحث حذف شد.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "خطای ارتباط");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="sm:col-span-2 rounded-2xl border border-slate-200 bg-slate-50 p-4">
      <div className="mb-3"><h3 className="font-extrabold text-slate-800">Taxonomy درس و مبحث منابع</h3><p className="mt-1 text-xs leading-6 text-slate-500">مبحث با دسته‌بندی کتابخانه متفاوت است؛ هر منبع می‌تواند به چند مبحث متصل شود.</p></div>
      {error && <p role="alert" className="mb-3 rounded-lg bg-red-50 p-3 text-xs text-red-700">{error}</p>}
      {notice && <p role="status" className="mb-3 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-700">{notice}</p>}
      <label className="mb-3 block text-xs font-semibold text-slate-700">مباحث متصل به منبع (انتخاب چندگانه)
        <select multiple value={selectedTopicIds} onChange={(event) => onSelectTopics(Array.from(event.currentTarget.selectedOptions, (option) => option.value))} className="mt-1 min-h-28 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5">
          {topics.filter((item) => item.status === "active").map((item) => <option key={item.id} value={String(item.id)}>{item.parent_topic_id ? "↳ " : ""}{item.title} · {item.track_scope || "عمومی"}{item.field_scope ? "/" + item.field_scope : ""}</option>)}
        </select>
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-semibold text-slate-700">مسیر آموزشی<select value={track} onChange={(event) => { setTrack(event.target.value); setField(""); setParentTopicId(""); }} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5"><option value="">عمومی</option><option value="olympiad">المپیاد</option><option value="konkur">کنکور</option></select></label>
        <label className="text-xs font-semibold text-slate-700">گروه / رشته<select value={field} disabled={!track} onChange={(event) => { setField(event.target.value); setParentTopicId(""); }} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 disabled:bg-slate-100"><option value="">همه گروه‌های مسیر</option>{(fieldsByTrack[track] || []).map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
        <label className="text-xs font-semibold text-slate-700">مبحث والد<select value={parentTopicId} onChange={(event) => setParentTopicId(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5"><option value="">بدون والد</option>{allowedParents.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
        <label className="text-xs font-semibold text-slate-700">Slug انگلیسی<input value={slug} onChange={(event) => setSlug(event.target.value)} required maxLength={100} dir="ltr" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5" /></label>
        <label className="text-xs font-semibold text-slate-700">عنوان مبحث<input value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={160} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5" /></label>
        <label className="text-xs font-semibold text-slate-700">ترتیب<input type="number" min={0} max={100000} value={sortOrder} onChange={(event) => setSortOrder(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5" /></label>
        <label className="text-xs font-semibold text-slate-700">وضعیت<select value={status} onChange={(event) => setStatus(event.target.value as "active" | "inactive")} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5"><option value="active">فعال</option><option value="inactive">غیرفعال</option></select></label>
        <label className="sm:col-span-2 text-xs font-semibold text-slate-700">توضیحات<textarea rows={2} value={description} onChange={(event) => setDescription(event.target.value)} maxLength={5000} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5" /></label>
        <div className="sm:col-span-2 flex gap-2"><button type="button" disabled={busy || !slug.trim() || !title.trim()} onClick={() => void save()} className="rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50">{busy ? "در حال ذخیره..." : editingId ? "ذخیره مبحث" : "ایجاد مبحث"}</button>{editingId && <button type="button" disabled={busy} onClick={reset} className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold">انصراف</button>}</div>
      </div>
      <ul className="mt-4 grid gap-2 sm:grid-cols-2">{topics.map((item) => <li key={item.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white p-3"><button type="button" onClick={() => edit(item)} className="min-w-0 text-right"><span className="block truncate text-sm font-bold">{item.parent_topic_id ? "↳ " : ""}{item.title}</span><span className="block text-[11px] text-slate-500" dir="ltr">{item.slug} · {item.track_scope || "global"}{item.field_scope ? "/" + item.field_scope : ""} · {item.status}</span></button><button type="button" disabled={busy} onClick={() => void remove(item)} className="shrink-0 rounded-md border border-red-200 px-2 py-1 text-[11px] text-red-700">حذف</button></li>)}</ul>
      {topics.length === 0 && <p className="mt-3 text-xs text-slate-500">هنوز مبحثی تعریف نشده است.</p>}
    </section>
  );
}
