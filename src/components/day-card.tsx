"use client";

import { HourSlot } from "./hour-slot";

export type DayData = {
  date: Date;
  dateKey: string;
  isoWeek: number;
};

type DayCardProps = {
  day: DayData;
  notes: Record<string, string>;
  onNoteChange: (dateKey: string, hour: number, note: string) => void;
};

export function DayCard({ day, notes, onNoteChange }: DayCardProps) {
  const dayName = day.date.toLocaleDateString("en-US", { weekday: "long" });
  const dateLabel = day.date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });

  return (
    <section
      className="notebook-page"
      aria-label={`${dayName}, ${dateLabel}, ISO week ${day.isoWeek}`}
    >
      <header className="notebook-header">
        <div>
          <p className="notebook-day">{dayName}</p>
          <p className="notebook-date">{dateLabel}</p>
        </div>
        <p className="notebook-week">Week {day.isoWeek}</p>
      </header>
      <div className="hour-list">
        {Array.from({ length: 24 }, (_, hour) => (
          <HourSlot
            key={hour}
            hour={hour}
            dateKey={day.dateKey}
            note={notes[`${day.dateKey}-${hour}`] ?? ""}
            onNoteChange={onNoteChange}
          />
        ))}
      </div>
    </section>
  );
}
