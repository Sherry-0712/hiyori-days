"use client";
import { useState } from "react";
import { supabase } from "@/lib/store/cloud";
import { store } from "@/lib/store/store";
import { artSrc } from "./ui/art";
import { Button, Field, Segmented } from "./ui/kit";

export function Login() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (mode === "up" && password.length < 8) { setMsg({ text: "密碼至少要 8 個字", error: true }); return; }
    setBusy(true); setMsg(null);
    const auth = supabase().auth;
    const { data, error } = mode === "in" ? await auth.signInWithPassword({ email, password }) : await auth.signUp({ email, password, options: { emailRedirectTo: location.origin } });
    setBusy(false);
    if (error) setMsg({ error: true, text: /invalid login/i.test(error.message) ? "Email 或密碼不對" : /already registered/i.test(error.message) ? "這個 Email 已經註冊過，請直接登入" : /not confirmed/i.test(error.message) ? "還沒完成信箱驗證，請先點信裡的連結" : /fetch/i.test(error.message) ? "連不上伺服器，請檢查網路" : error.message });
    else if (mode === "up" && !data.session) setMsg({ text: "驗證信寄出了，點信裡的連結就能開始。" });
  }

  return (
    <main className="mx-auto grid min-h-dvh max-w-4xl items-center gap-6 p-5 md:grid-cols-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={(artSrc("town-initial") ?? artSrc("town-main-day"))!} alt="草地上的小鎮" className="h-56 w-full rounded-[28px_20px_30px_22px] object-cover object-[50%_40%] md:h-[560px]" />
      <div>
        <h1 className="text-4xl">日和町</h1>
        <p className="mb-6 mt-1 font-story text-lg text-ink-soft">把平凡的每一天，過成喜歡的模樣。</p>
        <Segmented label="登入或註冊" value={mode} onChange={(m) => { setMode(m); setMsg(null); }} options={[{ value: "in", label: "登入" }, { value: "up", label: "註冊" }]} />
        <form onSubmit={submit} className="mt-4 space-y-3">
          <Field label="Email"><input type="email" required autoComplete="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <Field label="密碼" hint={mode === "up" ? "至少 8 個字" : undefined}><input type="password" required autoComplete={mode === "in" ? "current-password" : "new-password"} className="field" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
          {msg && <p role="alert" className={`rounded-xl px-3 py-2 text-sm ${msg.error ? "bg-coral-soft text-coral-deep" : "bg-sage-soft"}`}>{msg.text}</p>}
          <Button type="submit" className="w-full" disabled={busy}>{busy ? "請稍候…" : mode === "in" ? "登入" : "註冊"}</Button>
        </form>
        <Button variant="ghost" className="mt-2 w-full" onClick={() => store.setMode("demo")}>先不登入，資料存在這台裝置</Button>
      </div>
    </main>
  );
}
