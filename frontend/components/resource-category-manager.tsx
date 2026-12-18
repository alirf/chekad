"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type Category = {
  id: number;
  parent_id: number | null;
  track_scope: "olympiad" | "konkur" | null;
  field_scope: string | null;
  slug: string;
  title: string;
  description: string;
  status: "active" | "inactive";
  sort_order: number;
};

type Props = {
  selectedCategoryId: string;
  onSelectCategory: (id: string) => void;
};

const fieldsByTrack: Record<string, Array<{ value: string; label: string }>> = {
  olympiad: [{ value: "physics", label: "فیزیک" }, { value: "computer", label: "کامپیوتر" }],
  konkur: [
    { value: "humanities", label: "علوم انسانی" },
    { value: "mathematics", label: "ریاضی" },
    { value: "experimental_sciences", label: "علوم تجربی" },
  ],
};

export function ResourceCategoryManager({ selectedCategoryId, onSelectCategory }: Props) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [parentId, setParentId] = useState("");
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
    const response = await fetch("/api/content/admin/resource-categories", {
      credentials: "same-origin",
      cache: "no-store",
    });
    const data = await response.json().catch(() => []);
    if (!response.ok || !Array.isArray(data)) {
      throw new Error(data && typeof data.detail === "string" ? data.detail : "دریافت دسته‌بندی منابع ناموفق بود.");
    }
    setCategories(data as Category[]);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/content/admin/resource-categories", { credentials: "same-origin", cache: "no-store" })
      .then(async (response) => {
        const data = await response.json().catch(() => []);
        if (!response.ok || !Array.isArray(data)) throw new Error("دریافت دسته‌بندی منابع ناموفق بود.");
        if (active) setCategories(data as Category[]);
      })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : "خطای ارتباط"); });
    return () => { active = false; };
  }, []);

  const byId = useMemo(() => new Map(categories.map((item) => [item.id, item])), [categories]);

  function reset() {
    setEditingId(null);
    setParentId("");
    setTrack("");
    setField("");
    setSlug("");
    setTitle("");
    setDescription("");
    setSortOrder("0");
    setStatus("active");
    setError("");
  }

  function edit(category: Category) {
    setEditingId(category.id);
    setParentId(category.parent_id ? String(category.parent_id) : "");
    setTrack(category.track_scope || "");
    setField(category.field_scope || "");
    setSlug(category.slug);
    setTitle(category.title);
    setDescription(category.description || "");
    setSortOrder(String(category.sort_order));
    setStatus(category.status);
    setError("");
  }

  async function save() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const payload = {
        parent_id: parentId ? Number(parentId) : null,
        track_scope: track || null,
        field_scope: field || null,
        slug,
        title,
        description,
        sort_order: Number(sortOrder || 0),
        status,
        robots_index: false,
        robots_follow: true,
      };
      const response = await fetch(
        editingId ? `/api/content/admin/resource-categories/${editingId}` : "/api/content/admin/resource-categories",
        {
          method: editingId ? "PUT" : "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(typeof data.detail === "string" ? data.detail : "ذخیره دسته‌بندی ناموفق بود.");
      await load();
      onSelectCategory(String(data.id));
      setNotice(editingId ? "دسته‌بندی به‌روزرسانی شد." : "دسته‌بندی ایجاد شد.");
      reset();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "خطای ارتباط");
    } finally {
      setBusy(false);
    }
  }

  async function remove(category: Category) {
    if (!window.confirm(`دسته «${category.title}» حذف شود؟`)) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/content/admin/resource-categories/${category.id}`, {
        method: "DELETE",
        credentials: "same-origin",
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(typeof data.detail === "string" ? data.detail : "حذف دسته‌بندی ناموفق بود.");
      if (selectedCategoryId === String(category.id)) onSelectCategory("");
      await load();
      setNotice("دسته‌بندی حذف شد.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "خطای ارتباط");
    } finally {
      setBusy(false);
    }
  }

  const allowedParents = categories.filter((item) =>
    item.id !== editingId &&
    (!track || !item.track_scope || item.track_scope === track) &&
    (!item.field_scope || item.field_scope === field)
  );

  return (
    <section className="sm:col-span-2 rounded-2xl border border-slate-200 bg-slate-50 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-extrabold text-slate-800">دسته‌بندی‌های مرکز منابع</h3>
          <p className="mt-1 text-xs leading-6 text-slate-500">دسته‌ها می‌توانند عمومی، مخصوص المپیاد/کنکور یا محدود به یک گروه/رشته باشند. دسته دارای منبع یا زیردسته حذف نمی‌شود.</p>
        </div>
        <button type="button" onClick={reset} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold">دسته جدید</button>
      </div>
      {error && <p role="alert" className="mb-3 rounded-lg bg-red-50 p-3 text-xs text-red-700">{error}</p>}
      {notice && <p role="status" className="mb-3 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-700">{notice}</p>}
      <label className="mb-3 block text-sm font-semibold text-slate-700">
        دسته منبع انتخاب‌شده
        <select value={selectedCategoryId} onChange={(event) => onSelectCategory(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5">
          <option value="">بدون دسته‌بندی</option>
          {categories.filter((item) => item.status === "active").map((item) => (
            <option key={item.id} value={item.id}>
              {item.parent_id ? "↳ " : ""}{item.title} · {item.track_scope || "عمومی"}{item.field_scope ? "/" + item.field_scope : ""}
            </option>
          ))}
        </select>
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-semibold text-slate-700">مسیر آموزشی
          <select value={track} onChange={(event) => { setTrack(event.target.value); setField(""); setParentId(""); }} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5">
            <option value="">عمومی</option><option value="olympiad">المپیاد</option><option value="konkur">کنکور</option>
          </select>
        </label>
        <label className="text-xs font-semibold text-slate-700">گروه / رشته
          <select value={field} disabled={!track} onChange={(event) => { setField(event.target.value); setParentId(""); }} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 disabled:bg-slate-100">
            <option value="">همه گروه‌های مسیر</option>
            {(fieldsByTrack[track] || []).map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </label>
        <label className="text-xs font-semibold text-slate-700">دسته والد
          <select value={parentId} onChange={(event) => setParentId(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5">
            <option value="">بدون والد</option>
            {allowedParents.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
          </select>
        </label>
        <label className="text-xs font-semibold text-slate-700">Slug انگلیسی
          <input value={slug} onChange={(event) => setSlug(event.target.value)} pattern="[a-z0-9]+(?:-[a-z0-9]+)*" required maxLength={100} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5" dir="ltr" />
        </label>
        <label className="text-xs font-semibold text-slate-700">عنوان
          <input value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={160} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5" />
        </label>
        <label className="text-xs font-semibold text-slate-700">ترتیب
          <input type="number" min={0} max={100000} value={sortOrder} onChange={(event) => setSortOrder(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5" />
        </label>
        <label className="text-xs font-semibold text-slate-700">وضعیت
          <select value={status} onChange={(event) => setStatus(event.target.value as "active" | "inactive")} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5"><option value="active">فعال</option><option value="inactive">غیرفعال</option></select>
        </label>
        <label className="sm:col-span-2 text-xs font-semibold text-slate-700">توضیحات
          <textarea rows={2} value={description} onChange={(event) => setDescription(event.target.value)} maxLength={5000} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5" />
        </label>
        <div className="sm:col-span-2 flex flex-wrap gap-2">
          <button type="button" disabled={busy || !slug.trim() || !title.trim()} onClick={() => void save()} className="rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50">{busy ? "در حال ذخیره..." : editingId ? "ذخیره دسته" : "ایجاد دسته"}</button>
          {editingId && <button type="button" disabled={busy} onClick={reset} className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold">انصراف از ویرایش</button>}
        </div>
      </div>
      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
        {categories.map((item) => (
          <li key={item.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white p-3">
            <button type="button" onClick={() => edit(item)} className="min-w-0 text-right">
              <span className="block truncate text-sm font-bold text-slate-800">{item.parent_id ? "↳ " : ""}{item.title}</span>
              <span className="block text-[11px] text-slate-500" dir="ltr">{item.slug} · {item.track_scope || "global"}{item.field_scope ? "/" + item.field_scope : ""} · {item.status}</span>
            </button>
            <button type="button" disabled={busy} onClick={() => void remove(item)} className="shrink-0 rounded-md border border-red-200 px-2 py-1 text-[11px] text-red-700 disabled:opacity-50">حذف</button>
          </li>
        ))}
      </ul>
      {categories.length === 0 && <p className="mt-3 text-xs text-slate-500">هنوز دسته‌ای ثبت نشده است.</p>}
    </section>
  );
}
