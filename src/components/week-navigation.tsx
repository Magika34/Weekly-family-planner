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
    <div className="rounded-2xl border border-slate-200 bg-white p-2 shadow-sm sm:p-3">
      <div className="mb-3 flex items-center justify-center gap-2 text-slate-700">
        <CalendarDays aria-hidden="true" className="h-5 w-5" />
        <button type="button" className="week-jump-badge" onClick={onJump} title="Jump to date">
          {weekLabel}
        </button>
      </div>
      <div className="week-navigation-buttons grid grid-cols-3 gap-1 sm:gap-2">
        <button
          type="button"
          onClick={onPrevious}
          className="planner-button week-nav-button"
        >
          <ChevronLeft aria-hidden="true" className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" />
          Previous Week
        </button>
        <button type="button" onClick={onToday} className="planner-button week-nav-button planner-button-primary">
          Today
        </button>
        <button type="button" onClick={onNext} className="planner-button week-nav-button">
          Next Week
          <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" />
        </button>
      </div>
    </div>
  );
}
