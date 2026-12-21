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
import { useRef, useState } from "react";
import { LiveCameraModal } from "./live-camera-modal";
import type { HourEntry, PlannerFile, PlannerPhoto } from "./planner-types";

type HourSlotProps = {
  hour: number;
  entry: HourEntry;
  onUpdate: (update: (entry: HourEntry) => HourEntry) => void;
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

function playTestChime() {
  const AudioContextClass =
    window.AudioContext ||
    (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) return;
  const context = new AudioContextClass();
  [523.25, 659.25, 783.99].forEach((frequency, index) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const start = context.currentTime + index * 0.18;
    oscillator.frequency.value = frequency;
    oscillator.type = "sine";
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.14, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.3);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + 0.32);
  });
  void context.close();
}

export function HourSlot({ hour, entry, onUpdate }: HourSlotProps) {
  const [open, setOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [alarmOpen, setAlarmOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [lightbox, setLightbox] = useState<PlannerPhoto | null>(null);
  const [processing, setProcessing] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const cameraFallbackRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const time = `${hour.toString().padStart(2, "0")}:00`;
  const defaultAlarm = `${hour.toString().padStart(2, "0")}:00`;
  const [alarmTime, setAlarmTime] = useState(entry.alarm ?? defaultAlarm);
  const hasContent =
    Boolean(entry.note?.trim()) ||
    Boolean(entry.photos?.length) ||
    Boolean(entry.files?.length) ||
    Boolean(entry.alarm);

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
      const dataUrl = await fileToDataUrl(compressed);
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
      const dataUrl = await fileToDataUrl(file);
      const attachment: PlannerFile = { id: id(), name: file.name, type: file.type, dataUrl };
      onUpdate((current) => ({ ...current, files: [...(current.files ?? []) , attachment] }));
    } finally {
      setProcessing(false);
    }
  };

  const minuteOptions = Array.from({ length: 12 }, (_, index) =>
    `${hour.toString().padStart(2, "0")}:${(index * 5).toString().padStart(2, "0")}`,
  );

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
              <div className="file-control" key={file.id}>
                <a href={file.dataUrl} download={file.name} className="file-badge">
                  <FileText aria-hidden="true" className="h-3.5 w-3.5" />
                  {file.name}
                </a>
                <button
                  type="button"
                  className="attachment-delete"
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
                <label>
                  <span>Time within hour</span>
                  <select value={alarmTime} onChange={(event) => setAlarmTime(event.target.value)}>
                    {minuteOptions.map((option) => <option key={option}>{option}</option>)}
                  </select>
                </label>
                <button type="button" onClick={playTestChime}><Volume2 aria-hidden="true" /> Test Sound</button>
                <button type="button" onClick={() => {
                  onUpdate((current) => ({ ...current, alarm: alarmTime }));
                  if ("Notification" in window && Notification.permission === "default") {
                    void Notification.requestPermission();
                  }
                }}>Save alarm</button>
                {entry.alarm && (
                  <button type="button" onClick={() => onUpdate((current) => ({ ...current, alarm: undefined }))}>
                    Remove
                  </button>
                )}
              </div>
            )}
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
    </>
  );
}
