"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

const DocumentView = dynamic(() => import("./ResumeDocumentView"), { ssr:false });

// Only decorative thumbnails use this component. Editors and printed pages render immediately.
export default function DeferredPreview(props) {
  const anchor = useRef(null);
  const [visible,setVisible] = useState(false);
  useEffect(()=>{
    const frame = anchor.current?.parentElement?.parentElement;
    if (!frame || !("IntersectionObserver" in window)) {
      queueMicrotask(()=>setVisible(true));
      return;
    }
    const observer = new IntersectionObserver(entries=>{
      if (entries.some(entry=>entry.isIntersecting)) {
        observer.disconnect();
        setVisible(true);
      }
    },{rootMargin:"300px"});
    observer.observe(frame);
    return ()=>observer.disconnect();
  },[]);
  return visible ? <DocumentView {...props}/> : <span ref={anchor} aria-hidden="true"/>;
}
