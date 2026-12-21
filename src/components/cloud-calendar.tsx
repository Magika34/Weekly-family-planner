"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { WeeklyPlanner } from "./weekly-planner";

type Props = { user: { id: string; email?: string } };

export function CloudCalendar({ user }: Props) {
  const [calendar, setCalendar] = useState<{ id: string; share_code: string } | null>(null);
  const [role, setRole] = useState<"owner" | "member">("owner");
  const [shareOpen, setShareOpen] = useState(false);
  const [joinCode, setJoinCode] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState("Connecting...");
  const [calendarError, setCalendarError] = useState("");

  useEffect(() => {
    if (!supabase) {
      const frame = window.requestAnimationFrame(() => {
        setStatus("Supabase client unavailable");
        setCalendarError("Supabase client is not configured.");
      });
      return () => window.cancelAnimationFrame(frame);
    }
    void (async () => {
      setStatus("Connecting...");
      setCalendarError("");
      const { data, error } = await supabase.rpc("get_or_create_my_calendar").single();
      if (error) {
        console.error("Failed to load or create calendar", error);
        setStatus("Calendar error");
        setCalendarError(error.message);
        return;
      }
      if (data) {
        const row = data as { id: string; share_code: string; owner_id: string };
        setCalendar({ id: row.id, share_code: row.share_code });
        setRole(row.owner_id === user.id ? "owner" : "member");
        setStatus("Synced");
        return;
      }
      setStatus("Calendar error");
      setCalendarError("Calendar RPC returned no row.");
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
    const codeInput = joinCode.trim().toUpperCase();
    const { data, error } = await supabase.rpc("join_calendar_by_code", { code_input: codeInput });
    if (error) {
      setMessage(error.message);
      return;
    }

    const result = Array.isArray(data) ? data[0] : data;
    const calendarId =
      typeof result === "string"
        ? result
        : result && typeof result === "object"
          ? String(
              (result as Record<string, unknown>).id ??
              (result as Record<string, unknown>).calendar_id ??
              "",
            )
          : "";
    if (!calendarId) {
      setMessage("Calendar joined, but could not load its details.");
      return;
    }
    const { data: found, error: calendarError } = await supabase
      .from("calendars")
      .select("id,share_code")
      .eq("id", calendarId)
      .maybeSingle();
    if (calendarError) {
      setMessage(calendarError.message);
      return;
    }
    if (!found) {
      setMessage("Calendar joined, but not found.");
      return;
    }
    setCalendar(found);
    setRole("member");
    setMessage("Joined family calendar.");
  };

  const copyText = async (text: string, successMessage: string) => {
    await navigator.clipboard.writeText(text);
    setMessage(successMessage);
  };

  const copyCode = async () => {
    if (!calendar) return;
    await copyText(calendar.share_code, "Share code copied.");
  };

  const copyLink = async () => {
    if (!calendar) return;
    const url = `${window.location.origin}${window.location.pathname}?join=${encodeURIComponent(calendar.share_code)}`;
    await copyText(url, "Invite link copied.");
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
        <span>{role === "owner" ? "Owner calendar" : "Family calendar"} · {status}</span>
        {calendarError && <span className="cloud-error" title={calendarError}>{calendarError}</span>}
        <button type="button" onClick={() => setShareOpen(true)}>Share Calendar</button>
        <button type="button" onClick={() => void supabase?.auth.signOut()}>Sign Out</button>
      </div>
      <WeeklyPlanner uploadMedia={calendar ? uploadMedia : undefined} currentRole={role} />
      {shareOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Share calendar">
          <div className="date-jump-modal share-calendar-modal">
            <h2>Share Calendar</h2>
            <div className="share-code-section">
              <label htmlFor="current-share-code">Your Share Code</label>
              {calendar ? (
                <>
                  <input
                    id="current-share-code"
                    className="share-code-box"
                    value={calendar.share_code}
                    readOnly
                    onFocus={(event) => event.currentTarget.select()}
                  />
                  <div className="share-copy-actions">
                    <button type="button" onClick={() => void copyCode()}>Copy Share Code</button>
                    <button type="button" onClick={() => void copyLink()}>Copy Invite Link</button>
                  </div>
                </>
              ) : (
                <p className="share-code-message">{calendarError || "Loading share code…"}</p>
              )}
            </div>
            <label className="join-calendar-field">Join Family Calendar
              <input value={joinCode} onChange={(event) => setJoinCode(event.target.value)} placeholder="Share code" />
            </label>
            {message && <p className="share-message">{message}</p>}
            <div className="share-modal-actions">
              <button type="button" className="join-calendar-button" onClick={() => void join()}>Join</button>
              <button type="button" className="preview-close-button" onClick={() => setShareOpen(false)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
