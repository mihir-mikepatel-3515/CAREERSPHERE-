
"use client";

import { useRef, useState } from "react";

import {
  UploadCloud,
  FileText,
  X,
  FileCheck2,
  LoaderCircle,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";

import { extractProfileFromDocument } from "@/lib/profileExtraction";

export default function DocumentUpload({
  onFileSelected,
  onAnalyze,
  aiSelection,
}) {
  const inputRef = useRef(null);

  const [selectedFile, setSelectedFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleFile(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    setError("");
    setSuccess("");

    const allowedExtensions = [".pdf", ".docx"];

    const extension = file.name
      .slice(file.name.lastIndexOf("."))
      .toLowerCase();

    if (!allowedExtensions.includes(extension)) {
      setError("Please select a PDF or DOCX document.");
      event.target.value = "";
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError("File size must be less than 10 MB.");
      event.target.value = "";
      return;
    }

    if (file.size === 0) {
      setError("The selected document is empty.");
      event.target.value = "";
      return;
    }

    setSelectedFile(file);
    onFileSelected?.(file);

    if (typeof onAnalyze !== "function") {
      setError("Document extraction handler is not connected yet.");
      return;
    }

    try {
      setLoading(true);

      const extraction = await extractProfileFromDocument(file, aiSelection);
      const proposals = extraction.proposals;

      if (!Array.isArray(proposals) || proposals.length === 0) {
        setError("No profile information was found in this document.");
        return;
      }

      const result = await onAnalyze(
        proposals,
        "DOCUMENT_UPLOAD"
      );

      if (result === false || result?.success === false) {
        setError(
          result?.message ||
            "Unable to submit extracted information for review."
        );
        return;
      }

      setSuccess(
        `${proposals.length} suggestions are ready for your review.${
          extraction.fallbackUsed
            ? ` Generated with ${extraction.provider} fallback.`
            : ""
        }`
      );
    } catch (error) {
      setError(
        error.message || "Unable to extract document information."
      );
    } finally {
      setLoading(false);
    }
  }

  function removeFile() {
    if (loading) return;

    setSelectedFile(null);
    setError("");
    setSuccess("");

    if (inputRef.current) {
      inputRef.current.value = "";
    }

    onFileSelected?.(null);
  }

  return (
    <section className="cs-upload-panel">
      <div className="cs-input-method-heading">
        <div className="cs-upload-icon">
          <UploadCloud size={23} />
        </div>

        <div>
          <h2>Upload Your Existing CV</h2>

          <p>
            Already have a resume? Upload it to extract your
            career information.
          </p>
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.docx"
        onChange={handleFile}
        hidden
        disabled={loading}
      />

      {!selectedFile ? (
        <button
          type="button"
          className="cs-upload-dropzone"
          onClick={() => inputRef.current?.click()}
          disabled={loading}
        >
          <UploadCloud size={32} />

          <strong>Click to browse your documents</strong>

          <span>PDF or DOCX · Maximum 10 MB</span>
        </button>
      ) : (
        <div className="cs-selected-file">
          <FileText size={25} />

          <div>
            <strong>{selectedFile.name}</strong>

            <span>
              {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
            </span>
          </div>

          {loading ? (
            <LoaderCircle size={19} className="cs-spin" />
          ) : (
            <button
              type="button"
              onClick={removeFile}
              aria-label="Remove selected document"
            >
              <X size={18} />
            </button>
          )}
        </div>
      )}

      {loading && (
        <div className="cs-upload-status">
          <LoaderCircle size={17} className="cs-spin" />
          Extracting document information...
        </div>
      )}

      {error && (
        <div className="cs-upload-message error">
          <AlertCircle size={17} />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="cs-upload-message success">
          <CheckCircle2 size={17} />
          <span>{success}</span>
        </div>
      )}

      {selectedFile && !loading && !error && !success && (
        <div className="cs-upload-status">
          <FileCheck2 size={17} />
          Document selected and ready.
        </div>
      )}
    </section>
  );
}
