"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { WeeklyPlanner } from "./weekly-planner";

type Props = { user: { id: string; email?: string } };

function shareCode() {
  return Array.from(crypto.getRandomValues(new Uint8Array(5)))
    .map((value) => value.toString(36).padStart(2, "0"))
    .join("")
    .slice(0, 8)
    .toUpperCase();
}

export function CloudCalendar({ user }: Props) {
  const [calendar, setCalendar] = useState<{ id: string; share_code: string } | null>(null);
  const [role, setRole] = useState<"owner" | "member">("owner");
  const [shareOpen, setShareOpen] = useState(false);
  const [joinCode, setJoinCode] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!supabase) return;
    void (async () => {
      const { data: owned } = await supabase
        .from("calendars")
        .select("id,share_code")
        .eq("owner_id", user.id)
        .maybeSingle();
      if (owned) {
        setCalendar(owned);
        setRole("owner");
        return;
      }
      const { data: membership } = await supabase
        .from("calendar_members")
        .select("calendar_id,role")
        .eq("user_id", user.id)
        .limit(1)
        .maybeSingle();
      if (membership) {
        const { data: joined } = await supabase
          .from("calendars")
          .select("id,share_code")
          .eq("id", membership.calendar_id)
          .maybeSingle();
        if (joined) {
          setCalendar(joined);
          setRole(membership.role === "owner" ? "owner" : "member");
          return;
        }
      }
      const code = shareCode();
      const { data: created, error } = await supabase
        .from("calendars")
        .insert({ owner_id: user.id, share_code: code })
        .select("id,share_code")
        .single();
      if (!error && created) setCalendar(created);
    })();
  }, [user.id]);

  useEffect(() => {
    if (!supabase || !calendar) return;
    const client = supabase;
    const channel = client
      .channel(`planner-entries:${calendar.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "planner_entries", filter: `calendar_id=eq.${calendar.id}` },
        () => void refreshEntries(),
      )
      .subscribe();

    void refreshEntries();
    return () => {
      void client.removeChannel(channel);
    };

    async function refreshEntries() {
      const { data } = await client
        .from("planner_entries")
        .select("*")
        .eq("calendar_id", calendar!.id);
      if (!data) return;
      const entries: Record<string, unknown> = {};
      data.forEach((row: Record<string, unknown>) => {
        const date = String(row.entry_date ?? row.date_key ?? row.date ?? "");
        const hour = String(row.hour ?? "");
        const payload = (row.payload ?? row.entry ?? row.data ?? row) as unknown;
        entries[`${date}-${hour}`] = payload;
      });
      localStorage.setItem("weekly-family-planner-hour-entries", JSON.stringify(entries));
      window.dispatchEvent(new Event("planner-cloud-refresh"));
    }
  }, [calendar]);

  const join = async () => {
    if (!supabase || !joinCode.trim()) return;
    const { data: found } = await supabase
      .from("calendars")
      .select("id,share_code")
      .eq("share_code", joinCode.trim().toUpperCase())
      .maybeSingle();
    if (!found) {
      setMessage("Calendar not found.");
      return;
    }
    const { error } = await supabase
      .from("calendar_members")
      .upsert({ calendar_id: found.id, user_id: user.id, role: "member" }, { onConflict: "calendar_id,user_id" });
    if (error) setMessage(error.message);
    else {
      setCalendar(found);
      setRole("member");
      setMessage("Joined family calendar.");
    }
  };

  const copyLink = async () => {
    if (!calendar) return;
    const url = `${window.location.origin}${window.location.pathname}?join=${encodeURIComponent(calendar.share_code)}`;
    await navigator.clipboard.writeText(url);
    setMessage("Share link copied.");
  };

  const uploadMedia = async (file: File) => {
    if (!supabase || !calendar) throw new Error("Calendar is not ready.");
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const path = `${calendar.id}/${Date.now()}-${safeName}`;
    const { error } = await supabase.storage.from("planner-media").upload(path, file, {
      contentType: file.type || "application/octet-stream",
      upsert: false,
    });
    if (error) throw error;
    const { data, error: signedError } = await supabase.storage
      .from("planner-media")
      .createSignedUrl(path, 60 * 60);
    if (signedError || !data?.signedUrl) throw signedError ?? new Error("Could not create media URL.");
    return data.signedUrl;
  };

  return (
    <>
      <div className="cloud-toolbar">
        <span>{role === "owner" ? "Owner calendar" : "Family calendar"} · {calendar ? "Synced" : "Connecting…"}</span>
        <button type="button" onClick={() => setShareOpen(true)}>Share Calendar</button>
        <button type="button" onClick={() => void supabase?.auth.signOut()}>Sign Out</button>
      </div>
      <WeeklyPlanner uploadMedia={calendar ? uploadMedia : undefined} currentRole={role} />
      {shareOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Share calendar">
          <div className="date-jump-modal">
            <h2>Share Calendar</h2>
            {calendar && (
              <>
                <p>Share code: <strong>{calendar.share_code}</strong></p>
                <button type="button" className="auth-primary" onClick={() => void copyLink()}>Copy Join Link</button>
              </>
            )}
            <label>Join Family Calendar
              <input value={joinCode} onChange={(event) => setJoinCode(event.target.value)} placeholder="Share code" />
            </label>
            <button type="button" className="auth-primary" onClick={() => void join()}>Join</button>
            {message && <p>{message}</p>}
            <button type="button" className="preview-close-button" onClick={() => setShareOpen(false)}>Close</button>
          </div>
        </div>
      )}
    </>
  );
}
