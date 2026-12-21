"use client";

import imageCompression from "browser-image-compression";
import {
  AlarmClock,
  Camera,
  FileText,
  ImagePlus,
  StickyNote,
  Trash2,
  Upload,
  Volume2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { playAlarmMelody } from "./alarm-sounds";
import { LiveCameraModal } from "./live-camera-modal";
import type { AlarmSound, HourEntry, PlannerFile, PlannerPhoto, RepeatType } from "./planner-types";

type HourSlotProps = {
  hour: number;
  entry: HourEntry;
  onUpdate: (update: (entry: HourEntry) => HourEntry) => void;
  uploadMedia?: (file: File) => Promise<string>;
  currentRole?: "owner" | "member";
};

function id() {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function fileToDataUrl(file: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export function HourSlot({ hour, entry, onUpdate, uploadMedia, currentRole }: HourSlotProps) {
  const [open, setOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [alarmOpen, setAlarmOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [lightbox, setLightbox] = useState<PlannerPhoto | null>(null);
  const [filePreview, setFilePreview] = useState<PlannerFile | null>(null);
  const [docxHtml, setDocxHtml] = useState("");
  const [processing, setProcessing] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const cameraFallbackRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const time = `${hour.toString().padStart(2, "0")}:00`;
  const defaultAlarm = `${hour.toString().padStart(2, "0")}:00`;
  const initialAlarm = entry.alarm ?? defaultAlarm;
  const [alarmHour24, initialAlarmMinute = "00"] = initialAlarm.split(":");
  const initialHour24 = Number(alarmHour24);
  const [alarmHour, setAlarmHour] = useState(
    String(initialHour24 % 12 || 12).padStart(2, "0"),
  );
  const [alarmMinute, setAlarmMinute] = useState(initialAlarmMinute);
  const [period, setPeriod] = useState<"AM" | "PM">(initialHour24 >= 12 ? "PM" : "AM");
  const [alarmSound, setAlarmSound] = useState<AlarmSound>(entry.alarmSound ?? "classic-bell");
  const hasContent =
    Boolean(entry.note?.trim()) ||
    Boolean(entry.photos?.length) ||
    Boolean(entry.files?.length) ||
    Boolean(entry.alarm);
  const protectedOwnerEntry =
    currentRole === "member" && entry.created_by_role === "owner";

  const processImage = async (file: File) => {
    setProcessing(true);
    try {
      let prepared: Blob = file;
      const isHeic =
        file.type.toLowerCase() === "image/heic" ||
        file.type.toLowerCase() === "image/heif" ||
        /\.hei(c|f)$/i.test(file.name);
      if (isHeic) {
        const heic2any = (await import("heic2any")).default;
        const converted = await heic2any({ blob: file, toType: "image/jpeg", quality: 0.85 });
        prepared = Array.isArray(converted) ? converted[0] : converted;
      }
      const imageFile =
        prepared instanceof File
          ? prepared
          : new File([prepared], "converted-image.jpg", { type: "image/jpeg" });
      const compressed = await imageCompression(imageFile, {
        maxSizeMB: 1,
        maxWidthOrHeight: 1600,
        useWebWorker: true,
        fileType: "image/jpeg",
      });
      const dataUrl = uploadMedia ? await uploadMedia(compressed) : await fileToDataUrl(compressed);
      const photo: PlannerPhoto = { id: id(), name: file.name, dataUrl };
      onUpdate((current) => ({ ...current, photos: [...(current.photos ?? []), photo] }));
    } finally {
      setProcessing(false);
    }
  };

  const addDocument = async (file: File) => {
    if (file.size > 5 * 1024 * 1024) return;
    setProcessing(true);
    try {
      const dataUrl = uploadMedia ? await uploadMedia(file) : await fileToDataUrl(file);
      const attachment: PlannerFile = { id: id(), name: file.name, type: file.type, dataUrl };
      onUpdate((current) => ({ ...current, files: [...(current.files ?? []) , attachment] }));
    } finally {
      setProcessing(false);
    }
  };

  const alarm24 = () => {
    let value = Number(alarmHour) % 12;
    if (period === "PM") value += 12;
    return `${String(value).padStart(2, "0")}:${String(Number(alarmMinute) % 60).padStart(2, "0")}`;
  };

  useEffect(() => {
    if (!filePreview) {
      return;
    }
    const name = filePreview.name.toLowerCase();
    if (name.endsWith(".docx")) {
      let cancelled = false;
      void (async () => {
        try {
          const previewFile = filePreview;
          const response = await fetch(previewFile.dataUrl);
          const arrayBuffer = await response.arrayBuffer();
          const mammoth = await import("mammoth/mammoth.browser");
          const result = await mammoth.convertToHtml({ arrayBuffer });
          if (!cancelled) setDocxHtml(result.value);
        } catch {
          if (!cancelled) {
            setDocxHtml(
              "<p>Preview unavailable for this Word file format—use the Download button below to open it.</p>",
            );
          }
        }
      })();
      return () => {
        cancelled = true;
      };
    }
  }, [filePreview]);

  const textPreview = useMemo(() => {
    if (!filePreview || !/\.(txt|csv|md)$/i.test(filePreview.name)) return "";
    try {
      const base64 = filePreview.dataUrl.split(",")[1] ?? "";
      return new TextDecoder().decode(
        Uint8Array.from(atob(base64), (char) => char.charCodeAt(0)),
      );
    } catch {
      return "";
    }
  }, [filePreview]);

  return (
    <>
      <div className={`hour-slot-wrap ${hasContent ? "hour-slot-wrap-filled" : ""}`}>
        <button
          type="button"
          className="hour-slot hour-slot-main"
          onClick={() => setOpen((current) => !current)}
          aria-expanded={open}
          aria-label={`${open ? "Close" : "Open"} actions at ${time}`}
        >
          <span className="hour-label">{time}</span>
          <span className="hour-summary">
            {entry.note?.trim() && (
              <span className="hour-note">
                <StickyNote aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                <span>{entry.note}</span>
              </span>
            )}
            {entry.alarm && (
              <span className="alarm-badge">
                <AlarmClock aria-hidden="true" className="h-3.5 w-3.5" />
                {entry.alarm}
              </span>
            )}
            {protectedOwnerEntry && <span className="repeat-badge">From Owner</span>}
            {entry.repeat && entry.repeat !== "none" && (
              <span className="repeat-badge">
                🔁 Repeats {entry.repeat === "week" ? "Weekly" : entry.repeat === "month" ? "Monthly" : "Yearly"}
              </span>
            )}
          </span>
        </button>

        {(entry.photos?.length || entry.files?.length) ? (
          <div className="hour-attachments">
            {entry.photos?.map((photo) => (
              <div className="photo-control" key={photo.id}>
                <button type="button" className="photo-thumb-button" onClick={() => setLightbox(photo)}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo.dataUrl} alt={photo.name} className="hour-photo" />
                </button>
                <button
                  type="button"
                  className="attachment-delete"
                  disabled={protectedOwnerEntry}
                  onClick={() =>
                    onUpdate((current) => ({
                      ...current,
                      photos: current.photos?.filter((item) => item.id !== photo.id),
                    }))
                  }
                  aria-label={`Delete ${photo.name}`}
                >
                  <Trash2 aria-hidden="true" />
                </button>
              </div>
            ))}
            {entry.files?.map((file) => (
              <div className="file-control max-w-full min-w-0" key={file.id}>
                <button type="button" className="file-badge min-w-0 max-w-full" onClick={() => setFilePreview(file)}>
                  <FileText aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                  <span className="min-w-0 truncate">{file.name}</span>
                </button>
                <button
                  type="button"
                  className="attachment-delete"
                  disabled={protectedOwnerEntry}
                  onClick={() =>
                    onUpdate((current) => ({
                      ...current,
                      files: current.files?.filter((item) => item.id !== file.id),
                    }))
                  }
                  aria-label={`Delete ${file.name}`}
                >
                  <X aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        ) : null}

        {open && (
          <section className="action-drawer" aria-label={`Actions for ${time}`}>
            <div className="drawer-heading">
              <strong>{time} actions</strong>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close actions">
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
            {processing && <p className="processing-message">Processing…</p>}
            <div className="drawer-actions">
              <button type="button" onClick={() => setNoteOpen((current) => !current)}>
                <StickyNote aria-hidden="true" /><span>Add Note</span>
              </button>
              <button type="button" onClick={() => imageInputRef.current?.click()}>
                <ImagePlus aria-hidden="true" /><span>Add Image</span>
              </button>
              <button type="button" onClick={() => setCameraOpen(true)}>
                <Camera aria-hidden="true" /><span>Take Image</span>
              </button>
              <button type="button" onClick={() => fileInputRef.current?.click()}>
                <Upload aria-hidden="true" /><span>Add File</span>
              </button>
              <button type="button" onClick={() => setAlarmOpen((current) => !current)}>
                <AlarmClock aria-hidden="true" /><span>Set Alarm/Reminder</span>
              </button>
            </div>

            <input ref={imageInputRef} type="file" accept="image/*,.heic,.heif" hidden onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void processImage(file);
              event.currentTarget.value = "";
            }} />
            <input ref={cameraFallbackRef} type="file" accept="image/*" hidden onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void processImage(file);
              event.currentTarget.value = "";
            }} />
            <input ref={fileInputRef} type="file" accept=".pdf,.doc,.docx,.txt,.xlsx" hidden onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void addDocument(file);
              event.currentTarget.value = "";
            }} />

            {noteOpen && (
              <label className="drawer-editor">
                <span>Quick note</span>
                <textarea value={entry.note ?? ""} onChange={(event) =>
                  onUpdate((current) => ({ ...current, note: event.target.value }))
                } rows={3} placeholder={`Note for ${time}`} />
                <button type="button" onClick={() => onUpdate((current) => ({ ...current, note: "" }))}>
                  Clear Note
                </button>
              </label>
            )}
            {alarmOpen && (
              <div className="alarm-editor">
                <div className="alarm-time-inputs">
                  <label><span>HH</span><input type="number" min="1" max="12" value={alarmHour}
                    onChange={(event) => setAlarmHour(event.target.value.padStart(2, "0"))} /></label>
                  <span className="time-colon">:</span>
                  <label><span>MM</span><input type="number" min="0" max="59" value={alarmMinute}
                    onChange={(event) => setAlarmMinute(event.target.value.padStart(2, "0").slice(-2))} /></label>
                  <div className="period-toggle">
                    <button type="button" className={period === "AM" ? "active" : ""} onClick={() => setPeriod("AM")}>AM</button>
                    <button type="button" className={period === "PM" ? "active" : ""} onClick={() => setPeriod("PM")}>PM</button>
                  </div>
                </div>
                <label>
                  <span>Alarm sound</span>
                  <select value={alarmSound} onChange={(event) => setAlarmSound(event.target.value as AlarmSound)}>
                    <option value="classic-bell">Classic Bell</option>
                    <option value="gentle-chime">Gentle Chime</option>
                    <option value="digital-beep">Digital Beep</option>
                    <option value="morning-harp">Morning Harp</option>
                  </select>
                </label>
                <div className="alarm-action-buttons">
                  <button type="button" onClick={() => void playAlarmMelody(alarmSound)}><Volume2 aria-hidden="true" /> Test Sound</button>
                  <button type="button" onClick={() => {
                    onUpdate((current) => ({ ...current, alarm: alarm24(), alarmSound }));
                    if ("Notification" in window && Notification.permission === "default") {
                      void Notification.requestPermission();
                    }
                  }}>Save Alarm</button>
                </div>
                {entry.alarm && (
                  <button type="button" onClick={() => onUpdate((current) => ({ ...current, alarm: undefined }))}>
                    Remove
                  </button>
                )}
              </div>
            )}
            <label className="repeat-control">
              <span>Repeat</span>
              <select
                value={entry.repeat ?? "none"}
                onChange={(event) =>
                  onUpdate((current) => ({ ...current, repeat: event.target.value as RepeatType }))
                }
              >
                <option value="none">Does not repeat</option>
                <option value="week">Every Week</option>
                <option value="month">Every Month</option>
                <option value="year">Every Year (Birthday/Anniversary)</option>
              </select>
            </label>
            <button
              type="button"
              className="clear-hour"
              disabled={protectedOwnerEntry}
              onClick={() => {
                if (window.confirm("Clear everything for this hour?")) {
                  onUpdate(() => ({}));
                }
              }}
            >
              Clear Everything for This Hour
            </button>
          </section>
        )}
      </div>

      {cameraOpen && (
        <LiveCameraModal
          onCapture={(file) => {
            setCameraOpen(false);
            void processImage(file);
          }}
          onFallback={() => {
            setCameraOpen(false);
            cameraFallbackRef.current?.click();
          }}
          onClose={() => setCameraOpen(false)}
        />
      )}
      {lightbox && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Image viewer">
          <div className="lightbox-modal">
            <button type="button" className="lightbox-close" onClick={() => setLightbox(null)} aria-label="Close image viewer">
              <X aria-hidden="true" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={lightbox.dataUrl} alt={lightbox.name} />
          </div>
        </div>
      )}
      {filePreview && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="File preview">
          <div className="file-preview-modal">
            <div className="modal-heading">
              <h2 className="min-w-0 truncate">{filePreview.name}</h2>
              <button type="button" className="shrink-0" onClick={() => setFilePreview(null)} aria-label="Close file preview"><X aria-hidden="true" /></button>
            </div>
            {filePreview.type.startsWith("image/") ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={filePreview.dataUrl} alt={filePreview.name} />
            ) : /\.pdf$/i.test(filePreview.name) ? (
              <iframe src={filePreview.dataUrl} title={filePreview.name} />
            ) : /\.docx$/i.test(filePreview.name) ? (
              <div
                className="docx-preview"
                dangerouslySetInnerHTML={{ __html: docxHtml || "Converting document…" }}
              />
            ) : /\.(txt|csv|md)$/i.test(filePreview.name) ? (
              <pre className="text-preview">{textPreview}</pre>
            ) : (
              <div className="unsupported-preview">Preview not available. Use Download to open this file.</div>
            )}
            <div className="file-preview-footer">
              <a className="download-button" href={filePreview.dataUrl} download={filePreview.name}>Download</a>
              <button type="button" className="preview-close-button" onClick={() => setFilePreview(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
