"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import type { MentorTrack, PublicPerson } from "../../../../lib/api";

type ProfileKind = "mentors" | "tutors";
type ProfileStatus = "active" | "inactive" | "paused";
type AdminProfile = PublicPerson & {
  capacity?: number;
  current_load?: number;
  status: ProfileStatus;
  is_public: boolean;
  focus_terms?: string[];
};
type Draft = {
  first_name: string;
  last_name: string;
  field: "" | "physics" | "computer";
  mentor_tracks: MentorTrack[];
  bio: string;
  specialties: string;
  experience: string;
  achievements: string;
  education: string;
  medals: string;
  image_url: string;
  image_alt: string;
  teaching_topics: string;
  teaching_method: string;
  sample_lesson_title: string;
  sample_lesson_url: string;
  seo_title: string;
  seo_description: string;
  canonical_mode: "self" | "none";
  robots_index: boolean;
  robots_follow: boolean;
  og_title: string;
  og_description: string;
  og_image_url: string;
  og_image_alt: string;
  focus_terms: string;
  status: ProfileStatus;
  is_public: boolean;
  capacity: string;
};

const trackOptions: Array<{ value: MentorTrack; label: string }> = [
  { value: "entrance_exam", label: "مشاوره کنکور" },
  { value: "physics_olympiad", label: "المپیاد فیزیک" },
  { value: "computer_olympiad", label: "المپیاد کامپیوتر" },
];

function emptyDraft(kind: ProfileKind): Draft {
  return {
    first_name: "",
    last_name: "",
    field: "",
    mentor_tracks: [],
    bio: "",
    specialties: "",
    experience: "",
    achievements: "",
    education: "",
    medals: "",
    image_url: "",
    image_alt: "",
    teaching_topics: "",
    teaching_method: "",
    sample_lesson_title: "",
    sample_lesson_url: "",
    seo_title: "",
    seo_description: "",
    canonical_mode: "self",
    robots_index: false,
    robots_follow: true,
    og_title: "",
    og_description: "",
    og_image_url: "",
    og_image_alt: "",
    focus_terms: "",
    status: "active",
    is_public: true,
    capacity: kind === "mentors" ? "3" : "5",
  };
}

function text(value?: string | null): string {
  return value ?? "";
}

function toDraft(profile: AdminProfile, kind: ProfileKind): Draft {
  return {
    ...emptyDraft(kind),
    first_name: profile.first_name,
    last_name: profile.last_name,
    field: profile.field ?? "",
    mentor_tracks: profile.mentor_tracks?.length
      ? profile.mentor_tracks
      : profile.mentor_track
        ? [profile.mentor_track]
        : [],
    bio: text(profile.bio),
    specialties: text(profile.specialties),
    experience: text(profile.experience),
    achievements: text(profile.achievements),
    education: text(profile.education),
    medals: text(profile.medals),
    image_url: text(profile.image_url),
    image_alt: text(profile.image_alt),
    teaching_topics: text(profile.teaching_topics),
    teaching_method: text(profile.teaching_method),
    sample_lesson_title: text(profile.sample_lesson_title),
    sample_lesson_url: text(profile.sample_lesson_url),
    seo_title: text(profile.seo_title),
    seo_description: text(profile.seo_description),
    canonical_mode: profile.canonical_path ? "self" : "none",
    robots_index: profile.robots_index === true && profile.is_public && profile.status === "active",
    robots_follow: profile.robots_follow !== false,
    og_title: text(profile.og_title),
    og_description: text(profile.og_description),
    og_image_url: text(profile.og_image_url),
    og_image_alt: text(profile.og_image_alt),
    focus_terms: (profile.focus_terms ?? []).join("\n"),
    status: profile.status,
    is_public: profile.is_public,
    capacity: String(profile.capacity ?? (kind === "mentors" ? 3 : 5)),
  };
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    credentials: "same-origin",
    cache: "no-store",
    headers: {
      Accept: "application/json",
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  const data = await response.json().catch(() => null) as unknown;
  if (!response.ok) {
    const detail =
      typeof data === "object" && data !== null && "detail" in data && typeof data.detail === "string"
        ? data.detail
        : "درخواست مدیریت پروفایل انجام نشد.";
    throw new Error(detail);
  }
  return data as T;
}

function clean(value: string): string | null {
  const normalized = value.trim();
  return normalized || null;
}

function pathFor(kind: ProfileKind, id: number): string {
  return (kind === "mentors" ? "/mentorship/" : "/tutoring/") + id;
}

async function fetchAdminProfiles(): Promise<{ mentors: AdminProfile[]; tutors: AdminProfile[] }> {
  const [mentors, tutors] = await Promise.all([
    requestJson<AdminProfile[]>("/api/people/admin/mentors"),
    requestJson<AdminProfile[]>("/api/people/admin/tutors"),
  ]);
  if (!Array.isArray(mentors) || !Array.isArray(tutors)) {
    throw new Error("ساختار فهرست پروفایل‌ها معتبر نیست.");
  }
  return { mentors, tutors };
}

export default function AdminProfilesPage() {
  const [kind, setKind] = useState<ProfileKind>("mentors");
  const [mentors, setMentors] = useState<AdminProfile[]>([]);
  const [tutors, setTutors] = useState<AdminProfile[]>([]);
  const [draft, setDraft] = useState<Draft>(() => emptyDraft("mentors"));
  const [editingId, setEditingId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const profiles = useMemo(() => kind === "mentors" ? mentors : tutors, [kind, mentors, tutors]);

  const load = useCallback(async () => {
    try {
      const profiles = await fetchAdminProfiles();
      setError("");
      setMentors(profiles.mentors);
      setTutors(profiles.tutors);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "دریافت پروفایل‌ها انجام نشد.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchAdminProfiles()
      .then((profiles) => {
        if (!active) return;
        setError("");
        setMentors(profiles.mentors);
        setTutors(profiles.tutors);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setError(cause instanceof Error ? cause.message : "دریافت پروفایل‌ها انجام نشد.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function changeKind(next: ProfileKind) {
    setKind(next);
    setEditingId(null);
    setDraft(emptyDraft(next));
    setError("");
    setNotice("");
  }

  function edit(profile: AdminProfile) {
    setEditingId(profile.id);
    setDraft(toDraft(profile, kind));
    setError("");
    setNotice("");
  }

  function update<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft(current => ({ ...current, [key]: value }));
  }

  function toggleTrack(track: MentorTrack, checked: boolean) {
    setDraft(current => ({
      ...current,
      mentor_tracks: checked
        ? [...current.mentor_tracks, track]
        : current.mentor_tracks.filter(item => item !== track),
    }));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");

    const canPublish = draft.is_public && draft.status === "active";
    if (!draft.first_name.trim() || !draft.last_name.trim()) {
      setError("نام و نام خانوادگی را وارد کنید.");
      return;
    }
    if (kind === "tutors" && !draft.field) {
      setError("رشته مدرس را انتخاب کنید.");
      return;
    }
    if (kind === "mentors" && draft.is_public && draft.mentor_tracks.length === 0) {
      setError("برای پروفایل عمومی مشاور دست‌کم یک زمینه مشاوره انتخاب کنید.");
      return;
    }
    if (draft.robots_index && !canPublish) {
      setError("فقط پروفایل فعال و عمومی می‌تواند قابل ایندکس باشد.");
      return;
    }
    if (kind === "mentors" && draft.robots_index && draft.canonical_mode !== "self") {
      setError("برای ایندکس پروفایل مشاور، Canonical باید به مسیر خود پروفایل اشاره کند.");
      return;
    }

    const capacity = Number(draft.capacity);
    if (!Number.isInteger(capacity) || capacity < 0 || capacity > 100) {
      setError("ظرفیت باید عدد صحیحی بین صفر تا ۱۰۰ باشد.");
      return;
    }

    const basePayload: Record<string, unknown> = {
      first_name: draft.first_name.trim(),
      last_name: draft.last_name.trim(),
      field: kind === "mentors" ? (draft.field || null) : draft.field,
      bio: clean(draft.bio),
      specialties: clean(draft.specialties),
      experience: clean(draft.experience),
      education: clean(draft.education),
      medals: clean(draft.medals),
      image_url: clean(draft.image_url),
      image_alt: clean(draft.image_alt),
      capacity,
      status: draft.status,
      is_public: draft.is_public,
      seo_title: clean(draft.seo_title),
      seo_description: clean(draft.seo_description),
      canonical_path: null,
      robots_index: false,
      robots_follow: draft.robots_follow,
      og_title: clean(draft.og_title),
      og_description: clean(draft.og_description),
      og_image_url: clean(draft.og_image_url),
      og_image_alt: clean(draft.og_image_alt),
      focus_terms: draft.focus_terms.split(/\r?\n/).map(item => item.trim()).filter(Boolean),
    };
    if (kind === "mentors") {
      basePayload.achievements = clean(draft.achievements);
      basePayload.mentor_tracks = draft.mentor_tracks;
    } else {
      basePayload.teaching_topics = clean(draft.teaching_topics);
      basePayload.teaching_method = clean(draft.teaching_method);
      basePayload.sample_lesson_title = clean(draft.sample_lesson_title);
      basePayload.sample_lesson_url = clean(draft.sample_lesson_url);
    }

    setBusy(true);
    try {
      let profileId = editingId;
      if (profileId === null) {
        const created = await requestJson<AdminProfile>("/api/people/admin/" + kind, {
          method: "POST",
          body: JSON.stringify(basePayload),
        });
        profileId = created.id;
        setEditingId(profileId);
        setNotice("پروفایل ایجاد شد؛ تنظیمات نهایی SEO در حال ثبت است.");
      }

      const canonicalPath = draft.canonical_mode === "self" ? pathFor(kind, profileId) : null;
      const updatePayload = {
        ...basePayload,
        canonical_path: canonicalPath,
        robots_index: draft.robots_index,
      };
      const saved = await requestJson<AdminProfile>("/api/people/admin/" + kind + "/" + profileId, {
        method: "PUT",
        body: JSON.stringify(updatePayload),
      });

      setDraft(toDraft(saved, kind));
      setNotice("پروفایل و تنظیمات انتشار و SEO ذخیره شد.");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "ذخیره پروفایل انجام نشد.");
    } finally {
      setBusy(false);
    }
  }

  const statusLabels: Record<ProfileStatus, string> = {
    active: "فعال",
    inactive: "غیرفعال",
    paused: "متوقف",
  };

  return (
    <div dir="rtl" className="space-y-6">
      <header className="space-y-2">
        <p className="text-xs font-bold tracking-widest text-blue-700">CHEKAD · PEOPLE</p>
        <h1 className="text-3xl font-black text-slate-900">مدیریت پروفایل مشاوران و مدرسان</h1>
        <p className="text-sm leading-7 text-slate-600">
          اطلاعات عمومی، وضعیت انتشار و مشخصات SEO هر پروفایل از این بخش مدیریت می‌شود.
          فقط اطلاعات تأییدشده را وارد و منتشر کنید.
        </p>
      </header>

      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
      {notice && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{notice}</div>}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
          <button type="button" onClick={() => changeKind("mentors")} aria-pressed={kind === "mentors"} className={"rounded-lg px-4 py-2 text-sm font-bold " + (kind === "mentors" ? "bg-blue-700 text-white" : "text-slate-600")}>مشاوران</button>
          <button type="button" onClick={() => changeKind("tutors")} aria-pressed={kind === "tutors"} className={"rounded-lg px-4 py-2 text-sm font-bold " + (kind === "tutors" ? "bg-blue-700 text-white" : "text-slate-600")}>مدرسان</button>
        </div>
        <button type="button" onClick={() => { setEditingId(null); setDraft(emptyDraft(kind)); setError(""); setNotice(""); }} className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white">
          ایجاد پروفایل جدید
        </button>
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(260px,.75fr)_minmax(0,1.5fr)]">
        <aside className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="font-black text-slate-900">پروفایل‌های ثبت‌شده</h2>
            <span className="text-xs text-slate-500">{profiles.length.toLocaleString("fa-IR")} مورد</span>
          </div>
          {loading ? (
            <p className="py-8 text-center text-sm text-slate-500">در حال دریافت اطلاعات...</p>
          ) : profiles.length === 0 ? (
            <p className="py-8 text-center text-sm leading-7 text-slate-500">پروفایلی ثبت نشده است. برای ثبت اطلاعات تأییدشده، فرم ایجاد پروفایل را تکمیل کنید.</p>
          ) : (
            <div className="max-h-[70vh] space-y-2 overflow-y-auto">
              {profiles.map(profile => (
                <button key={profile.id} type="button" onClick={() => edit(profile)} className={"w-full rounded-xl border p-3 text-right " + (editingId === profile.id ? "border-blue-400 bg-blue-50" : "border-slate-200 hover:bg-slate-50")}>
                  <span className="block font-bold text-slate-900">{profile.first_name} {profile.last_name}</span>
                  <span className="mt-1 block text-xs text-slate-500">شناسه {profile.id} · {statusLabels[profile.status]}</span>
                  <span className="mt-1 block text-xs text-slate-500">{profile.is_public ? "نمایش عمومی فعال" : "خصوصی"} · {profile.robots_index ? "قابل ایندکس" : "noindex"}</span>
                </button>
              ))}
            </div>
          )}
        </aside>

        <form onSubmit={save} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-blue-700">{editingId === null ? "NEW PROFILE" : "EDIT PROFILE · #" + editingId}</p>
              <h2 className="mt-1 text-xl font-black text-slate-900">{editingId === null ? "اطلاعات پروفایل" : "ویرایش پروفایل"}</h2>
            </div>
            {editingId !== null && (
              <a href={pathFor(kind, editingId)} target="_blank" rel="noreferrer" className="text-xs font-bold text-blue-700 underline">مشاهده صفحه عمومی</a>
            )}
          </div>

          <section className="space-y-3">
            <h3 className="font-bold text-slate-800">اطلاعات عمومی</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-sm"><span>نام</span><input required maxLength={100} value={draft.first_name} onChange={event => update("first_name", event.target.value)} className="w-full rounded-lg border border-slate-300 p-3" /></label>
              <label className="space-y-1 text-sm"><span>نام خانوادگی</span><input required maxLength={100} value={draft.last_name} onChange={event => update("last_name", event.target.value)} className="w-full rounded-lg border border-slate-300 p-3" /></label>
              <label className="space-y-1 text-sm"><span>رشته علمی</span><select required={kind === "tutors"} value={draft.field} onChange={event => update("field", event.target.value as Draft["field"])} className="w-full rounded-lg border border-slate-300 p-3"><option value="">بدون رشته مشخص</option><option value="physics">فیزیک</option><option value="computer">کامپیوتر</option></select></label>
              {kind === "mentors" && (
                <fieldset className="space-y-2 rounded-lg border border-slate-200 p-3 sm:col-span-2">
                  <legend className="px-1 text-sm">زمینه‌های مشاوره</legend>
                  <div className="flex flex-wrap gap-4">
                    {trackOptions.map(option => <label key={option.value} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.mentor_tracks.includes(option.value)} onChange={event => toggleTrack(option.value, event.target.checked)} />{option.label}</label>)}
                  </div>
                </fieldset>
              )}
            </div>
            <label className="block space-y-1 text-sm"><span>معرفی عمومی</span><textarea rows={4} value={draft.bio} onChange={event => update("bio", event.target.value)} className="w-full rounded-lg border border-slate-300 p-3" /></label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-sm"><span>تخصص‌ها</span><textarea rows={3} value={draft.specialties} onChange={event => update("specialties", event.target.value)} className="w-full rounded-lg border border-slate-300 p-3" /></label>
              <label className="space-y-1 text-sm"><span>سابقه و تجربه</span><textarea rows={3} value={draft.experience} onChange={event => update("experience", event.target.value)} className="w-full rounded-lg border border-slate-300 p-3" /></label>
              <label className="space-y-1 text-sm"><span>تحصیلات</span><textarea rows={2} value={draft.education} onChange={event => update("education", event.target.value)} className="w-full rounded-lg border border-slate-300 p-3" /></label>
              {kind === "mentors" ? (
                <label className="space-y-1 text-sm"><span>دستاوردها و افتخارات تأییدشده</span><textarea rows={2} value={draft.achievements} onChange={event => update("achievements", event.target.value)} className="w-full rounded-lg border border-slate-300 p-3" /></label>
              ) : (
                <label className="space-y-1 text-sm"><span>مدال‌ها و افتخارات تأییدشده</span><textarea rows={2} value={draft.medals} onChange={event => update("medals", event.target.value)} className="w-full rounded-lg border border-slate-300 p-3" /></label>
              )}
              {kind === "mentors" && <label className="space-y-1 text-sm"><span>مدال‌ها (در صورت وجود)</span><textarea rows={2} value={draft.medals} onChange={event => update("medals", event.target.value)} className="w-full rounded-lg border border-slate-300 p-3" /></label>}
              <label className="space-y-1 text-sm"><span>نشانی تصویر (HTTPS یا رسانه چکاد)</span><input type="text" inputMode="url" value={draft.image_url} onChange={event => update("image_url", event.target.value)} className="w-full rounded-lg border border-slate-300 p-3" /></label>
              <label className="space-y-1 text-sm"><span>متن جایگزین تصویر</span><input maxLength={250} value={draft.image_alt} onChange={event => update("image_alt", event.target.value)} className="w-full rounded-lg border border-slate-300 p-3" /></label>
            </div>
            {kind === "tutors" && (
              <div className="space-y-3 rounded-xl border border-slate-200 p-4">
                <h4 className="font-bold">اطلاعات تدریس</h4>
                <label className="block space-y-1 text-sm"><span>مباحث قابل تدریس</span><textarea rows={3} value={draft.teaching_topics} onChange={event => update("teaching_topics", event.target.value)} className="w-full rounded-lg border border-slate-300 p-3" /></label>
                <label className="block space-y-1 text-sm"><span>روش تدریس</span><textarea rows={4} value={draft.teaching_method} onChange={event => update("teaching_method", event.target.value)} className="w-full rounded-lg border border-slate-300 p-3" /></label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1 text-sm"><span>عنوان نمونه تدریس</span><input maxLength={200} value={draft.sample_lesson_title} onChange={event => update("sample_lesson_title", event.target.value)} className="w-full rounded-lg border border-slate-300 p-3" /></label>
                  <label className="space-y-1 text-sm"><span>پیوند نمونه تدریس (HTTPS)</span><input type="url" value={draft.sample_lesson_url} onChange={event => update("sample_lesson_url", event.target.value)} className="w-full rounded-lg border border-slate-300 p-3" /></label>
                </div>
              </div>
            )}
          </section>

          <section className="space-y-3 border-t border-slate-200 pt-5">
            <h3 className="font-bold text-slate-800">وضعیت انتشار</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-sm"><span>وضعیت</span><select value={draft.status} onChange={event => { const status = event.target.value as ProfileStatus; setDraft(current => ({ ...current, status, robots_index: status === "active" ? current.robots_index : false })); }} className="w-full rounded-lg border border-slate-300 p-3"><option value="active">فعال</option><option value="inactive">غیرفعال</option><option value="paused">متوقف</option></select></label>
              <label className="space-y-1 text-sm"><span>ظرفیت ثبت‌شده (داخلی)</span><input type="number" min={0} max={100} value={draft.capacity} onChange={event => update("capacity", event.target.value)} className="w-full rounded-lg border border-slate-300 p-3" /></label>
            </div>
            <div className="flex flex-wrap gap-5 text-sm">
              <label className="flex items-center gap-2"><input type="checkbox" checked={draft.is_public} onChange={event => { const isPublic = event.target.checked; setDraft(current => ({ ...current, is_public: isPublic, robots_index: isPublic ? current.robots_index : false })); }} />پروفایل برای نمایش عمومی فعال باشد</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={draft.robots_index} disabled={!draft.is_public || draft.status !== "active"} onChange={event => update("robots_index", event.target.checked)} />اجازه ایندکس در موتور جست‌وجو</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={draft.robots_follow} onChange={event => update("robots_follow", event.target.checked)} />دنبال‌کردن پیوندها</label>
            </div>
            <p className="text-xs leading-6 text-slate-500">پروفایل غیرفعال یا خصوصی از API عمومی قابل دریافت نیست و صفحه آن پاسخ ۴۰۴ می‌دهد. ایندکس فقط برای پروفایل فعال و عمومی مجاز است.</p>
          </section>

          <section className="space-y-3 border-t border-slate-200 pt-5">
            <h3 className="font-bold text-slate-800">تنظیمات SEO و شبکه‌های اجتماعی</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-sm"><span>SEO Title</span><input maxLength={240} value={draft.seo_title} onChange={event => update("seo_title", event.target.value)} className="w-full rounded-lg border border-slate-300 p-3" /></label>
              <label className="space-y-1 text-sm"><span>Canonical</span><select value={draft.canonical_mode} onChange={event => update("canonical_mode", event.target.value as Draft["canonical_mode"])} className="w-full rounded-lg border border-slate-300 p-3"><option value="self">مسیر خود پروفایل</option><option value="none">بدون مقدار اختصاصی (fallback)</option></select></label>
            </div>
            <label className="block space-y-1 text-sm"><span>SEO Description</span><textarea maxLength={320} rows={3} value={draft.seo_description} onChange={event => update("seo_description", event.target.value)} className="w-full rounded-lg border border-slate-300 p-3" /></label>
            {editingId !== null && <p className="text-xs text-slate-500" dir="ltr">/{kind === "mentors" ? "mentorship" : "tutoring"}/{editingId}</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-sm"><span>Open Graph Title</span><input maxLength={240} value={draft.og_title} onChange={event => update("og_title", event.target.value)} className="w-full rounded-lg border border-slate-300 p-3" /></label>
              <label className="space-y-1 text-sm"><span>Open Graph Description</span><input maxLength={320} value={draft.og_description} onChange={event => update("og_description", event.target.value)} className="w-full rounded-lg border border-slate-300 p-3" /></label>
              <label className="space-y-1 text-sm"><span>تصویر Open Graph (HTTPS یا رسانه چکاد)</span><input type="text" inputMode="url" value={draft.og_image_url} onChange={event => update("og_image_url", event.target.value)} className="w-full rounded-lg border border-slate-300 p-3" /></label>
              <label className="space-y-1 text-sm"><span>متن جایگزین تصویر Open Graph</span><input maxLength={250} value={draft.og_image_alt} onChange={event => update("og_image_alt", event.target.value)} className="w-full rounded-lg border border-slate-300 p-3" /></label>
            </div>
            <label className="block space-y-1 text-sm"><span>عبارت‌های هدف (هر عبارت در یک خط؛ برای مدیریت داخلی)</span><textarea rows={2} value={draft.focus_terms} onChange={event => update("focus_terms", event.target.value)} className="w-full rounded-lg border border-slate-300 p-3" /></label>
          </section>

          <div className="flex flex-wrap items-center gap-3 border-t border-slate-200 pt-5">
            <button type="submit" disabled={busy} className="rounded-xl bg-blue-700 px-6 py-3 text-sm font-bold text-white disabled:opacity-50">{busy ? "در حال ذخیره..." : "ذخیره پروفایل و SEO"}</button>
            <button type="button" onClick={() => { setEditingId(null); setDraft(emptyDraft(kind)); setError(""); setNotice(""); }} className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-bold text-slate-700">پاک‌کردن فرم</button>
          </div>
        </form>
      </div>
    </div>
  );
}
