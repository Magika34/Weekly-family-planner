"use client";

import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";

type WeekNavigationProps = {
  weekLabel: string;
  onPrevious: () => void;
  onToday: () => void;
  onNext: () => void;
  onJump: () => void;
};

export function WeekNavigation({
  weekLabel,
  onPrevious,
  onToday,
  onNext,
  onJump,
}: WeekNavigationProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
      <div className="mb-3 flex items-center justify-center gap-2 text-slate-700">
        <CalendarDays aria-hidden="true" className="h-5 w-5" />
        <button type="button" className="week-jump-badge" onClick={onJump} title="Jump to date">
          {weekLabel}
        </button>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <button
          type="button"
          onClick={onPrevious}
          className="planner-button"
        >
          <ChevronLeft aria-hidden="true" className="h-5 w-5" />
          Previous Week
        </button>
        <button type="button" onClick={onToday} className="planner-button planner-button-primary">
          Today
        </button>
        <button type="button" onClick={onNext} className="planner-button">
          Next Week
          <ChevronRight aria-hidden="true" className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
