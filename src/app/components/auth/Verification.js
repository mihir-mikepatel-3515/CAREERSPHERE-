"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import styles from "./Verification.module.css";

export default function Verification({stage,form,updateField,error,loading,submitRegistration,nextQuery=""}) {
  const [digits,setDigits] = useState(Array(5).fill(""));
  const [seconds,setSeconds] = useState(stage.retry);
  const [visible,setVisible] = useState(false);
  const inputs = useRef([]);
  const {step} = stage;
  useEffect(()=>{
    if (!seconds) return;
    const timer = setTimeout(()=>setSeconds(seconds-1),1000);
    return ()=>clearTimeout(timer);
  },[seconds]);
  if (step==="done") return <section role="status" className={styles.panel}>
    <h2>Account created</h2>Your account has been created successfully. Please sign in to continue.
    <Link href={`/login${nextQuery}`}>Sign in</Link>
  </section>;

  function insert(index,text) {
    const numbers = text.replace(/\D/g,"").slice(0,5);
    const start = numbers.length===5 ? 0 : index;
    const next = digits.slice();
    next.splice(start,numbers.length || 1,...(numbers ? [...numbers] : [""]));
    setDigits(next.slice(0,5));
    inputs.current[Math.min(4,start+numbers.length)]?.focus();
  }

  return <form className={styles.panel} onSubmit={event=>{
    event.preventDefault();
    submitRegistration(step,digits.join(""));
  }}>
    <small>Demo · Step {step==="email"?2:step==="mobile"?3:4} of 4</small>
    {step!=="email" && <strong>✓ Email code accepted</strong>}
    {step==="create" ? <>
      <strong>✓ Mobile code accepted</strong>
      <h2>Finish registration</h2>
      <p>{form.username} · {form.email}</p>
      {!form.password || !form.confirmPassword ? <small>After refreshing, enter your password again.</small> : null}
      {["password","confirmPassword"].map(name=><label key={name}>{name==="password"?"Password":"Confirm password"}
        <input type={visible?"text":"password"} autoComplete="new-password" required name={name} value={form[name]} onChange={updateField}/>
      </label>)}
      <button type="button" onClick={()=>setVisible(!visible)}>{visible?"Hide":"Show"} passwords</button>
    </> : <>
      <h2>Verify your {step}</h2>
      <p>{form[step]}</p>
      <small>Enter the five-digit demo code. No message will be sent.</small>
      <div className={styles.digits} role="group" aria-label={step+" code"}>
        {digits.map((value,index)=><input key={index} ref={node=>{inputs.current[index]=node;}}
          aria-label={step+" digit "+(index+1)} autoComplete={index?"off":"one-time-code"}
          inputMode="numeric" pattern="[0-9]" required value={value}
          onFocus={event=>event.target.select()}
          onChange={event=>insert(index,event.target.value)}
          onPaste={event=>{event.preventDefault();insert(index,event.clipboardData.getData("text"));}}
          onKeyDown={event=>{
            if (event.key==="Backspace" && !value && index) {
              event.preventDefault();
              insert(index-1,"");
            }
          }}/>)}
      </div>
      <button type="button" disabled={loading || seconds>0} onClick={async()=>{
        await submitRegistration("resend");
        setSeconds(30);
        setDigits(Array(5).fill(""));
        inputs.current[0]?.focus();
      }}>{seconds ? "Resend in "+seconds+"s" : "Resend demo code"}</button>
    </>}
    {error && <div role="alert" className="auth-message is-error">{error}</div>}
    <button className="auth-submit" disabled={loading}>{loading?"Please wait…":step==="create"?"Create account":"Verify "+step}</button>
    <button type="button" disabled={loading} onClick={()=>submitRegistration("cancel")}>Start again</button>
  </form>;
}
