"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Download, Loader2, RotateCcw, Trash2, Upload } from "lucide-react";
import { saveProfilePhoto } from "@/lib/profilePhotoStorage";
import s from "./ResumePhotoManager.module.css";

const MAX_DIM = 1200;

async function compressImageIfNeeded(file) {
  if (!file || typeof document === "undefined") return file;
  if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) return file;
  // Already compact enough to upload directly without re-encoding.
  if (file.size <= 700 * 1024) return file;

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const scale = Math.min(1, MAX_DIM / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) return resolve(file);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const targetMime = file.type === "image/png" ? "image/jpeg" : file.type;
      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= file.size) return resolve(file);
          const ext = targetMime === "image/webp" ? "webp" : "jpg";
          const baseName = (file.name || "resume-photo").replace(/\.[^.]+$/, "");
          resolve(new File([blob], `${baseName}.${ext}`, { type: targetMime }));
        },
        targetMime,
        0.84
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}

export default function ResumePhotoManager({
  photoUrl = "",
  accountPhotoUrl = "",
  showPhoto = true,
  photoEnabled = true,
  onUpload,
  onDelete,
  onResetAccount,
  onToggleShow,
  uploading = false,
  setUploading,
}) {
  const inputRef = useRef(null);
  const cardRef = useRef(null);
  const changeBtnRef = useRef(null);
  const [error, setError] = useState("");
  const [downloading, setDownloading] = useState(false);
  const [highlighted, setHighlighted] = useState(false);

  useEffect(() => {
    let timer;
    const handleFocusRequest = () => {
      if (cardRef.current) {
        cardRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      setHighlighted(true);
      clearTimeout(timer);
      timer = setTimeout(() => setHighlighted(false), 3000);
      setTimeout(() => {
        try {
          changeBtnRef.current?.focus({ preventScroll: true });
        } catch {
          // ignore
        }
      }, 280);
    };
    window.addEventListener("careersphere:focus-resume-photo", handleFocusRequest);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("careersphere:focus-resume-photo", handleFocusRequest);
    };
  }, []);

  async function handleFileChange(event) {
    const rawFile = event.target.files?.[0];
    event.target.value = "";
    if (!rawFile) return;
    setError("");
    if (!/^image\/(jpeg|png|webp)$/i.test(rawFile.type)) {
      setError("Please select a JPG, PNG, or WebP image.");
      return;
    }
    setUploading?.(true);
    try {
      const processed = await compressImageIfNeeded(rawFile);
      const durableUrl = await saveProfilePhoto(processed);
      onUpload?.(durableUrl);
    } catch (err) {
      setError(err?.message || "Unable to upload photo.");
    } finally {
      setUploading?.(false);
    }
  }

  async function handleDownload() {
    if (!photoUrl || downloading) return;
    setDownloading(true);
    setError("");
    try {
      let res = await fetch(photoUrl).catch(() => null);
      if (!res || !res.ok) {
        res = await fetch(`/api/profile/photo?ref=${encodeURIComponent(photoUrl)}`);
      }
      if (!res.ok) throw new Error("Could not download photo.");
      const blob = await res.blob();
      const ext = blob.type === "image/png" ? "png" : blob.type === "image/webp" ? "webp" : "jpg";
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `resume-photo.${ext}`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    } catch (err) {
      setError(err?.message || "Unable to download photo.");
    } finally {
      setDownloading(false);
    }
  }

  function handleDelete() {
    if (!photoUrl) return;
    if (!window.confirm("Remove this photo from this resume? Your account profile photo and other saved resumes will remain unchanged.")) {
      return;
    }
    setError("");
    onDelete?.();
  }

  return (
    <div
      id="resume-photo-manager"
      ref={cardRef}
      className={`${s.card} ${highlighted ? s.cardHighlight : ""}`}
      data-highlighted={highlighted ? "true" : undefined}
    >
      <button
        type="button"
        className={s.previewBtn}
        disabled={uploading}
        aria-label={photoUrl ? "Change resume photo" : "Upload resume photo"}
        onClick={() => inputRef.current?.click()}
      >
        {photoUrl ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photoUrl} alt="Resume profile preview" className={s.previewImg} />
            <span className={s.overlay} aria-hidden="true">
              {uploading ? <Loader2 size={15} className={s.spin} /> : <Camera size={15} />}
              <span>{uploading ? "Saving…" : "Change"}</span>
            </span>
          </>
        ) : (
          <>
            {uploading ? <Loader2 size={18} className={s.spin} /> : <Upload size={18} />}
            <span className={s.placeholderText}>{uploading ? "Saving…" : "Upload Photo"}</span>
          </>
        )}
      </button>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={handleFileChange}
      />

      <div className={s.body}>
        <div className={s.titleRow}>
          <strong>Resume Photo</strong>
          {photoEnabled && photoUrl && (
            <label className={s.toggleRow}>
              <input
                type="checkbox"
                checked={showPhoto}
                onChange={(e) => onToggleShow?.(e.target.checked)}
              />
              <span>Show in resume</span>
            </label>
          )}
        </div>

        <p className={s.hint}>
          {photoEnabled
            ? "JPG, PNG, or WebP · Automatically compressed to fit Supabase limits."
            : "This template is photo-free. Your photo setting is preserved for photo-enabled designs."}
        </p>

        <div className={s.btnRow}>
          <button
            ref={changeBtnRef}
            type="button"
            className={s.btn}
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
          >
            {uploading ? <Loader2 size={13} className={s.spin} /> : photoUrl ? <Camera size={13} /> : <Upload size={13} />}
            <span>{uploading ? "Uploading…" : photoUrl ? "Change Photo" : "Upload Photo"}</span>
          </button>

          {photoUrl && (
            <>
              <button
                type="button"
                className={s.btn}
                disabled={uploading || downloading}
                onClick={handleDownload}
              >
                {downloading ? <Loader2 size={13} className={s.spin} /> : <Download size={13} />}
                <span>Download</span>
              </button>

              <button
                type="button"
                className={s.btnDanger}
                disabled={uploading}
                onClick={handleDelete}
              >
                <Trash2 size={13} />
                <span>Delete</span>
              </button>
            </>
          )}

          {accountPhotoUrl && accountPhotoUrl !== photoUrl && (
            <button
              type="button"
              className={s.btn}
              disabled={uploading}
              onClick={() => onResetAccount?.()}
            >
              <RotateCcw size={13} />
              <span>Use Account Photo</span>
            </button>
          )}
        </div>

        {error && <p className={s.error} role="alert">{error}</p>}
      </div>
    </div>
  );
}
