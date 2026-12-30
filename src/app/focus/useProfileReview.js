"use client";

import {useEffect,useRef,useState} from "react";
import {getCurrentMember} from "@/lib/memberAuth";

const pending = items => items.filter(i=>!i.saved && !i.rejected);

export default function useProfileReview(enabled, setItems, report) {
  const queue = useRef(Promise.resolve());
  const session = useRef(null);
  const timer = useRef(null);
  const [ready,setReady] = useState(!enabled);
  const [count,setCount] = useState(0);

  useEffect(()=>{
    if (!enabled) return;
    let active = true;
    async function restore() {
      const owner = getCurrentMember()?.id;
      if (!owner || session.current) return;
      try {
        const res = await fetch("/api/profile/review",{cache:"no-store"});
        if (!res.ok) throw Error();
        const {review,owner:authenticated} = await res.json();
        if (!active || owner!==getCurrentMember()?.id || session.current) return;
        if (authenticated!==owner) throw Error();
        const items = pending(review?.items || []);
        session.current = {owner,revision:review?.revision || null,dirty:null};
        setItems(items);
        setCount(items.length);
        setReady(true);
      } catch {
        if (active) report("Unable to load remaining approvals. Refresh to retry.");
      }
    }
    restore();
    window.addEventListener("careersphere-user-data-ready",restore);
    return ()=>{
      active=false;
      window.removeEventListener("careersphere-user-data-ready",restore);
    };
  },[enabled,report,setItems]);

  function write(payload) {
    const state = session.current;
    const task = queue.current.then(async()=>{
      if (!state || state.owner!==getCurrentMember()?.id) throw Error("Session changed. Refresh to continue.");
      const body=JSON.stringify({owner:state.owner,revision:state.revision,...payload});
      const res = await fetch("/api/profile/review", {
        method:"POST",headers:{"Content-Type":"application/json"},
        body,keepalive:body.length<15000,signal:AbortSignal.timeout(45000)
      });
      const result = await res.json();
      if (!res.ok) throw Error(result.message || "Review could not be saved.");
      if (state.owner!==getCurrentMember()?.id) throw Error("Session changed.");
      state.revision=result.revision;
      if (state.dirty===payload.items) state.dirty=null;
      setCount(pending(result.items).length);
      return result.items;
    });
    queue.current=task.catch(()=>{});
    return task;
  }

  async function flush() {
    clearTimeout(timer.current);
    await queue.current;
    if (session.current?.dirty) await write({items:session.current.dirty});
  }

  function edit(items,typing=false) {
    setItems(items);
    const state=session.current;
    state.dirty=pending(items);
    // Coalesce edits made while a previous write is in flight.
    const draft=state.dirty;
    clearTimeout(timer.current);
    const save=()=>queue.current.then(()=>{
      if (draft===state.dirty) write({items:draft}).catch(e=>report(e.message));
    });
    if (typing) timer.current=setTimeout(save,300);
    else save();
  }

  return {ready,count,write,flush,edit};
}
