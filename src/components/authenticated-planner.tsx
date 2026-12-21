"use client";

import { useEffect, useState, type FormEvent } from "react";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { CloudCalendar } from "./cloud-calendar";
import { WeeklyPlanner } from "./weekly-planner";

type SessionUser = {
  id: string;
  email?: string;
};

export function AuthenticatedPlanner() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [offline, setOffline] = useState(false);
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      const frame = window.requestAnimationFrame(() => setAuthChecked(true));
      return () => window.cancelAnimationFrame(frame);
    }
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setUser(data.session?.user ?? null);
      setAuthChecked(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setUser(session?.user ?? null);
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setMessage("");
    if (!supabase) return;
    const result =
      mode === "signup"
        ? await supabase.auth.signUp({ email, password })
        : await supabase.auth.signInWithPassword({ email, password });
    if (result.error) setMessage(result.error.message);
  };

  if (!authChecked) return <main className="auth-screen"><p>Loading…</p></main>;
  if (offline) {
    return <WeeklyPlanner />;
  }
  if (isSupabaseConfigured && supabase && user) return <CloudCalendar user={user} />;

  return (
    <main className="auth-screen">
      <form className="auth-card" onSubmit={submit}>
        <h1>Weekly Family Planner</h1>
        <p>Sign in to sync your family calendar.</p>
        <div className="auth-tabs">
          <button type="button" className={mode === "login" ? "active" : ""} onClick={() => setMode("login")}>Log In</button>
          <button type="button" className={mode === "signup" ? "active" : ""} onClick={() => setMode("signup")}>Sign Up</button>
        </div>
        <label>Email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
        <label>Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required minLength={6} /></label>
        {!isSupabaseConfigured && <p className="auth-message">Cloud configuration is unavailable; use Local Demo or add a valid Supabase project URL/key.</p>}
        {message && <p className="auth-message">{message}</p>}
        <button className="auth-primary" type="submit">{mode === "signup" ? "Create Account" : "Log In"}</button>
        <button className="auth-secondary" type="button" onClick={() => setOffline(true)}>Continue Offline / Local Demo</button>
      </form>
    </main>
  );
}
