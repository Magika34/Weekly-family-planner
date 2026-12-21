"use client";

import { HourSlot } from "./hour-slot";
import type { HourEntries } from "./planner-types";

export type DayData = {
  date: Date;
  dateKey: string;
  isoWeek: number;
};

type DayCardProps = {
  day: DayData;
  entries: HourEntries;
  onUpdateEntry: (key: string, update: (entry: HourEntries[string]) => HourEntries[string]) => void;
  uploadMedia?: (file: File) => Promise<string>;
  currentRole?: "owner" | "member";
};

export function DayCard({ day, entries, onUpdateEntry, uploadMedia, currentRole }: DayCardProps) {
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
            entry={entries[`${day.dateKey}-${hour}`] ?? {}}
            onUpdate={(update) => onUpdateEntry(`${day.dateKey}-${hour}`, update)}
            uploadMedia={uploadMedia}
            currentRole={currentRole}
          />
        ))}
      </div>
    </section>
  );
}
