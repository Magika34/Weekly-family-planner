"use client";

import { Camera, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type LiveCameraModalProps = {
  onCapture: (file: File) => void;
  onFallback: () => void;
  onClose: () => void;
};

export function LiveCameraModal({ onCapture, onFallback, onClose }: LiveCameraModalProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const start = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch {
        if (!cancelled) {
          setError("Camera permission or access is unavailable.");
        }
      }
    };
    void start();
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const capture = () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.drawImage(video, 0, 0);
    canvas.toBlob((blob) => {
      if (blob) onCapture(new File([blob], `camera-${Date.now()}.jpg`, { type: "image/jpeg" }));
    }, "image/jpeg", 0.9);
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Live camera">
      <div className="camera-modal">
        <div className="modal-heading">
          <h2>Take Image</h2>
          <button type="button" onClick={onClose} aria-label="Close camera">
            <X aria-hidden="true" />
          </button>
        </div>
        {error ? (
          <div className="camera-error">
            <p>{error}</p>
            <button type="button" onClick={onFallback}>Choose photo instead</button>
          </div>
        ) : (
          <video ref={videoRef} autoPlay playsInline muted />
        )}
        {!error && (
          <button type="button" className="capture-button" onClick={capture}>
            <Camera aria-hidden="true" />
            Capture Photo
          </button>
        )}
      </div>
    </div>
  );
}
