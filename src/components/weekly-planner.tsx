"use client";

import { useEffect, useMemo, useState } from "react";
import { DayCard, type DayData } from "./day-card";
import { WeekNavigation } from "./week-navigation";

const NOTES_STORAGE_KEY = "weekly-family-planner-hour-notes";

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
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [hasLoadedNotes, setHasLoadedNotes] = useState(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setWeekStart(mondayFor(new Date()));
      try {
        const stored = window.localStorage.getItem(NOTES_STORAGE_KEY);
        if (stored) setNotes(JSON.parse(stored) as Record<string, string>);
      } catch {
        // Keep the planner usable if stored data is unavailable or malformed.
      } finally {
        setHasLoadedNotes(true);
      }
    });

    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!hasLoadedNotes) return;
    window.localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notes));
  }, [hasLoadedNotes, notes]);

  const days = useMemo<DayData[]>(
    () => weekStart
      ? Array.from({ length: 7 }, (_, index) => {
          const date = addDays(weekStart, index);
          return { date, dateKey: dateKey(date), isoWeek: isoWeekNumber(date) };
        })
      : [],
    [weekStart],
  );

  const changeWeek = (amount: number) =>
    setWeekStart((current) => (current ? addDays(current, amount * 7) : current));

  const changeNote = (dayKey: string, hour: number, note: string) => {
    const key = `${dayKey}-${hour}`;
    setNotes((current) => ({ ...current, [key]: note }));
  };

  const weekEnd = weekStart ? addDays(weekStart, 6) : null;
  const weekLabel = weekStart && weekEnd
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
        onToday={() => setWeekStart(mondayFor(new Date()))}
        onNext={() => changeWeek(1)}
      />
      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4 2xl:grid-cols-7">
        {days.map((day) => (
          <DayCard key={day.dateKey} day={day} notes={notes} onNoteChange={changeNote} />
        ))}
      </div>
    </main>
  );
}
