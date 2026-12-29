import { useId, useState } from "react";
import { safeExternalHref } from "@/lib/utils";
import "./portfolioLayouts.css";

const sections = {
  about:"About",projects:"Projects",experience:"Experience",education:"Education",
  skills:"Skills",certifications:"Credentials",testimonials:"Achievements",contact:"Contact"
};

// The first section varies by audience. Explicit member order always takes priority.
const plans = {
  minimal:["projects","skills"],
  developer:["skills","projects"],
  "creative-studio":["projects","testimonials"],
  glass:["skills","projects"],
  executive:["experience","testimonials"],
  terminal:["projects","skills"],
  editorial:["experience","projects"],
  "dark-studio":["projects","experience"],
  timeline:["experience","education","certifications"],
  showcase:["projects","about"],
  "swiss-grid":["projects","skills"],
  bento:["skills","testimonials","projects"]
};

function link(url,label){
  const href=safeExternalHref(url);
  return href && <a href={href} target="_blank" rel="noreferrer">{label} ↗</a>;
}

function Identity({design,name,headline,photo,description,social,availability,showPhoto}){
  const title=<h1>{name}</h1>;
  const role=headline&&<strong className="kit-role">{headline}</strong>;
  const [failed, setFailed] = useState(null);
  const intro=description&&<p>{description}</p>;
  const initials=name.split(/\s+/).slice(0,2).map(part=>part[0]).join("");
  const fallback = design==="glass" ? "kit-orb" : design==="executive" ? "kit-seal" : "kit-avatar";
  const portrait = photo && failed !== photo
    ? <img className="kit-portrait" src={photo} alt={name} referrerPolicy="no-referrer" onError={() => setFailed(photo)}/>
    : showPhoto && initials && <b className={fallback}>{initials}</b>;
  switch(design){
    case "developer": return <aside>{portrait}{title}{role}{intro}{social}</aside>;
    case "creative-studio":return <header>{role}{title}<div className="kit-pair">{intro}{portrait}</div></header>;
    case "glass":return <header>{portrait}<div>{role}{title}{intro}</div></header>;
    case "executive":return <header><div>{role}{title}{intro}</div>{portrait}</header>;
    case "terminal":return <header><code>$ whoami</code>{title}{role}{intro}{portrait}</header>;
    case "editorial":return <header>{title}<div className="kit-pair">{portrait}{role}{intro}</div></header>;
    case "dark-studio":return <header>{portrait}{role}{title}{intro}{availability&&<span>{availability}</span>}</header>;
    case "timeline":return <aside>{portrait}{title}{role}{intro}</aside>;
    case "showcase":return <header>{portrait}{title}<div>{role}{intro}</div></header>;
    case "swiss-grid":return <header><div>{title}{role}</div>{portrait}{intro}</header>;
    case "bento":return <header>{portrait}{title}{role}{intro}</header>;
    default:return <header>{portrait}{title}{role}{intro}</header>;
  }
}

export default function PortfolioLayouts({design,settings,name,headline,photo,about,availability,records,projects,openProject,
  getImage,getDescription,tags,activeTag,setTag,social,miniature}) {
  const prefix=useId();
  const terminal=design==="terminal";
  const side=settings.navigation==="Side" || (settings.navigation!=="Top" && ["terminal","showcase"].includes(design));
  const order=[...new Set([...(settings.sectionOrder||[]),...plans[design],...Object.keys(sections)])];
  const inlineBio=!settings.sectionOrder?.length && design!=="showcase";
  const projectView=projects.length>0&&<>
    {tags.length>2 && !miniature && <div className="kit-tags">{tags.map(tag=>
      <button type="button" key={tag} aria-pressed={tag===activeTag} onClick={()=>setTag(tag)}>{tag}</button>)}</div>}
    <div className="kit-projects" data-view={settings.projectStyle}>
      {projects.map((item,i)=>{
        const image=getImage(item);
        const title=item.projectName||item.name||item.title;
        const tag=item.technologies;
        return <article key={item.id||title+i}>
          {image?<img src={image} alt={title}/>:<span className="kit-index">{terminal?"./":String(i+1).padStart(2,"0")}</span>}
          <div>
            <h3><button type="button" onClick={()=>openProject(item)}>{title}</button></h3>
            {item.role&&<strong>{item.role}</strong>}
            {getDescription(item)&&<p>{getDescription(item)}</p>}
            {tag&&<small>{Array.isArray(tag)?tag.join(" · "):String(tag)}</small>}
            <div className="kit-links">{link(item.sourceUrl,"Source")}{link(item.projectUrl||item.url,"Demo")}
              {Number.isInteger(item.stars)&&<span>★ {item.stars}</span>}</div>
          </div>
        </article>;
      })}
    </div>
  </>;
  const blocks={...records,projects:projectView,about:!inlineBio&&about&&<p>{about}</p>};
  const keys=order.filter(k=>Object.hasOwn(sections,k)&&blocks[k]);
  const label=key=>terminal?"$ "+key:key==="projects"&&design==="developer"?"Repositories & projects":sections[key];
  const nav=keys.length>0&&<nav aria-label="Portfolio sections">{keys.map(key=>
    <a key={key} href={"#"+prefix+key} onClick={e=>{
      e.preventDefault();
      const section=document.getElementById(prefix+key);
      section?.focus({preventScroll:true});
      section?.scrollIntoView({block:"start"});
    }}>{label(key)}</a>)}</nav>;
  const identity=<Identity showPhoto={settings.showPhoto} {...{design,name,headline,photo,social,availability}} description={inlineBio&&about}/>;
  const content=keys.map(key=><section tabIndex={-1} data-part={key} id={prefix+key} key={key}>
    <h2>{label(key)}</h2>{blocks[key]}</section>);
  return <div className="kit" data-nav={side?"side":"top"} data-background={settings.background} data-animate={settings.animations!==false}>
    {side?<div className="kit-side">{identity}{nav}</div>:nav}
    {design==="bento"&&!side?<div className="kit-grid">{identity}{content}</div>:
      !side&&["developer","timeline"].includes(design)?<div className="kit-split">{identity}<div>{content}</div></div>:
      <div className="kit-stream">{!side&&identity}{content}</div>}
    {settings.extraBody&&<footer><h2>{settings.extraTitle}</h2><p>{settings.extraBody}</p></footer>}
  </div>;
}
