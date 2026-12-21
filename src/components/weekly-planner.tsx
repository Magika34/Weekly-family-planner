"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { playAlarmMelody } from "./alarm-sounds";
import { DayCard, type DayData } from "./day-card";
import type { HourEntries } from "./planner-types";
import { WeekNavigation } from "./week-navigation";

const ENTRIES_STORAGE_KEY = "weekly-family-planner-hour-entries";
const LEGACY_NOTES_KEY = "weekly-family-planner-hour-notes";

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDays(date: Date, amount: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return startOfDay(next);
}

function mondayFor(date: Date) {
  const current = startOfDay(date);
  const day = current.getDay();
  return addDays(current, day === 0 ? -6 : 1 - day);
}

function dateKey(date: Date) {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isoWeekNumber(date: Date) {
  const utc = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNumber = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNumber);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  return Math.ceil((((utc.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
}

function parseEntryKey(key: string) {
  const match = key.match(/^(\d{4}-\d{2}-\d{2})-(\d{1,2})$/);
  return match ? { date: match[1], hour: match[2] } : null;
}

export function WeeklyPlanner({
  uploadMedia,
  currentRole,
}: {
  uploadMedia?: (file: File) => Promise<string>;
  currentRole?: "owner" | "member";
} = {}) {
  const [cursor, setCursor] = useState<Date | null>(null);
  const [entries, setEntries] = useState<HourEntries>({});
  const [hasLoadedEntries, setHasLoadedEntries] = useState(false);
  const [activeAlarm, setActiveAlarm] = useState<string | null>(null);
  const [jumpOpen, setJumpOpen] = useState(false);
  const [jumpYear, setJumpYear] = useState(2000);
  const [jumpMonth, setJumpMonth] = useState(0);
  const triggeredAlarms = useRef(new Set<string>());
  const alarmInterval = useRef<number | null>(null);

  const stopAlarmSound = useCallback(() => {
    if (alarmInterval.current !== null) {
      window.clearInterval(alarmInterval.current);
      alarmInterval.current = null;
    }
  }, []);

  const playRepeatingAlarm = useCallback((sound: Parameters<typeof playAlarmMelody>[0]) => {
    stopAlarmSound();
    void playAlarmMelody(sound);
    alarmInterval.current = window.setInterval(() => void playAlarmMelody(sound), 1800);
  }, [stopAlarmSound]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const today = startOfDay(new Date());
      setCursor(today);
      setJumpYear(today.getFullYear());
      setJumpMonth(today.getMonth());
      try {
        const stored = window.localStorage.getItem(ENTRIES_STORAGE_KEY);
        if (stored) {
          setEntries(JSON.parse(stored) as HourEntries);
        } else {
          const legacy = window.localStorage.getItem(LEGACY_NOTES_KEY);
          if (legacy) {
            const legacyNotes = JSON.parse(legacy) as Record<string, string>;
            const migrated: HourEntries = {};
            Object.entries(legacyNotes).forEach(([key, note]) => migrated[key] = { note });
            setEntries(migrated);
          }
        }
      } catch {
        // Keep the planner usable if browser storage is unavailable.
      } finally {
        setHasLoadedEntries(true);
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!hasLoadedEntries) return;
    try {
      window.localStorage.setItem(ENTRIES_STORAGE_KEY, JSON.stringify(entries));
    } catch {
      // Large attachments can exceed browser storage quotas.
    }
  }, [entries, hasLoadedEntries]);

  const effectiveEntries = useMemo(() => {
    if (!cursor) return {} as HourEntries;
    const targetDates = [cursor, addDays(cursor, 1)];
    const result: HourEntries = {};
    targetDates.forEach((target) => {
      const targetKey = dateKey(target);
      Object.entries(entries).forEach(([key, entry]) => {
        const parsed = parseEntryKey(key);
        if (!parsed) return;
        const base = new Date(`${parsed.date}T00:00:00`);
        const targetDate = new Date(`${targetKey}T00:00:00`);
        const dayDiff = Math.round((targetDate.getTime() - base.getTime()) / 86400000);
        const matches =
          parsed.date === targetKey ||
          (entry.repeat === "week" && dayDiff !== 0 && dayDiff % 7 === 0) ||
          (entry.repeat === "month" &&
            targetDate.getDate() === base.getDate() &&
            targetDate.getMonth() !== base.getMonth()) ||
          (entry.repeat === "year" &&
            targetDate.getMonth() === base.getMonth() &&
            targetDate.getDate() === base.getDate() &&
            targetDate.getFullYear() !== base.getFullYear());
        if (matches) {
          const targetEntryKey = `${targetKey}-${parsed.hour}`;
          if (!result[targetEntryKey] || parsed.date === targetKey) {
            result[targetEntryKey] = parsed.date === targetKey
              ? entry
              : { ...entry, sourceKey: key };
          }
        }
      });
    });
    return result;
  }, [cursor, entries]);

  useEffect(() => {
    const checkAlarms = () => {
      const now = new Date();
      const nowKey = dateKey(now);
      const time = `${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}`;
      Object.entries(effectiveEntries).forEach(([key, entry]) => {
        if (!entry.alarm || !key.startsWith(nowKey) || entry.alarm !== time) return;
        if (triggeredAlarms.current.has(key)) return;
        triggeredAlarms.current.add(key);
        playRepeatingAlarm(entry.alarmSound ?? "classic-bell");
        setActiveAlarm(entry.note?.trim() || `Reminder at ${time}`);
        if ("Notification" in window && Notification.permission === "granted") {
          new Notification("Weekly Family Planner reminder", { body: entry.note || `Reminder at ${time}` });
        }
      });
    };
    checkAlarms();
    const interval = window.setInterval(checkAlarms, 1000);
    return () => window.clearInterval(interval);
  }, [effectiveEntries, playRepeatingAlarm]);

  const weekStart = cursor ? mondayFor(cursor) : null;
  const weekEnd = weekStart ? addDays(weekStart, 6) : null;
  const weekLabel = weekStart && weekEnd
    ? `${weekStart.toLocaleDateString("en-US", { month: "short", day: "numeric" })} - ${weekEnd.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} · ISO Week ${isoWeekNumber(weekStart)}`
    : "Loading week...";
  const mobileDays = useMemo<DayData[]>(() => {
    if (!weekStart) return [];
    return Array.from({ length: 7 }, (_, index) => {
      const date = addDays(weekStart, index);
      return { date, dateKey: dateKey(date), isoWeek: isoWeekNumber(date) };
    });
  }, [weekStart]);

  const updateEntry = (
    key: string,
    update: (entry: HourEntries[string]) => HourEntries[string],
  ) => {
    const sourceKey = effectiveEntries[key]?.sourceKey;
    const storageKey = sourceKey ?? key;
    setEntries((current) => ({ ...current, [storageKey]: update(current[storageKey] ?? {}) }));
  };

  const jumpToDate = (date: Date) => {
    setCursor(startOfDay(date));
    setJumpOpen(false);
  };

  const rightDay = cursor ? addDays(cursor, 1) : null;
  const leftDayData = cursor ? { date: cursor, dateKey: dateKey(cursor), isoWeek: isoWeekNumber(cursor) } : null;
  const rightDayData = rightDay ? { date: rightDay, dateKey: dateKey(rightDay), isoWeek: isoWeekNumber(rightDay) } : null;

  return (
    <main className="mx-auto w-full max-w-[1800px] px-3 py-5 sm:px-5">
      <div className="mb-5">
        <h1 className="mb-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Weekly Family Planner</h1>
      </div>
      <WeekNavigation
        weekLabel={weekLabel}
        onJump={() => setJumpOpen(true)}
        onPrevious={() => setCursor((current) => current ? addDays(current, -7) : current)}
        onToday={() => setCursor(startOfDay(new Date()))}
        onNext={() => setCursor((current) => current ? addDays(current, 7) : current)}
      />

      {cursor && (
        <>
          <div className="day-page-turners">
            <button type="button" onClick={() => setCursor((current) => current ? addDays(current, -1) : current)}>&lt; Previous Day</button>
            <button type="button" onClick={() => setCursor((current) => current ? addDays(current, 1) : current)}>Next Day &gt;</button>
          </div>
          <nav className="mobile-day-switcher" aria-label="Choose day">
            {mobileDays.map((day) => (
              <button type="button" key={day.dateKey} className={dateKey(day.date) === dateKey(cursor) ? "active" : ""} onClick={() => setCursor(day.date)}>
                {day.date.toLocaleDateString("en-US", { weekday: "short" })}
              </button>
            ))}
          </nav>
          <div className="mobile-day-view">
            <DayCard day={leftDayData!} entries={effectiveEntries} onUpdateEntry={updateEntry} uploadMedia={uploadMedia} currentRole={currentRole} />
          </div>
          <div className="book-spread">
            <div className="book-page book-page-left">
              <DayCard day={leftDayData!} entries={effectiveEntries} onUpdateEntry={updateEntry} uploadMedia={uploadMedia} currentRole={currentRole} />
            </div>
            <div className="book-spine" aria-hidden="true" />
            <div className="book-page book-page-right">
              {rightDayData && <DayCard day={rightDayData} entries={effectiveEntries} onUpdateEntry={updateEntry} uploadMedia={uploadMedia} currentRole={currentRole} />}
            </div>
          </div>
        </>
      )}

      {jumpOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Jump to date">
          <div className="date-jump-modal">
            <h2>Jump to Date</h2>
            <label><span>Year</span><select value={jumpYear} onChange={(event) => setJumpYear(Number(event.target.value))}>
              {Array.from({ length: 21 }, (_, index) => jumpYear - 10 + index).map((year) => (
                <option key={year}>{year}</option>
              ))}
            </select></label>
            <div className="month-grid">
              {Array.from({ length: 12 }, (_, month) => (
                <button type="button" key={month} className={jumpMonth === month ? "active" : ""} onClick={() => setJumpMonth(month)}>
                  {new Date(jumpYear, month, 1).toLocaleDateString("en-US", { month: "short" })}
                </button>
              ))}
            </div>
            <div className="date-grid">
              {Array.from({ length: new Date(jumpYear, jumpMonth + 1, 0).getDate() }, (_, index) => index + 1).map((day) => (
                <button type="button" key={day} onClick={() => jumpToDate(new Date(jumpYear, jumpMonth, day))}>{day}</button>
              ))}
            </div>
            <button type="button" className="modal-close" onClick={() => setJumpOpen(false)}>Close</button>
          </div>
        </div>
      )}
      {activeAlarm && (
        <div className="alarm-alert" role="alertdialog" aria-modal="true">
          <strong>Alarm Alert</strong><p>{activeAlarm}</p>
          <button type="button" onClick={() => { stopAlarmSound(); setActiveAlarm(null); }}>Dismiss Alarm</button>
        </div>
      )}
    </main>
  );
}
