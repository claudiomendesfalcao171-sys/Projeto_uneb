// Conclusão manual, por vídeo e conta. Não rastreia reprodução nem atribui XP.
const videoId=/^[A-Za-z0-9_-]{11}$/;
export function videoProgressKey(user){
 if(typeof user!=="string"||!user)throw Error("Conta não identificada.");
 return "rota-uneb-video-progress-v1:"+encodeURIComponent(user);
}
export function readVideoProgress(storage,user){
 const value=storage.getItem(videoProgressKey(user));
 if(value===null)return Object.create(null);
 const raw=JSON.parse(value);
 if(!raw||typeof raw!=="object"||Array.isArray(raw))throw Error("Registro de progresso inválido.");
 const entries=Object.entries(raw);
 if(entries.length>10000)throw Error("Registro excede o limite.");
 const result=Object.create(null);
 for(const [id,done] of entries){
  if(!videoId.test(id)||done!==true)throw Error("Registro de progresso inválido.");
  result[id]=true;
 }
 return result;
}
export function setVideoCompleted(storage,user,id,done,allowed){
 if(!videoId.test(id)||!(allowed instanceof Set)||!allowed.has(id)||typeof done!=="boolean")throw Error("Vídeo inválido.");
 const next=readVideoProgress(storage,user);
 if(done)next[id]=true;else delete next[id];
 if(Object.keys(next).length>10000)throw Error("Registro excede o limite.");
 storage.setItem(videoProgressKey(user),JSON.stringify(next));
 return next;
}
export function videoCompletion(catalog,progress){
 const ids=new Set([...catalog.topics.values(),...(catalog.reading??[])].flatMap(t=>t.videos.map(v=>v.youtubeId)));
 return {available:ids.size,completed:[...ids].filter(id=>progress[id]===true).length,ids};
}
export function embedUrl(id){
 if(!videoId.test(id))throw Error("Vídeo inválido.");
 return "https://www.youtube-nocookie.com/embed/"+id;
}
