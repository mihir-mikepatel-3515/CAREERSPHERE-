
"use client";

import { useEffect, useRef, useState } from "react";
import {
  Camera,
  UserRound,
  Upload,
  Trash2,
  CheckCircle2,
} from "lucide-react";

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

export default function PersonalInformationForm({
  value = {},
  onChange,
  onSave,
  onSkip,
}) {
  const fileInputRef = useRef(null);

  const [photoPreview, setPhotoPreview] = useState(
    value.profilePhoto || ""
  );

  const [photoError, setPhotoError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");

  useEffect(() => {
    setPhotoPreview(value.profilePhoto || "");
  }, [value.profilePhoto]);

  function updateField(field, fieldValue) {
    onChange?.({
      ...value,
      [field]: fieldValue,
    });

    setSaveMessage("");
  }

  function handlePhotoChange(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    setPhotoError("");

    if (!ALLOWED_TYPES.includes(file.type)) {
      setPhotoError("Please select a JPG, PNG or WebP image.");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setPhotoError("Photo size must be 5 MB or less.");
      event.target.value = "";
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      const imageData = reader.result;

      setPhotoPreview(imageData);

      updateField("profilePhoto", imageData);
    };

    reader.onerror = () => {
      setPhotoError("Unable to read this image. Please try again.");
    };

    reader.readAsDataURL(file);
  }

  function removePhoto() {
    setPhotoPreview("");
    updateField("profilePhoto", "");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }

    setPhotoError("");
  }

  async function handleSave() {
    setSaving(true);
    setSaveMessage("");

    try {
      if (onSave) {
        await onSave(value);
      }

      setSaveMessage("Personal information saved successfully.");
    } catch (error) {
      setSaveMessage(
        error.message || "Unable to save your information."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="cs-panel cs-form-panel cs-personal-step">
      <div className="cs-form-section-heading">
        <div className="cs-form-heading-icon">
          <UserRound size={20} />
        </div>

        <div>
          <p className="cs-eyebrow">STEP 1 OF 25</p>
          <h2>Personal Information</h2>
          <p>
            Tell us about yourself. This information helps create
            your professional identity.
          </p>
        </div>
      </div>

      {/* PROFILE PHOTO */}
      <div className="cs-photo-upload-section">
        <div className="cs-photo-preview">
          {photoPreview ? (
            <img
              src={photoPreview}
              alt="Profile preview"
            />
          ) : (
            <UserRound size={42} />
          )}
        </div>

        <div className="cs-photo-details">
          <h3>Profile Photo</h3>

          <p>
            Upload a clear, professional photograph.
            This is optional.
          </p>

          <div className="cs-photo-actions">
            <button
              type="button"
              className="cs-secondary-button"
              onClick={() => fileInputRef.current?.click()}
            >
              <Camera size={17} />
              {photoPreview ? "Change Photo" : "Upload Photo"}
            </button>

            {photoPreview && (
              <button
                type="button"
                className="cs-photo-remove-button"
                onClick={removePhoto}
              >
                <Trash2 size={16} />
                Remove
              </button>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            hidden
            onChange={handlePhotoChange}
          />

          <small>JPG, PNG or WebP · Maximum 5 MB</small>

          {photoError && (
            <p className="cs-form-error">{photoError}</p>
          )}
        </div>
      </div>

      {/* PERSONAL DETAILS */}
      <div className="cs-form-grid">
        <div className="cs-field">
          <label htmlFor="profile-full-name">
            Full Name <span>*</span>
          </label>

          <input
            id="profile-full-name"
            type="text"
            value={value.fullName || ""}
            onChange={(event) =>
              updateField("fullName", event.target.value)
            }
            placeholder="Enter your full name"
          />
        </div>

        <div className="cs-field">
          <label htmlFor="profile-email">
            Email Address <span>*</span>
          </label>

          <input
            id="profile-email"
            type="email"
            value={value.email || ""}
            onChange={(event) =>
              updateField("email", event.target.value)
            }
            placeholder="name@example.com"
          />
        </div>

        <div className="cs-field">
          <label htmlFor="profile-mobile">
            Mobile Number <span>*</span>
          </label>

          <input
            id="profile-mobile"
            type="tel"
            value={value.mobile || ""}
            onChange={(event) =>
              updateField("mobile", event.target.value)
            }
            placeholder="Enter mobile number"
          />
        </div>

        <div className="cs-field">
          <label htmlFor="profile-location">
            Current Location
          </label>

          <input
            id="profile-location"
            type="text"
            value={value.location || ""}
            onChange={(event) =>
              updateField("location", event.target.value)
            }
            placeholder="City, State, Country"
          />
        </div>

        <div className="cs-field">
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

        <div className="cs-field">
          <label htmlFor="profile-gender">
            Gender (Optional)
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
      </div>

      {/* SAVE STATUS */}
      {saveMessage && (
        <p className="cs-personal-save-message" role="status">
          <CheckCircle2 size={16} />
          {saveMessage}
        </p>
      )}

      {/* ACTIONS */}
      <div className="cs-wizard-actions">
        <button
          type="button"
          className="cs-secondary-button"
          onClick={onSkip}
        >
          Skip for Now
        </button>

        <button
          type="button"
          className="cs-primary-button"
          onClick={handleSave}
          disabled={saving}
        >
          {saving ? "Saving..." : "Save Information"}
        </button>
      </div>
    </section>
  );
}
