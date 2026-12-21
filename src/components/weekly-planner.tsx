"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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

export function WeeklyPlanner() {
  const [weekStart, setWeekStart] = useState<Date | null>(null);
  const [entries, setEntries] = useState<HourEntries>({});
  const [hasLoadedEntries, setHasLoadedEntries] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);
  const [activeAlarm, setActiveAlarm] = useState<string | null>(null);
  const triggeredAlarms = useRef(new Set<string>());
  const alarmSoundInterval = useRef<number | null>(null);

  const stopAlarmSound = useCallback(() => {
    if (alarmSoundInterval.current !== null) {
      window.clearInterval(alarmSoundInterval.current);
      alarmSoundInterval.current = null;
    }
  }, []);

  const playRepeatingChime = useCallback(() => {
    stopAlarmSound();
    const AudioContextClass =
      window.AudioContext ||
      (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass();
    const chime = () => {
      [523.25, 659.25, 783.99].forEach((frequency, index) => {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        const start = context.currentTime + index * 0.16;
        oscillator.frequency.value = frequency;
        oscillator.type = "sine";
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.16, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);
        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.start(start);
        oscillator.stop(start + 0.3);
      });
    };
    chime();
    alarmSoundInterval.current = window.setInterval(chime, 1800);
  }, [stopAlarmSound]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setWeekStart(mondayFor(new Date()));
      try {
        const stored = window.localStorage.getItem(ENTRIES_STORAGE_KEY);
        if (stored) {
          setEntries(JSON.parse(stored) as HourEntries);
        } else {
          const legacy = window.localStorage.getItem(LEGACY_NOTES_KEY);
          if (legacy) {
            const legacyNotes = JSON.parse(legacy) as Record<string, string>;
            const migrated: HourEntries = {};
            Object.entries(legacyNotes).forEach(([key, note]) => {
              migrated[key] = { note };
            });
            setEntries(migrated);
          }
        }
      } catch {
        // Keep the planner usable if stored data is unavailable or malformed.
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

  useEffect(() => {
    const checkAlarms = () => {
      const now = new Date();
      const nowKey = dateKey(now);
      const time = `${now.getHours().toString().padStart(2, "0")}:${now
        .getMinutes()
        .toString()
        .padStart(2, "0")}`;
      Object.entries(entries).forEach(([key, entry]) => {
        if (!entry.alarm || !key.startsWith(nowKey)) return;
        if (entry.alarm !== time) return;
        if (triggeredAlarms.current.has(key)) return;
        triggeredAlarms.current.add(key);
        playRepeatingChime();
        setActiveAlarm(entry.note?.trim() || `Reminder at ${time}`);
        if ("Notification" in window && Notification.permission === "granted") {
          new Notification("Weekly Family Planner reminder", {
            body: entry.note || `Reminder at ${time}`,
          });
        }
      });
    };
    checkAlarms();
    const interval = window.setInterval(checkAlarms, 1_000);
    return () => window.clearInterval(interval);
  }, [entries, playRepeatingChime]);

  const days = useMemo<DayData[]>(
    () =>
      weekStart
        ? Array.from({ length: 7 }, (_, index) => {
            const date = addDays(weekStart, index);
            return { date, dateKey: dateKey(date), isoWeek: isoWeekNumber(date) };
          })
        : [],
    [weekStart],
  );

  const changeWeek = (amount: number) =>
    setWeekStart((current) => {
      setPageIndex(0);
      return current ? addDays(current, amount * 7) : current;
    });

  const updateEntry = (
    key: string,
    update: (entry: HourEntries[string]) => HourEntries[string],
  ) => {
    setEntries((current) => ({ ...current, [key]: update(current[key] ?? {}) }));
  };

  const weekEnd = weekStart ? addDays(weekStart, 6) : null;
  const weekLabel =
    weekStart && weekEnd
      ? `${weekStart.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        })} - ${weekEnd.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })} · ISO Week ${isoWeekNumber(weekStart)}`
      : "Loading week...";

  return (
    <main className="mx-auto w-full max-w-[1800px] px-3 py-5 sm:px-5">
      <div className="mb-5">
        <h1 className="mb-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Weekly Family Planner
        </h1>
        <p className="text-sm text-slate-600">24/7 at a glance</p>
      </div>
      <WeekNavigation
        weekLabel={weekLabel}
        onPrevious={() => changeWeek(-1)}
        onToday={() => {
          setWeekStart(mondayFor(new Date()));
          setPageIndex(0);
        }}
        onNext={() => changeWeek(1)}
      />

      {days.length > 0 && (
        <>
          <div className="day-page-turners">
            <button type="button" onClick={() => setPageIndex((current) => Math.max(0, current - 1))} disabled={pageIndex === 0}>
              &lt; Previous Day
            </button>
            <span>{days[pageIndex]?.date.toLocaleDateString("en-US", { weekday: "long" })}</span>
            <button type="button" onClick={() => setPageIndex((current) => Math.min(6, current + 1))} disabled={pageIndex === 6}>
              Next Day &gt;
            </button>
          </div>
          <nav className="mobile-day-switcher" aria-label="Choose day">
            {days.map((day, index) => (
              <button
                type="button"
                key={day.dateKey}
                className={pageIndex === index ? "active" : ""}
                onClick={() => setPageIndex(index)}
              >
                {day.date.toLocaleDateString("en-US", { weekday: "short" })}
              </button>
            ))}
          </nav>

          <div className="mobile-day-view">
            <DayCard day={days[pageIndex]} entries={entries} onUpdateEntry={updateEntry} />
          </div>

          <div className="book-spread">
            <div className="book-page book-page-left">
              {days[pageIndex] && (
                <DayCard day={days[pageIndex]} entries={entries} onUpdateEntry={updateEntry} />
              )}
            </div>
            <div className="book-spine" aria-hidden="true" />
            <div className="book-page book-page-right">
              {days[pageIndex + 1] && (
                <DayCard day={days[pageIndex + 1]} entries={entries} onUpdateEntry={updateEntry} />
              )}
            </div>
          </div>
        </>
      )}
      {activeAlarm && (
        <div className="alarm-alert" role="alertdialog" aria-modal="true">
          <strong>Alarm Alert</strong>
          <p>{activeAlarm}</p>
          <button type="button" onClick={() => {
            stopAlarmSound();
            setActiveAlarm(null);
          }}>Dismiss Alarm</button>
        </div>
      )}
    </main>
  );
}
