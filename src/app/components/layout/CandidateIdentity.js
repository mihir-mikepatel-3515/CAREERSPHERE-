"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { documentPhoto } from "@/lib/documentPhoto";
import { getProfilePhoto } from "@/lib/profilePhotoStorage";

function initials(name) {
  const words = name.replace(/\([^)]*\)/g, " ").match(/\p{L}+/gu) || ["C"];
  return [words[0], ...(words.length > 1 ? [words.at(-1)] : [])]
    .map(word => Array.from(word)[0].toUpperCase()).join("");
}

function Avatar({ photo, name }) {
  const [blobUrl, setBlobUrl] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!photo.startsWith("idb:")) return;
    let disposed = false;
    let url;
    getProfilePhoto(photo).then(objectUrl => {
      if (!objectUrl) return;
      if (disposed) return URL.revokeObjectURL(objectUrl);
      url = objectUrl;
      setBlobUrl(url);
    }).catch(() => { if (!disposed) setFailed(true); });
    return () => {
      disposed = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [photo]);
  const src = photo.startsWith("idb:") ? blobUrl : documentPhoto(photo);
  return (
    <span className="cs-avatar" aria-hidden="true">
      {src && !failed ? (
        <Image unoptimized src={src} alt="" width={36} height={36} onError={() => setFailed(true)} />
      ) : initials(name)}
    </span>
  );
}

export default function CandidateIdentity({ name, photo, role = "Candidate", open, onClose, onToggle }) {
  const source = typeof photo === "string" ? photo.trim() : "";
  return (
    <>
      <Link className="cs-header-profile" href="/candidate/dashboard" onClick={onClose}
        title={name + " — Dashboard"}>
        <Avatar key={source} name={name} photo={source} />
        <span className="cs-header-profile-info">
          <strong title={name}>{name}</strong>
          <span>{role}</span>
        </span>
      </Link>
      <button type="button" className="cs-account-toggle" aria-label="Account menu"
        aria-expanded={open} aria-controls={open ? "cs-profile-dropdown" : undefined} onClick={onToggle}>
        <ChevronDown size={16} />
      </button>
    </>
  );
}
