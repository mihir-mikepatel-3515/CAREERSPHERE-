
"use client";
import VoiceInput from "@/app/components/speech/VoiceInput";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";

import {
  Camera,
  Loader2,
  UserRound,
  Upload,
  Trash2,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

import {
  saveProfilePhoto,
  getProfilePhoto,
  deleteProfilePhoto,
} from "@/lib/profilePhotoStorage";

function getInitials(name) {
  const words = String(name || "").replace(/\([^)]*\)/g, " ").match(/\p{L}+/gu) || ["C"];
  return [words[0], ...(words.length > 1 ? [words.at(-1)] : [])]
    .map((word) => Array.from(word)[0].toUpperCase())
    .join("");
}

export default function PersonalInformationForm({
  value = {},
  onChange,
  remainingOnly = false,
  baselineValue = null,
}) {
  const baseline = baselineValue || value || {};
  const hasSaved = (field) => Boolean(String(baseline?.[field] || "").trim());
  const showField = (field) => !remainingOnly || !hasSaved(field);
  const fileInputRef = useRef(null);
  const previewUrlRef = useRef("");

  const [photoPreview, setPhotoPreview] = useState("");
  const [photoLoading, setPhotoLoading] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const [photoMessage, setPhotoMessage] = useState("");

  function replacePreview(url) {
    const oldUrl = previewUrlRef.current;

    if (oldUrl && oldUrl.startsWith("blob:")) {
      URL.revokeObjectURL(oldUrl);
    }

    previewUrlRef.current =
      url?.startsWith("blob:") ? url : "";

    setPhotoPreview(url || "");
  }

  // Restore saved photo.
  useEffect(() => {
    let cancelled = false;
    let loadedObjectUrl = "";

    async function loadSavedPhoto() {
      await Promise.resolve();
      if (cancelled) return;
      setPhotoError("");

      const reference = value.profilePhoto;

      if (!reference) {
        setPhotoPreview("");
        return;
      }

      if (reference.startsWith("http")) {
        setPhotoPreview(reference);
        return;
      }

      if (!reference.startsWith("idb:")) {
        setPhotoPreview("");
        return;
      }

      try {
        const url = await getProfilePhoto(reference);

        if (cancelled) {
          if (url) URL.revokeObjectURL(url);
          return;
        }

        if (url) {
          loadedObjectUrl = url;
          previewUrlRef.current = url;
          setPhotoPreview(url);
        } else {
          setPhotoPreview("");
          setPhotoError("Saved profile photo was not found.");
        }
      } catch (error) {
        if (!cancelled) {
          console.error("Unable to load profile photo:", error);
          setPhotoError("Unable to load your saved photo.");
        }
      }
    }

    loadSavedPhoto();

    return () => {
      cancelled = true;

      if (loadedObjectUrl) {
        URL.revokeObjectURL(loadedObjectUrl);

        if (previewUrlRef.current === loadedObjectUrl) {
          previewUrlRef.current = "";
        }
      }
    };
  }, [value.profilePhoto]);

  // Clean up preview URL when component unmounts.
  useEffect(() => {
    return () => {
      const url = previewUrlRef.current;

      if (url?.startsWith("blob:")) {
        URL.revokeObjectURL(url);
      }

      previewUrlRef.current = "";
    };
  }, []);

  function updateField(field, fieldValue) {
    onChange?.({
      ...value,
      [field]: fieldValue,
    });
  }

  async function handlePhotoChange(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    setPhotoError("");
    setPhotoMessage("");

    try {
      setPhotoLoading(true);

      const newReference = await saveProfilePhoto(file, value.profilePhoto);

      const previewUrl = newReference.startsWith("http")
        ? newReference
        : URL.createObjectURL(file);

      replacePreview(previewUrl);

      updateField("profilePhoto", newReference);

      setPhotoMessage("Profile photo uploaded. Save this section to persist it.");
    } catch (error) {
      console.error("Profile photo upload failed:", error);

      setPhotoError(
        error.message || "Unable to save your photo."
      );
    } finally {
      setPhotoLoading(false);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  async function handleRemovePhoto() {
    if (photoLoading) return;

    setPhotoError("");
    setPhotoMessage("");

    const previous = value.profilePhoto;
    if (previous) {
      await deleteProfilePhoto(previous).catch(() => {});
    }

    replacePreview("");
    updateField("profilePhoto", "");

    setPhotoMessage("Profile photo removed. Save this section to confirm.");
  }

  return (
    <div className="cs-personal-form">
      <div className="cs-form-section-heading">
        <div>
          <h2>Personal Information</h2>
          <p>
            Add your basic information so companies and
            recruiters can identify and contact you.
          </p>
        </div>
      </div>

      <div className="cs-profile-photo-section">
        <div className="cs-profile-photo-preview">
          {photoPreview ? (
            <Image
              src={photoPreview}
              alt="Profile preview"
              width={96}
              height={96}
              unoptimized
            />
          ) : value.fullName ? (
            <span style={{ fontSize: 28, fontWeight: 700, color: "var(--accent-primary, #2563eb)" }}>
              {getInitials(value.fullName)}
            </span>
          ) : (
            <UserRound size={42} />
          )}
        </div>

        <div className="cs-profile-photo-actions">
          <h3>Profile Photo</h3>

          <p>
            JPG, PNG, or WebP · Max 5 MB · Used in photo-enabled resumes and your portfolio.
          </p>

          <div className="cs-profile-photo-buttons">
            <button
              type="button"
              className="cs-secondary-button"
              onClick={() => fileInputRef.current?.click()}
              disabled={photoLoading}
            >
              {photoLoading ? (
                <Loader2 size={16} className="cs-spin" />
              ) : photoPreview ? (
                <Camera size={16} />
              ) : (
                <Upload size={16} />
              )}

              {photoLoading
                ? "Saving Photo..."
                : photoPreview
                  ? "Replace Photo"
                  : "Upload Photo"}
            </button>

            {photoPreview && (
              <button
                type="button"
                className="cs-danger-text-button"
                onClick={() => {
                  if (window.confirm("Remove your profile photo? Photo-enabled resumes and portfolios inheriting it will switch to initials or no photo.")) {
                    handleRemovePhoto();
                  }
                }}
                disabled={photoLoading}
              >
                <Trash2 size={16} />
                Remove Photo
              </button>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
            onChange={handlePhotoChange}
            hidden
          />

          {photoMessage && (
            <p className="cs-photo-success">
              <CheckCircle2 size={15} />
              {photoMessage}
            </p>
          )}

          {photoError && (
            <p className="cs-photo-error">
              <AlertCircle size={15} />
              {photoError}
            </p>
          )}
        </div>
      </div>

      {remainingOnly && (
        <p className="cs-form-note">
          Only missing personal information fields are shown below. Fields already saved in your Master Profile are kept intact.
        </p>
      )}

      <div className="cs-form-grid">
        {showField("fullName") && (
          <div className="cs-form-field">
            <label htmlFor="profile-full-name">
              Full Name <span>*</span>
            </label>

            <VoiceInput ariaLabel="Voice Input for full name">
              <input
                id="profile-full-name"
                type="text"
                placeholder="Enter your full name"
                value={value.fullName || ""}
                onChange={(event) =>
                  updateField("fullName", event.target.value)
                }
              />
            </VoiceInput>
          </div>
        )}

        {showField("email") && (
          <div className="cs-form-field">
            <label htmlFor="profile-email">
              Email Address <span>*</span>
            </label>

            <input
              id="profile-email"
              type="email"
              placeholder="Enter your email address"
              value={value.email || ""}
              onChange={(event) =>
                updateField("email", event.target.value)
              }
            />
          </div>
        )}

        {showField("mobile") && (
          <div className="cs-form-field">
            <label htmlFor="profile-mobile">
              Mobile Number <span>*</span>
            </label>

            <input
              id="profile-mobile"
              type="tel"
              placeholder="Enter your mobile number"
              value={value.mobile || ""}
              onChange={(event) =>
                updateField("mobile", event.target.value)
              }
            />
          </div>
        )}

        {showField("location") && (
          <div className="cs-form-field">
            <label htmlFor="profile-location">
              Current Location
            </label>

            <VoiceInput ariaLabel="Voice Input for current location">
              <input
                id="profile-location"
                type="text"
                placeholder="City, State, Country"
                value={value.location || ""}
                onChange={(event) =>
                  updateField("location", event.target.value)
                }
              />
            </VoiceInput>
          </div>
        )}

        {showField("dateOfBirth") && (
          <div className="cs-form-field">
            <label htmlFor="profile-dob">
              Date of Birth
            </label>

            <input
              id="profile-dob"
              type="date"
              value={value.dateOfBirth || ""}
              onChange={(event) =>
                updateField("dateOfBirth", event.target.value)
              }
            />
          </div>
        )}

        {showField("gender") && (
          <div className="cs-form-field">
            <label htmlFor="profile-gender">
              Gender
            </label>

            <select
              id="profile-gender"
              value={value.gender || ""}
              onChange={(event) =>
                updateField("gender", event.target.value)
              }
            >
              <option value="">Prefer not to say</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Non-binary">Non-binary</option>
              <option value="Other">Other</option>
            </select>
          </div>
        )}
      </div>

      <p className="cs-form-note">
        <Camera size={15} />
        Your profile photo is optional and will not reduce
        your profile completion percentage if you choose
        not to upload one.
      </p>
    </div>
  );
}
