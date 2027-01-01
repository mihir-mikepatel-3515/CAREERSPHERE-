"use client";

import {useEffect,useRef,useState} from "react";
import Image from "next/image";
import {Camera,ChevronDown,Download,Trash2,Upload} from "lucide-react";
import {getCurrentMember} from "@/lib/memberAuth";
import {accountPhoto} from "@/lib/documentPhoto";
import {deleteProfilePhoto,getProfilePhotoBlob,saveProfilePhoto} from "@/lib/profilePhotoStorage";
import {commitApprovedProfile,getProfileData} from "@/lib/profileManager";
import {latestProfileState} from "@/lib/supabase/userDataSync";
import styles from "./DashboardPhoto.module.css";

export default function DashboardPhoto({profile,refresh}) {
  const input=useRef(null);
  const wrapRef=useRef(null);
  const [menuOpen,setMenuOpen]=useState(false);
  const [busy,setBusy]=useState("");
  const [error,setError]=useState("");
  const [preview,setPreview]=useState(null);
  const owner=getCurrentMember()?.id;
  const ref=accountPhoto(profile);
  const hasUploadedPhoto=Boolean(profile?.personalInfo?.profilePhoto);

  useEffect(()=>{
    if (!ref) return;
    let active=true;
    let url;
    async function load() {
      let blob;
      if (ref.startsWith("idb:")) blob=await getProfilePhotoBlob(ref);
      else if (ref.startsWith("data:")) {
        const [header,encoded]=ref.split(",");
        blob=new Blob([Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))],{type:header.slice(5,-7)});
      }
      else {
        const src=ref===getCurrentMember()?.accountPhoto
          ? "/api/profile/photo?account=google" : ref;
        const response=await fetch(src,{signal:AbortSignal.timeout(15000)});
        if (!response.ok) throw Error();
        blob=await response.blob();
      }
      if (!blob) throw Error();
      url=URL.createObjectURL(blob);
      if (!active) URL.revokeObjectURL(url);
      else setPreview({ref,url,type:blob.type});
    }
    load().catch(()=>{if(active)setPreview({ref,url:""});});
    return ()=>{active=false;if(url)URL.revokeObjectURL(url);};
  },[ref]);

  useEffect(()=>{
    if (!menuOpen) return;
    function onPointerDown(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setMenuOpen(false);
    }
    function onKeyDown(e) {
      if (e.key==="Escape") setMenuOpen(false);
    }
    document.addEventListener("pointerdown",onPointerDown);
    document.addEventListener("keydown",onKeyDown);
    return ()=>{
      document.removeEventListener("pointerdown",onPointerDown);
      document.removeEventListener("keydown",onKeyDown);
    };
  },[menuOpen]);

  async function upload(e) {
    const file=e.target.files?.[0];
    e.target.value="";
    setMenuOpen(false);
    if (!file || busy || !owner) return;
    setBusy("Uploading…");
    setError("");
    let photo;
    try {
      photo=await saveProfilePhoto(file);
      await latestProfileState(owner);
      if (getCurrentMember()?.id!==owner) throw Error("Session changed. Sign in again.");
      const latest=getProfileData();
      await commitApprovedProfile({...latest,personalInfo:{...latest.personalInfo,profilePhoto:photo}});
      photo="";
      refresh();
    } catch (err) {
      if (photo) await deleteProfilePhoto(photo);
      setError(err.message || "Could not save your photo. Please retry.");
    } finally {setBusy("");}
  }

  async function remove() {
    setMenuOpen(false);
    if (!owner || busy || !window.confirm("Remove your profile photo?")) return;
    setBusy("Removing…");
    setError("");
    try {
      await latestProfileState(owner);
      if (getCurrentMember()?.id!==owner) throw Error("Session changed. Sign in again.");
      const latest=getProfileData();
      const previous=latest.personalInfo?.profilePhoto;
      if (!previous) return;
      await commitApprovedProfile({...latest,personalInfo:{...latest.personalInfo,profilePhoto:""}});
      refresh();
      if (!await deleteProfilePhoto(previous) && accountPhoto(latest).startsWith("/api/profile/photo?")) {
        setError("Photo removed from your profile. The stored file could not be removed.");
      }
    } catch (err) {
      setError(err.message || "Could not remove your photo. Please retry.");
    } finally {setBusy("");}
  }

  async function download() {
    setMenuOpen(false);
    setBusy("Downloading…");
    setError("");
    try {
      const link=document.createElement("a");
      link.download="Profile_Photo." + ({ "image/png":"png","image/webp":"webp","image/jpeg":"jpg" }[preview.type] || "jpg");
      link.href=preview.url;
      link.click();
    } catch {setError("Unable to download this photo. Refresh and retry.");}
    finally {setBusy("");}
  }

  const ready=ref && preview?.ref===ref;
  return (
    <div ref={wrapRef} className={styles.photo}>
      <input hidden type="file" aria-label="Profile photo file" accept="image/png,image/jpeg,image/webp" ref={input} onChange={upload}/>
      <button
        type="button"
        className={styles.trigger}
        disabled={!!busy || !owner}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        onClick={()=>setMenuOpen((prev)=>!prev)}
      >
        {ready && preview.url ? (
          <Image unoptimized src={preview.url} alt="" width={24} height={24} onError={()=>setPreview({ref,url:""})}/>
        ) : (
          <Camera size={15} aria-hidden="true"/>
        )}
        <span>{busy || "Change Photo"}</span>
        <ChevronDown size={14} aria-hidden="true"/>
      </button>
      {menuOpen && (
        <div role="menu" aria-label="Profile photo actions" className={styles.menu}>
          <button
            type="button"
            role="menuitem"
            className={styles.menuItem}
            disabled={!!busy || !owner}
            onClick={()=>{setMenuOpen(false);input.current?.click();}}
          >
            <Upload size={15} aria-hidden="true"/>
            <span>{ref ? "Replace Profile Photo" : "Upload Profile Photo"}</span>
          </button>
          {ready && preview.url && (
            <button
              type="button"
              role="menuitem"
              className={styles.menuItem}
              disabled={!!busy}
              onClick={download}
            >
              <Download size={15} aria-hidden="true"/>
              <span>Download Photo</span>
            </button>
          )}
          {hasUploadedPhoto && (
            <button
              type="button"
              role="menuitem"
              className={`${styles.menuItem} ${styles.menuDanger}`}
              disabled={!!busy || !owner}
              onClick={remove}
            >
              <Trash2 size={15} aria-hidden="true"/>
              <span>Remove Profile Photo</span>
            </button>
          )}
        </div>
      )}
      {(error || (ready && !preview.url)) && (
        <small role="alert" className={styles.alert}>{error || "Photo unavailable. Choose another photo."}</small>
      )}
    </div>
  );
}
