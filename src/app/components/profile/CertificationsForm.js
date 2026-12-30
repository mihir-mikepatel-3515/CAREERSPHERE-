
"use client";

import VoiceInput from "@/app/components/speech/VoiceInput";
import { useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Save,
  X,
  Award,
  ExternalLink,
} from "lucide-react";

const EMPTY_CERTIFICATE = {
  certificateName: "",
  issuingOrganization: "",
  credentialId: "",
  credentialUrl: "",
  issueDate: "",
  expiryDate: "",
  doesNotExpire: false,
  credentialType: "Certification",
  skillsCovered: "",
  description: "",
  additionalNotes: "",
};

const CREDENTIAL_TYPES = [
  "Certification",
  "Professional License",
  "Course Certificate",
  "Training Certificate",
  "Diploma",
  "Other",
];

function createId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return `cert-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function CertificateField({
  label,
  name,
  value,
  onChange,
  type = "text",
  placeholder = "",
  disabled = false,
}) {
  const inputEl = (
    <input
      type={type}
      name={name}
      value={value ?? ""}
      onChange={onChange}
      placeholder={placeholder}
      disabled={disabled}
    />
  );
  return (
    <label className="cs-cert-field">
      <span>{label}</span>
      {type === "text" ? (
        <VoiceInput disabled={disabled} ariaLabel={`Voice Input for ${label}`}>
          {inputEl}
        </VoiceInput>
      ) : (
        inputEl
      )}
    </label>
  );
}

function CertificateTextarea({ label, name, value, onChange, placeholder }) {
  return (
    <label className="cs-cert-field cs-cert-full">
      <span>{label}</span>
      <VoiceInput multiline ariaLabel={`Voice Input for ${label}`}>
        <textarea
          name={name}
          value={value ?? ""}
          onChange={onChange}
          placeholder={placeholder}
          rows={4}
        />
      </VoiceInput>
    </label>
  );
}

export default function CertificationsForm({ formData = {}, onChange }) {
  const certificates = Array.isArray(formData.certifications)
    ? formData.certifications
    : [];

  const [editingId, setEditingId] = useState(null);
  const [certificate, setCertificate] = useState({ ...EMPTY_CERTIFICATE });
  const [error, setError] = useState("");

  function updateCertificates(updatedCertificates) {
    onChange({
      ...formData,
      certifications: updatedCertificates,
    });
  }

  function handleChange(event) {
    const { name, value, type, checked } = event.target;

    setCertificate((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  function startAdd() {
    setCertificate({ ...EMPTY_CERTIFICATE });
    setEditingId("new");
    setError("");
  }

  function startEdit(item) {
    setCertificate({
      ...EMPTY_CERTIFICATE,
      ...item,
    });
    setEditingId(item.id);
    setError("");
  }

  function resetForm() {
    setCertificate({ ...EMPTY_CERTIFICATE });
    setEditingId(null);
    setError("");
  }

  function handleSave(event) {
    event.preventDefault();

    if (!certificate.certificateName.trim()) {
      setError("Please enter the certificate or license name.");
      return;
    }

    if (!certificate.issuingOrganization.trim()) {
      setError("Please enter the issuing organization.");
      return;
    }

    const savedCertificate = {
      ...certificate,
      id:
        editingId && editingId !== "new"
          ? editingId
          : createId(),
      expiryDate: certificate.doesNotExpire
        ? ""
        : certificate.expiryDate,
    };

    const updatedCertificates =
      editingId && editingId !== "new"
        ? certificates.map((item) =>
            item.id === editingId ? savedCertificate : item
          )
        : [...certificates, savedCertificate];

    updateCertificates(updatedCertificates);
    resetForm();
  }

  function handleDelete(id) {
    const confirmed = window.confirm(
      "Delete this certificate? It will be removed when you save this profile step."
    );

    if (!confirmed) return;

    updateCertificates(certificates.filter((item) => item.id !== id));

    if (editingId === id) {
      resetForm();
    }
  }

  return (
    <section className="cs-cert-form">
      <div className="cs-cert-intro">
        <div className="cs-cert-intro-icon">
          <Award size={23} />
        </div>

        <div>
          <h2>Certifications & Licenses</h2>
          <p>
            Add your professional certifications, licenses, course
            certificates and other credentials. These can strengthen
            your resume and demonstrate your expertise.
          </p>
        </div>
      </div>

      {!editingId && (
        <button
          type="button"
          className="cs-cert-add-button"
          onClick={startAdd}
        >
          <Plus size={18} />
          Add Certification
        </button>
      )}

      {editingId && (
        <form className="cs-cert-editor" onSubmit={handleSave}>
          <div className="cs-cert-editor-heading">
            <div>
              <h3>
                {editingId === "new"
                  ? "Add Certification or License"
                  : "Edit Certification or License"}
              </h3>
              <p>Enter the details exactly as shown on your credential.</p>
            </div>

            <button
              type="button"
              className="cs-cert-icon-button"
              onClick={resetForm}
              aria-label="Close certificate form"
            >
              <X size={19} />
            </button>
          </div>

          <div className="cs-cert-grid">
            <CertificateField
              label="Certificate / License Name *"
              name="certificateName"
              value={certificate.certificateName}
              onChange={handleChange}
              placeholder="e.g. AWS Certified Solutions Architect"
            />

            <CertificateField
              label="Issuing Organization *"
              name="issuingOrganization"
              value={certificate.issuingOrganization}
              onChange={handleChange}
              placeholder="e.g. Amazon Web Services"
            />

            <label className="cs-cert-field">
              <span>Credential Type</span>
              <select
                name="credentialType"
                value={certificate.credentialType}
                onChange={handleChange}
              >
                {CREDENTIAL_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>

            <CertificateField
              label="Credential ID"
              name="credentialId"
              value={certificate.credentialId}
              onChange={handleChange}
              placeholder="Enter credential ID if available"
            />

            <CertificateField
              label="Issue Date"
              name="issueDate"
              value={certificate.issueDate}
              onChange={handleChange}
              type="date"
            />

            <CertificateField
              label="Expiry Date"
              name="expiryDate"
              value={certificate.doesNotExpire ? "" : certificate.expiryDate}
              onChange={handleChange}
              type="date"
              disabled={Boolean(certificate.doesNotExpire)}
            />

            <label className="cs-cert-current">
              <input
                type="checkbox"
                name="doesNotExpire"
                checked={Boolean(certificate.doesNotExpire)}
                onChange={handleChange}
              />
              <span>This credential does not expire</span>
            </label>

            <CertificateField
              label="Verification URL"
              name="credentialUrl"
              value={certificate.credentialUrl}
              onChange={handleChange}
              placeholder="https://..."
            />

            <CertificateTextarea
              label="Skills Covered"
              name="skillsCovered"
              value={certificate.skillsCovered}
              onChange={handleChange}
              placeholder="e.g. Cloud architecture, networking, security"
            />

            <CertificateTextarea
              label="Description"
              name="description"
              value={certificate.description}
              onChange={handleChange}
              placeholder="Describe the certification, course or license."
            />

            <CertificateTextarea
              label="Additional Notes"
              name="additionalNotes"
              value={certificate.additionalNotes}
              onChange={handleChange}
              placeholder="Any additional credential information."
            />
          </div>

          {error && <p className="cs-cert-error">{error}</p>}

          <div className="cs-cert-form-actions">
            <button
              type="button"
              className="cs-cert-cancel"
              onClick={resetForm}
            >
              Cancel
            </button>

            <button type="submit" className="cs-cert-save">
              <Save size={17} />
              Save Credential
            </button>
          </div>
        </form>
      )}

      <div className="cs-cert-records">
        <div className="cs-cert-records-heading">
          <h3>Your Certifications & Licenses</h3>
          <span>{certificates.length} record(s)</span>
        </div>

        {certificates.length === 0 ? (
          <div className="cs-cert-empty">
            <Award size={31} />
            <h3>No certifications added yet</h3>
            <p>
              Add any relevant professional certification, license or
              course certificate. You can also skip this section for now.
            </p>

            {!editingId && (
              <button type="button" onClick={startAdd}>
                <Plus size={17} />
                Add Your First Credential
              </button>
            )}
          </div>
        ) : (
          <div className="cs-cert-list">
            {certificates.map((item) => (
              <article className="cs-cert-card" key={item.id}>
                <div className="cs-cert-card-top">
                  <div className="cs-cert-card-icon">
                    <Award size={20} />
                  </div>

                  <div className="cs-cert-card-title">
                    <h4>{item.certificateName}</h4>
                    <p>{item.issuingOrganization}</p>
                  </div>

                  <div className="cs-cert-card-actions">
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      aria-label="Edit certification"
                      title="Edit"
                    >
                      <Pencil size={16} />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      aria-label="Delete certification"
                      title="Delete"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>

                <div className="cs-cert-meta">
                  {item.credentialType && <span>{item.credentialType}</span>}
                  {item.credentialId && (
                    <span>ID: {item.credentialId}</span>
                  )}
                </div>

                <p className="cs-cert-dates">
                  Issued: {item.issueDate || "Not specified"}
                  {" · "}
                  {item.doesNotExpire
                    ? "Does not expire"
                    : `Expires: ${item.expiryDate || "Not specified"}`}
                </p>

                {item.skillsCovered && (
                  <p className="cs-cert-description">
                    <strong>Skills:</strong> {item.skillsCovered}
                  </p>
                )}

                {item.description && (
                  <p className="cs-cert-description">{item.description}</p>
                )}

                {item.credentialUrl && (
                  <a
                    className="cs-cert-verification-link"
                    href={item.credentialUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <ExternalLink size={15} />
                    Verify Credential
                  </a>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
