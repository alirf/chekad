"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { loginMentor, MentorAuthError } from "../../../lib/mentor-auth";

export default function MentorLoginPage() {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await loginMentor(phone, password);
      router.replace("/mentor/messages");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof MentorAuthError ? cause.message : "ورود انجام نشد.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main id="main-content" dir="rtl" className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <section className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-7 shadow-sm">
        <div className="mb-7 flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-blue-600 text-2xl font-black text-white">چ</span>
          <div><strong className="block text-lg font-black text-slate-900">چکاد</strong><small className="text-xs text-slate-500">پنل مشاور و منتور</small></div>
        </div>
        <h1 className="text-xl font-black text-slate-900">ورود مشاور</h1>
        <p className="mt-2 text-sm leading-7 text-slate-500">با حساب اختصاصی مشاور وارد شو تا پیام‌ها و گزارش‌های دانش‌آموزانی را که به تو تخصیص داده شده‌اند مدیریت کنی.</p>
        {error && <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs leading-6 text-red-700">{error}</div>}
        <form onSubmit={submit} className="mt-6 grid gap-4">
          <label className="grid gap-2 text-xs font-bold text-slate-700">شماره همراه
            <input autoComplete="username" inputMode="tel" value={phone} onChange={(event) => setPhone(event.target.value)} required className="min-h-12 rounded-xl border border-slate-200 px-4 text-sm outline-none focus:border-blue-500" placeholder="۰۹۱۲۱۲۳۴۵۶۷" />
          </label>
          <label className="grid gap-2 text-xs font-bold text-slate-700">رمز عبور
            <input autoComplete="current-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} required className="min-h-12 rounded-xl border border-slate-200 px-4 text-sm outline-none focus:border-blue-500" placeholder="رمز عبور حساب مشاور" />
          </label>
          <button type="submit" disabled={busy || !phone.trim() || !password} className="mt-2 min-h-12 rounded-xl bg-blue-600 px-4 text-sm font-bold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50">{busy ? "در حال ورود..." : "ورود به پنل مشاور"}</button>
        </form>
        <p className="mt-6 border-t border-slate-100 pt-4 text-[11px] leading-6 text-slate-400">حساب مشاور توسط مدیر سامانه ایجاد می‌شود. در صورت نداشتن حساب، با تیم چکاد تماس بگیر.</p>
      </section>
    </main>
  );
}
