"use client";

import { StickyNote } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type HourSlotProps = {
  hour: number;
  dateKey: string;
  note: string;
  onNoteChange: (dateKey: string, hour: number, note: string) => void;
};

export function HourSlot({ hour, dateKey, note, onNoteChange }: HourSlotProps) {
  const [isEditing, setIsEditing] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const time = `${hour.toString().padStart(2, "0")}:00`;
  const hasNote = note.trim().length > 0;

  useEffect(() => {
    if (isEditing) {
      textareaRef.current?.focus();
    }
  }, [isEditing]);

  if (!isEditing && hasNote) {
    return (
      <button
        type="button"
        onClick={() => setIsEditing(true)}
        className="hour-slot hour-slot-filled"
        aria-label={`Edit note at ${time}`}
      >
        <span className="hour-label">{time}</span>
        <span className="hour-note">
          <StickyNote aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span className="whitespace-pre-wrap">{note}</span>
        </span>
      </button>
    );
  }

  if (isEditing) {
    return (
      <div className="hour-slot hour-slot-editing">
        <label htmlFor={`${dateKey}-${hour}`} className="hour-label">
          {time}
        </label>
        <textarea
          ref={textareaRef}
          id={`${dateKey}-${hour}`}
          value={note}
          onChange={(event) => onNoteChange(dateKey, hour, event.target.value)}
          onBlur={() => setIsEditing(false)}
          onKeyDown={(event) => {
            if (event.key === "Escape") setIsEditing(false);
          }}
          rows={3}
          placeholder="Add a quick note..."
          className="hour-textarea"
        />
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setIsEditing(true)}
      className="hour-slot hour-slot-empty"
      aria-label={`Add note at ${time}`}
    >
      <span className="hour-label">{time}</span>
      <span className="hour-empty-action">Add note</span>
    </button>
  );
}
