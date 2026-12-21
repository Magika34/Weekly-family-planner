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
};

export type HourEntries = Record<string, HourEntry>;
