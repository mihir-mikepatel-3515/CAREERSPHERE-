"use client";

import {useEffect,useRef,useState} from "react";
import Image from "next/image";
import {Camera,Download,Trash2} from "lucide-react";
import {getCurrentMember} from "@/lib/memberAuth";
import {accountPhoto} from "@/lib/documentPhoto";
import {deleteProfilePhoto,getProfilePhotoBlob,saveProfilePhoto} from "@/lib/profilePhotoStorage";
import {commitApprovedProfile,getProfileData} from "@/lib/profileManager";
import {latestProfileState} from "@/lib/supabase/userDataSync";
import styles from "./DashboardPhoto.module.css";

export default function DashboardPhoto({profile,refresh}) {
  const input=useRef(null);
  const [busy,setBusy]=useState("");
  const [error,setError]=useState("");
  const [preview,setPreview]=useState(null);
  const owner=getCurrentMember()?.id;
  const ref=accountPhoto(profile);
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
  async function upload(e) {
    const file=e.target.files?.[0];
    e.target.value="";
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
  return <div className={styles.photo}>
    <input hidden type="file" aria-label="Profile photo file" accept="image/png,image/jpeg,image/webp" ref={input} onChange={upload}/>
    <button type="button" disabled={!!busy || !owner} onClick={()=>input.current?.click()}>
      {ready && preview.url ? <Image unoptimized src={preview.url} alt="" width={38} height={38}
        onError={()=>setPreview({ref,url:""})}/> : <Camera size={18}/>}
      {busy || (ref ? "Change photo" : "Upload photo")}
    </button>
    {ready && preview.url && <button type="button" disabled={!!busy} onClick={download} aria-label="Download profile photo" title="Download profile photo"><Download size={17}/> Download</button>}
    {profile?.personalInfo?.profilePhoto && <button type="button" disabled={!!busy || !owner} onClick={remove}>
      <Trash2 size={17} aria-hidden="true"/> Remove profile photo
    </button>}
    {(error || (ready && !preview.url)) && <small role="alert">{error || "Photo unavailable. Choose another photo."}</small>}
  </div>;
}
