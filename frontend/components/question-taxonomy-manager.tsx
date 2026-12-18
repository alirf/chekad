"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";

type QuestionTopic = {
  id: number;
  subject_id: number;
  parent_topic_id: number | null;
  slug: string;
  title: string;
  status: "active" | "inactive";
  sort_order: number;
};

type QuestionSubject = {
  id: number;
  track: "olympiad" | "konkur";
  field: string;
  slug: string;
  title: string;
  status: "active" | "inactive";
  sort_order: number;
  topics: QuestionTopic[];
};

type TaxonomyResponse = { subjects: QuestionSubject[] };

const api = "/api/content/admin";

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(api + path, {
    credentials: "same-origin",
    cache: "no-store",
    ...init,
    headers: {
      Accept: "application/json",
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  const result = await response.json().catch(() => ({})) as T & { detail?: string };
  if (!response.ok) throw new Error(result.detail || "عملیات طبقه‌بندی انجام نشد.");
  return result;
}

export function QuestionTaxonomyManager() {
  const [subjects, setSubjects] = useState<QuestionSubject[]>([]);
  const [track, setTrack] = useState<"olympiad" | "konkur">("olympiad");
  const [field, setField] = useState("physics");
  const [subjectTitle, setSubjectTitle] = useState("");
  const [subjectSlug, setSubjectSlug] = useState("");
  const [topicSubjectId, setTopicSubjectId] = useState("");
  const [parentTopicId, setParentTopicId] = useState("");
  const [topicTitle, setTopicTitle] = useState("");
  const [topicSlug, setTopicSlug] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const fields = useMemo(
    () => track === "olympiad"
      ? [{ value: "physics", label: "فیزیک" }, { value: "computer", label: "کامپیوتر" }]
      : [
          { value: "humanities", label: "علوم انسانی" },
          { value: "mathematics", label: "ریاضی" },
          { value: "experimental_sciences", label: "علوم تجربی" },
        ],
    [track],
  );
  const selectedTopicSubject = subjects.find((subject) => subject.id === Number(topicSubjectId));
  const selectedParentOptions = selectedTopicSubject?.topics.filter((topic) =>
    topic.status === "active" && topic.parent_topic_id === null
  ) || [];

  async function load() {
    const data = await requestJson<TaxonomyResponse>("/question-taxonomy");
    setSubjects(data.subjects || []);
    if (!topicSubjectId && data.subjects?.length) {
      setTopicSubjectId(String(data.subjects[0].id));
    }
  }

  useEffect(() => {
    let active = true;
    requestJson<TaxonomyResponse>("/question-taxonomy")
      .then((data) => {
        if (!active) return;
        setSubjects(data.subjects || []);
        if (data.subjects?.length) setTopicSubjectId(String(data.subjects[0].id));
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "دریافت طبقه‌بندی ناموفق بود.");
      });
    return () => { active = false; };
  }, []);

  async function submitSubject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setMessage("");
    try {
      await requestJson("/question-subjects", {
        method: "POST",
        body: JSON.stringify({ track, field, slug: subjectSlug.trim(), title: subjectTitle.trim(), status: "active" }),
      });
      setSubjectTitle(""); setSubjectSlug("");
      await load();
      setMessage("درس جدید ثبت شد.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "ثبت درس ناموفق بود.");
    } finally { setBusy(false); }
  }

  async function submitTopic(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!topicSubjectId) {
      setError("ابتدا یک درس انتخاب کنید.");
      return;
    }
    setBusy(true); setError(""); setMessage("");
    try {
      await requestJson("/question-topics", {
        method: "POST",
        body: JSON.stringify({
          subject_id: Number(topicSubjectId),
          parent_topic_id: parentTopicId ? Number(parentTopicId) : null,
          slug: topicSlug.trim(),
          title: topicTitle.trim(),
          status: "active",
        }),
      });
      setTopicTitle(""); setTopicSlug(""); setParentTopicId("");
      await load();
      setMessage("مبحث جدید ثبت شد.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "ثبت مبحث ناموفق بود.");
    } finally { setBusy(false); }
  }

  async function toggleSubject(subject: QuestionSubject) {
    setBusy(true); setError(""); setMessage("");
    try {
      await requestJson("/question-subjects/" + subject.id, {
        method: "PUT",
        body: JSON.stringify({
          track: subject.track, field: subject.field, slug: subject.slug,
          title: subject.title, status: subject.status === "active" ? "inactive" : "active",
          sort_order: subject.sort_order,
        }),
      });
      await load();
      setMessage("وضعیت درس تغییر کرد.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تغییر وضعیت درس ناموفق بود.");
    } finally { setBusy(false); }
  }

  async function toggleTopic(topic: QuestionTopic) {
    setBusy(true); setError(""); setMessage("");
    try {
      await requestJson("/question-topics/" + topic.id, {
        method: "PUT",
        body: JSON.stringify({
          subject_id: topic.subject_id, parent_topic_id: topic.parent_topic_id,
          slug: topic.slug, title: topic.title,
          status: topic.status === "active" ? "inactive" : "active",
          sort_order: topic.sort_order,
        }),
      });
      await load();
      setMessage("وضعیت مبحث تغییر کرد.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تغییر وضعیت مبحث ناموفق بود.");
    } finally { setBusy(false); }
  }

  return (
    <section className="sm:col-span-2 rounded-2xl border border-blue-100 bg-blue-50/40 p-4">
      <div className="mb-3">
        <h3 className="font-extrabold text-slate-900">مدیریت درس‌ها و مباحث</h3>
        <p className="mt-1 text-xs leading-6 text-slate-600">
          درس‌های هر مسیر آموزشی مستقل نگهداری می‌شوند. هر درس می‌تواند مبحث و زیربخش داشته باشد؛ غیرفعال‌سازی به‌جای حذف، سوابق سؤال‌های موجود را حفظ می‌کند.
        </p>
      </div>
      {error ? <p role="alert" className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
      {message ? <p role="status" className="mb-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p> : null}
      <div className="grid gap-4 lg:grid-cols-2">
        <form onSubmit={submitSubject} className="rounded-xl border border-slate-200 bg-white p-3">
          <h4 className="mb-3 text-sm font-bold">افزودن درس</h4>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="text-xs font-semibold">مسیر
              <select value={track} onChange={(event) => {
                const next = event.target.value as "olympiad" | "konkur";
                setTrack(next);
                setField(next === "olympiad" ? "physics" : "humanities");
              }} className="mt-1 w-full rounded-lg border px-2 py-2">
                <option value="olympiad">المپیاد</option>
                <option value="konkur">کنکور</option>
              </select>
            </label>
            <label className="text-xs font-semibold">گروه
              <select value={field} onChange={(event) => setField(event.target.value)} className="mt-1 w-full rounded-lg border px-2 py-2">
                {fields.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </label>
            <label className="text-xs font-semibold sm:col-span-2">عنوان درس
              <input required maxLength={160} value={subjectTitle} onChange={(event) => setSubjectTitle(event.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2" />
            </label>
            <label className="text-xs font-semibold sm:col-span-2">Slug انگلیسی
              <input required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" maxLength={100} value={subjectSlug} onChange={(event) => setSubjectSlug(event.target.value)} dir="ltr" className="mt-1 w-full rounded-lg border px-3 py-2" />
            </label>
          </div>
          <button disabled={busy} className="mt-3 rounded-lg bg-blue-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">ثبت درس</button>
        </form>

        <form onSubmit={submitTopic} className="rounded-xl border border-slate-200 bg-white p-3">
          <h4 className="mb-3 text-sm font-bold">افزودن مبحث یا زیربخش</h4>
          <div className="grid gap-2">
            <label className="text-xs font-semibold">درس
              <select required value={topicSubjectId} onChange={(event) => { setTopicSubjectId(event.target.value); setParentTopicId(""); }} className="mt-1 w-full rounded-lg border px-2 py-2">
                <option value="">انتخاب درس</option>
                {subjects.filter((item) => item.status === "active").map((item) => <option key={item.id} value={item.id}>{item.title} · {item.field}</option>)}
              </select>
            </label>
            <label className="text-xs font-semibold">مبحث والد (اختیاری)
              <select value={parentTopicId} onChange={(event) => setParentTopicId(event.target.value)} className="mt-1 w-full rounded-lg border px-2 py-2">
                <option value="">بدون والد؛ مبحث اصلی</option>
                {selectedParentOptions.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
              </select>
            </label>
            <label className="text-xs font-semibold">عنوان مبحث
              <input required maxLength={160} value={topicTitle} onChange={(event) => setTopicTitle(event.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2" />
            </label>
            <label className="text-xs font-semibold">Slug انگلیسی
              <input required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" maxLength={100} value={topicSlug} onChange={(event) => setTopicSlug(event.target.value)} dir="ltr" className="mt-1 w-full rounded-lg border px-3 py-2" />
            </label>
          </div>
          <button disabled={busy || !topicSubjectId} className="mt-3 rounded-lg bg-blue-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">ثبت مبحث</button>
        </form>
      </div>
      <div className="mt-4 space-y-3">
        {subjects.map((subject) => (
          <div key={subject.id} className="rounded-xl border border-slate-200 bg-white p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div><strong className="text-sm">{subject.title}</strong><p className="text-[11px] text-slate-500" dir="ltr">{subject.track}/{subject.field}/{subject.slug}</p></div>
              <button type="button" disabled={busy} onClick={() => void toggleSubject(subject)} className="rounded-lg border px-2 py-1 text-xs">
                {subject.status === "active" ? "غیرفعال‌سازی" : "فعال‌سازی"}
              </button>
            </div>
            {subject.topics.length ? (
              <ul className="mt-3 space-y-2 border-t pt-3">
                {subject.topics.map((topic) => (
                  <li key={topic.id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span>{topic.parent_topic_id ? "↳ " : "• "}{topic.title} <span className="text-slate-400" dir="ltr">({topic.slug})</span></span>
                    <button type="button" disabled={busy} onClick={() => void toggleTopic(topic)} className="rounded border px-2 py-1">
                      {topic.status === "active" ? "غیرفعال‌سازی" : "فعال‌سازی"}
                    </button>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-2 text-xs text-slate-400">هنوز مبحثی تعریف نشده است.</p>}
          </div>
        ))}
      </div>
    </section>
  );
}
