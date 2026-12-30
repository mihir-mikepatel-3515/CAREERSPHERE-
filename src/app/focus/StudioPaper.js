"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import { documentPhoto } from "@/lib/documentPhoto";
import { getProfilePhoto } from "@/lib/profilePhotoStorage";
import { resolveEnhancvTemplateId } from "@/data/resumeTemplates";
import { content, sections, styleFor } from "./studio.mjs";
import "./studio.css";

function node(parent,cls,text){
 const el=document.createElement("div");
 el.className="folio-"+cls;
 el.textContent=text||"";
 parent.append(el);
 return el;
}
function layoutJapanese(root,p,id,c,photo){
 const letter=c.paperSize==="letter";
 const width=letter?816:210*96/25.4, height=letter?1056:297*96/25.4;
 const sheet=node(root,"sheet");
 sheet.style.width=width+"px";
 sheet.style.height=height+"px";
 const a=p?.personalInfo||{};
 if(id==="rirekisho"){
   const top=node(sheet,"jp-top");
   node(top,"jp-title","履 歴 書");
   node(top,"jp-date",new Date().toLocaleDateString("ja-JP",{year:"numeric",month:"long",day:"numeric"})+" 現在");
   const grid=node(sheet,"jp-personal");
   const rows=node(grid,"jp-rows");
   const addRow=(lbl,val)=>{
     const r=node(rows,"jp-row");
     node(r,"jp-th",lbl);
     node(r,"jp-td",val||"");
   };
   addRow("氏名",a.fullName);
   addRow("生年月日 / 性別",[a.dateOfBirth,a.gender].filter(Boolean).join(" · ")||"—");
   addRow("現住所",[a.city,a.country].filter(Boolean).join(", ")||a.location);
   addRow("連絡先",[a.mobile,a.email].filter(Boolean).join(" / "));
   const photoBox=node(grid,"jp-photo",photo?"":"証明写真\n(40×30mm)");
   if(photo){const img=document.createElement("img");img.src=photo;img.alt="";photoBox.replaceChildren(img)}

   const histTitle=node(sheet,"jp-sec-title","学歴・職歴");
   histTitle.dataset.field="workExperience";
   const table=node(sheet,"jp-table");
   const addEntry=(ym,txt)=>{const r=node(table,"jp-tr");node(r,"jp-ym",ym||"");node(r,"jp-desc",txt||"")};
   addEntry("年月","学歴・職歴");
   (p?.education||[]).forEach(e=>addEntry(e.endDate||e.startDate,[e.institution,e.degree,e.fieldOfStudy].filter(Boolean).join(" ")));
   (p?.workExperience||[]).forEach(w=>addEntry([w.startDate,w.isCurrent?"現在":w.endDate].filter(Boolean).join("〜"),[w.company,w.jobTitle].filter(Boolean).join(" — ")));

   node(sheet,"jp-sec-title","免許・資格");
   const certs=node(sheet,"jp-table");
   (p?.certifications||[]).forEach(cert=>addEntry(cert.issueDate,[cert.certificateName,cert.issuingOrganization].filter(Boolean).join(" / ")));
   if(!(p?.certifications||[]).length){const r=node(certs,"jp-tr");node(r,"jp-ym","—");node(r,"jp-desc","特になし")}

   node(sheet,"jp-sec-title","志望動機・自己PR");
   node(sheet,"jp-box",p?.professionalSummary||((p?.technicalSkills||[]).map(s=>s.skillName||s).filter(Boolean).join(" / ")));
 }else{
   const top=node(sheet,"jp-top");
   node(top,"jp-title","職 務 経 歴 書");
   node(top,"jp-date",a.fullName||"");
   node(sheet,"jp-sec-title","職務要約");
   node(sheet,"jp-box",p?.professionalSummary||p?.professionalHeadline||"");
   node(sheet,"jp-sec-title","職務経歴");
   (p?.workExperience||[]).forEach(w=>{
     const card=node(sheet,"jp-career");
     node(card,"jp-career-head",[w.company,w.jobTitle,[w.startDate,w.isCurrent?"現在":w.endDate].filter(Boolean).join(" 〜 ")].filter(Boolean).join("  |  "));
     node(card,"jp-career-body",w.responsibilities||w.achievements||"");
   });
   node(sheet,"jp-sec-title","活かせる経験・知識・技術");
   node(sheet,"jp-box",(p?.technicalSkills||[]).map(s=>typeof s==="string"?s:s.skillName).filter(Boolean).join("  ・  "));
   if((p?.certifications||[]).length||(p?.languages||[]).length){
     node(sheet,"jp-sec-title","資格・語学");
     node(sheet,"jp-box",[...(p?.certifications||[]).map(c=>c.certificateName),...(p?.languages||[]).map(l=>l.language)].filter(Boolean).join("  /  "));
   }
 }
 root.dataset.pages="1";
}
function layout(root,p,id,c,photo,interactive,thumbnail){
 root.replaceChildren();
 const resolvedId=resolveEnhancvTemplateId(id);
 if(resolvedId==="rirekisho"||resolvedId==="shokumukeirekisho"){
   layoutJapanese(root,p,resolvedId,c,photo);
   return;
 }
 const letter=c.paperSize==="letter",double=c.layout==="Double";
 const width=letter?816:210*96/25.4, height=letter?1056:297*96/25.4;
 const pages=[];
 function action(el,key,i){
   if(!interactive)return;
   el.dataset.field=key;
   el.dataset.index=i;
   if(el.className==="folio-heading"||key==="personalInfo"){el.tabIndex=0;el.setAttribute("role","button")}
 }
 function page(index){
   if(pages[index])return pages[index];
   const el=node(root,"sheet");
   el.style.width=width+"px";
   el.style.height=height+"px";
   const body=node(el,"columns");
   const main=node(body,"main");
   const rail=double?node(body,"rail"):null;
   if(!index){
     const inside=double && ["double-column","elegant","polished"].includes(resolvedId);
     const head=node(inside?main:el,"head");
     if(!inside)el.prepend(head);
     action(head,"personalInfo",0);
     if(photo&&c.showPhoto){
       const image=document.createElement("img");
       image.src=photo;image.alt="";
       if(!thumbnail && interactive){
         const wrap=document.createElement("div");
         wrap.className="cs-preview-photo-wrap";
         wrap.style.order=c.photo==="Left"||resolvedId==="timeline"?-1:1;
         const btn=document.createElement("button");
         btn.type="button";
         btn.className="cs-preview-photo-overlay";
         btn.setAttribute("aria-label","Change profile photo");
         btn.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg><span>Change Photo</span>';
         const openPhoto=(e)=>{
           e.stopPropagation();
           window.dispatchEvent(new CustomEvent("careersphere:focus-resume-photo"));
         };
         btn.addEventListener("click",openPhoto);
         image.addEventListener("click",openPhoto);
         wrap.append(image,btn);
         (resolvedId==="crest" && rail ? rail : head).append(wrap);
       }else{
         image.style.order=c.photo==="Left"||resolvedId==="timeline"?-1:1;
         (resolvedId==="crest" && rail ? rail : head).append(image);
       }
     }
     const info=node(head,"info");
     const a=p.personalInfo;
     if(!photo && (resolvedId==="clinical"||resolvedId==="modern"))node(info,"badge",a.fullName?.split(/\s+/).map(w=>w[0]).join("").slice(0,3));
     if(resolvedId==="polished")node(info,"role",p.professionalHeadline);
     node(info,"name",a.fullName);
     if(resolvedId!=="polished")node(info,"role",p.professionalHeadline);
     const contacts=inside && resolvedId!=="polished"?rail:info;
     if(contacts===rail){
       const photoNode=head.querySelector(".cs-preview-photo-wrap") || head.querySelector("img");
       if(photoNode)rail.append(photoNode);
     }
     node(contacts,"contact",[a.email,a.mobile,[a.city,a.country].filter(Boolean).join(", ")||a.location,...Object.values(p.socialLinks||{}).filter(x=>typeof x==="string")].filter(Boolean).join(contacts===rail||c.contact==="Stacked"?"\n":"   ·   "));
   }
   if(c.numbers)node(el,"number",String(index+1));
   pages.push([main,rail]);
   return pages[index];
 }
 page(0);
 const list=sections(id,p,c).filter(s=>!s.hidden);
 for(let col=0;col<(double?2:1);col++){
   let n=0,box=page(0)[col];
   function fits(){return box.scrollHeight<=box.clientHeight+1}
   function advance(){box=page(++n)[col]}
   sectionsLoop: for(const s of list){
     if(double&&Number(s.secondary)!==col)continue;
     const rows=content(p,s.key,c);
     if(!rows.length)continue;
     const heading=node(box,"heading",s.title);
     action(heading,s.key,0);
     for(const [j,row] of rows.entries()){
       let item=node(box,row.kind,row.text);
       item.dataset.section=s.key;
       action(item,s.key,row.index);
       if(row.kind==="record" && rows[j+1]?.index===row.index && !thumbnail){
         const probe=node(box,rows[j+1].kind,rows[j+1].text);
         const move=!fits() && box.childElementCount>(j?2:3) && item.offsetHeight+probe.offsetHeight<box.clientHeight*0.75;
         probe.remove();
         if(move){advance();if(!j)box.append(heading);box.append(item);}
       }
       if(fits())continue;
       if(thumbnail){item.remove();if(!j)heading.remove();break sectionsLoop;}
       const continueHere=item.offsetHeight>box.clientHeight*.7&&box.clientHeight-(box.scrollHeight-item.offsetHeight)>100;
       item.remove();
       if(!j)heading.remove();
       if(!continueHere&&(box.childElementCount||!n))advance();
       if(!j)box.append(heading);
       box.append(item);
       // Split only oversized paragraphs. Measure at the final column width.
       while(!fits()){
         const chars=Array.from(item.textContent);
         let lo=0,hi=chars.length;
         while(lo+1<hi){
           const mid=(lo+hi)>>1;
           item.textContent=chars.slice(0,mid).join("");
           if(fits())lo=mid;else hi=mid;
         }
         if(!lo){item.textContent=chars.join("");root.dataset.overflow="true";break}
         const word=chars.lastIndexOf(" ",lo-1);
         if(word>lo*.7)lo=word+1;
         item.textContent=chars.slice(0,lo).join("");
         advance();
         item=node(box,row.kind,chars.slice(lo).join(""));
         item.dataset.section=s.key;
         action(item,s.key,row.index);
       }
     }
   }
 }
 root.dataset.pages=pages.length;
}
export default function StudioPaper({profile,template,customization,onEdit,thumbnail=false}){
 const ref=useRef(null);
 const {c,density}=useMemo(()=>{
 const baseStyle=styleFor(template,customization);
 const density=baseStyle.density||customization?.density||"standard";
 const c=density==="compact"?{
   ...baseStyle,
   margin:Math.max(24,Math.round(baseStyle.margin*0.8)),
   space:Math.max(3,Math.round(baseStyle.space*0.75)),
   gap:Math.max(10,Math.round(baseStyle.gap*0.8)),
   line:Math.max(1.22,Number((baseStyle.line-0.12).toFixed(2))),
   size:Math.max(12,Number((baseStyle.size-0.8).toFixed(1))),
 }:density==="one-page"?{
   ...baseStyle,
   margin:Math.max(22,Math.round(baseStyle.margin*0.72)),
   space:Math.max(2,Math.round(baseStyle.space*0.6)),
   gap:Math.max(8,Math.round(baseStyle.gap*0.7)),
   line:Math.max(1.18,Number((baseStyle.line-0.18).toFixed(2))),
   size:Math.max(11.5,Number((baseStyle.size-1.3).toFixed(1))),
 }:baseStyle;
 return {c,density};
 },[template,customization]);
 useLayoutEffect(()=>{
   const root=ref.current;
   let disposed=false,url="";
   const applyStyle=(styleCfg)=>{
     root.style.setProperty("--pad",styleCfg.margin+"px");
     root.style.setProperty("--gap",styleCfg.gap+"px");
     root.style.setProperty("--space",styleCfg.space+"px");
     root.style.setProperty("--size",styleCfg.size+"px");
     root.style.setProperty("--line",String(styleCfg.line));
   };
   const draw=photo=>{
     if(disposed)return;
     delete root.dataset.overflow;
     delete root.dataset.pages;
     let activeStyle={...c};
     applyStyle(activeStyle);
     layout(root,profile,template,activeStyle,photo,!!onEdit,thumbnail);
     // Balance A4 pagination: if one-page mode or if last page has a tiny orphan section (e.g. Languages), tighten slightly
     if(!thumbnail&&Number(root.dataset.pages)>1){
       const sheets=[...root.querySelectorAll(".folio-sheet")];
       const lastSheet=sheets[sheets.length-1];
       const lastCols=[...(lastSheet?.querySelectorAll(".folio-main,.folio-rail")||[])];
       const lastItems=lastCols.reduce((sum,col)=>sum+col.children.length,0);
       const isTinyOrphan=lastItems>0&&lastItems<=3;
       if(density==="one-page"||isTinyOrphan){
         for(let step=1;step<=3&&Number(root.dataset.pages)>1;step++){
           activeStyle={
             ...activeStyle,
             margin:Math.max(20,activeStyle.margin-4),
             space:Math.max(2,activeStyle.space-1),
             gap:Math.max(8,activeStyle.gap-2),
             line:Math.max(1.16,Number((activeStyle.line-0.05).toFixed(2))),
             size:Math.max(11.2,Number((activeStyle.size-0.4).toFixed(1))),
           };
           applyStyle(activeStyle);
           layout(root,profile,template,activeStyle,photo,!!onEdit,thumbnail);
           if(density!=="one-page"&&Number(root.dataset.pages)===1)break;
         }
       }
     }
     if(!thumbnail&&root.offsetWidth){
       const overflow=[...root.querySelectorAll(".folio-sheet,.folio-main,.folio-rail")].some(el=>el.scrollWidth>el.clientWidth+2||el.scrollHeight>el.clientHeight+2);
       if(overflow)root.dataset.overflow="true";
       if(onEdit){
         const message=node(root,"notice",overflow?"Content exceeds the page. Shorten long fields or adjust margins.":root.dataset.pages+" page"+(root.dataset.pages==="1"?"":"s"));
         message.setAttribute("role","status");
       }
     }
   };
   const key=c.showPhoto ? documentPhoto(customization?.photoData || profile?.personalInfo?.profilePhoto) : "";
   const initial=key.startsWith("idb:") ? "" : key;
   const failed=()=>{url="";draw("")};
   root.addEventListener("error",failed,true);
   draw(initial);
   if(document.fonts.status==="loading")document.fonts.ready.then(()=>draw(url||initial));
   if(key.startsWith("idb:"))
     getProfilePhoto(key).then(photo=>{
       if(disposed&&photo)URL.revokeObjectURL(photo);
       else if(photo){url=photo;draw(photo)}
     }).catch(()=>{});
   return ()=>{disposed=true;root.removeEventListener("error",failed,true);if(url)URL.revokeObjectURL(url)};
 },[profile,template,customization,onEdit,thumbnail,c,density]);
 function edit(e){
   const el=e.target.closest("[data-field]");
   if(el)onEdit?.(el.dataset.field,Number(el.dataset.index));
 }
 const resolvedDesign = resolveEnhancvTemplateId(template);
 return <>
 {!thumbnail&&<style>{'@media print { @page { size: '+(c.paperSize==="letter"?"letter":"A4")+'; margin: 0 } }'}</style>}
 <div ref={ref} className="folio resume-sheet" data-design={resolvedDesign} data-layout={c.layoutFamily} data-header={c.header} data-side={c.side}
 onClick={edit} onKeyDown={e=>{if(["Enter"," "].includes(e.key)){e.preventDefault();edit(e)}}}
 style={{"--ink":c.ink,"--title":c.headingColor,"--accent":c.accentColor,"--pad":c.margin+"px","--gap":c.gap+"px","--space":c.space+"px","--side":c.width+"%",
 "--heading":c.headingSize+"px","--case":c.headings==="Uppercase"?"uppercase":"none","--rule":c.divider,"--ha":c.headerAlign,"--align":c.align,
 "--font":c.font,"--size":c.size+"px","--weight":c.weight,"--line":c.line}}/>
 </>;
}
