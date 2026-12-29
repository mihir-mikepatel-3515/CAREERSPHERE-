import {getCurrentMember} from "@/lib/memberAuth";

// Share concurrent reads only. Never retain preferences across requests or sessions.
const pending=new Map();
export function memberRequest(path){
  const id=getCurrentMember()?.id;
  if(!id)return fetch(path,{cache:"no-store"});
  const key=id+":"+path;
  if(!pending.has(key)){
    const task=fetch(path,{cache:"no-store"}).finally(()=>pending.delete(key));
    pending.set(key,task);
  }
  return pending.get(key).then(response=>response.clone());
}
