"use client";

import { useLayoutEffect, useRef } from "react";
import { getProfilePhoto } from "@/lib/profilePhotoStorage";
import { content, sections, styleFor } from "./studio.mjs";
import "./studio.css";

function node(parent,cls,text){
 const el=document.createElement("div");
 el.className="folio-"+cls;
 el.textContent=text||"";
 parent.append(el);
 return el;
}
function layout(root,p,id,c,photo,interactive,thumbnail){
 root.replaceChildren();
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
   if(!index){
     const head=node(el,"head");
     action(head,"personalInfo",0);
     if(photo&&c.showPhoto){
       const image=document.createElement("img");
       image.src=photo;image.alt="";image.style.order=c.photo==="Left"?-1:1;head.append(image);
     }
     const info=node(head,"info");
     const a=p.personalInfo;
     if(id.endsWith("monogram-header"))node(info,"badge",a.fullName?.split(/\s+/).map(w=>w[0]).join("").slice(0,3));
     node(info,"name",a.fullName);
     node(info,"role",p.professionalHeadline);
     node(info,"contact",[a.email,a.mobile,[a.city,a.country].filter(Boolean).join(", ")||a.location,...Object.values(p.socialLinks||{}).filter(x=>typeof x==="string")].filter(Boolean).join(c.contact==="Stacked"?"\n":"   ·   "));
   }
   const body=node(el,"columns");
   const main=node(body,"main");
   const rail=double?node(body,"rail"):null;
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
   for(const s of list){
     if(double&&Number(s.secondary)!==col)continue;
     const rows=content(p,s.key,c);
     if(!rows.length)continue;
     const heading=node(box,"heading",s.title);
     action(heading,s.key,0);
     for(const [j,row] of rows.entries()){
       let item=node(box,row.kind,row.text);
       action(item,s.key,row.index);
       if(fits())continue;
       if(thumbnail) return;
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
         action(item,s.key,row.index);
       }
     }
   }
 }
 root.dataset.pages=pages.length;
}
export default function StudioPaper({profile,template,customization,onEdit,thumbnail=false}){
 const ref=useRef(null);
 const c=styleFor(template,customization);
 useLayoutEffect(()=>{
   const root=ref.current;
   let disposed=false,url="";
   const draw=photo=>{
     if(disposed)return;
     delete root.dataset.overflow;
     layout(root,profile,template,styleFor(template,customization),photo,!!onEdit,thumbnail);
     if(!thumbnail&&root.offsetWidth){
       const overflow=[...root.querySelectorAll(".folio-sheet,.folio-main,.folio-rail")].some(el=>el.scrollWidth>el.clientWidth+2||el.scrollHeight>el.clientHeight+2);
       if(overflow)root.dataset.overflow="true";
       if(onEdit){
         const message=node(root,"notice",overflow?"Content exceeds the page. Shorten long fields or adjust margins.":root.dataset.pages+" page"+(root.dataset.pages==="1"?"":"s"));
         message.setAttribute("role","status");
       }
     }
   };
   const key=profile.personalInfo.profilePhoto;
   const hosted=typeof key==="string"&&key.startsWith(process.env.NEXT_PUBLIC_SUPABASE_URL+"/storage/v1/object/public/profile-photos/");
   draw(customization?.photoData||(hosted?key:""));
   if(key&&!hosted&&customization?.showPhoto!==false&&!customization?.photoData)
     getProfilePhoto(key).then(photo=>{
       if(disposed&&photo)URL.revokeObjectURL(photo);
       else if(photo){url=photo;draw(photo)}
     }).catch(()=>{});
   return ()=>{disposed=true;if(url)URL.revokeObjectURL(url)};
 },[profile,template,customization,onEdit,thumbnail]);
 function edit(e){
   const el=e.target.closest("[data-field]");
   if(el)onEdit?.(el.dataset.field,Number(el.dataset.index));
 }
 return <>
 {!thumbnail&&<style>{'@media print { @page { size: '+(c.paperSize==="letter"?"letter":"A4")+'; margin: 0 } }'}</style>}
 <div ref={ref} className="folio resume-sheet" data-design={template.replace("enhancv-","")} data-header={c.header} data-side={c.side}
 onClick={edit} onKeyDown={e=>{if(["Enter"," "].includes(e.key)){e.preventDefault();edit(e)}}}
 style={{"--ink":c.ink,"--title":c.headingColor,"--accent":c.accentColor,"--pad":c.margin+"px","--gap":c.gap+"px","--space":c.space+"px","--side":c.width+"%",
 "--heading":c.headingSize+"px","--case":c.headings==="Uppercase"?"uppercase":"none","--rule":c.divider,"--ha":c.headerAlign,"--align":c.align,
 "--font":c.font,"--size":c.size+"px","--weight":c.weight,"--line":c.line}}/>
 </>;
}
