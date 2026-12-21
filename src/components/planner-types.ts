export type PlannerPhoto = {
  id: string;
  name: string;
  dataUrl: string;
};

export type PlannerFile = {
  id: string;
  name: string;
  type: string;
  dataUrl: string;
};

export type HourEntry = {
  note?: string;
  photos?: PlannerPhoto[];
  files?: PlannerFile[];
  alarm?: string;
  alarmSound?: AlarmSound;
  repeat?: RepeatType;
  sourceKey?: string;
  created_by?: string;
  created_by_role?: "owner" | "member";
};

export type RepeatType = "none" | "week" | "month" | "year";
export type AlarmSound = "classic-bell" | "gentle-chime" | "digital-beep" | "morning-harp";

export type HourEntries = Record<string, HourEntry>;
