// Biblioteca pessoal local, indexada somente por vídeos disponíveis no catálogo.
import {readNote} from "./video-notes.mjs";
const idPattern=/^[A-Za-z0-9_-]{11}$/;
const norm=x=>String(x??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
export function favoriteKey(user,id){
 if(typeof user!=="string"||!user||!idPattern.test(id||""))throw Error("Conta ou vídeo inválido.");
 return "rota-uneb-video-favorite-v1:"+encodeURIComponent(user)+":"+id;
}
export function readFavorite(storage,user,id){
 const v=storage.getItem(favoriteKey(user,id));
 if(v===null)return false;
 if(v!=="1")throw Error("Registro de favorito inválido.");
 return true;
}
export function setFavorite(storage,user,id,value){
 if(typeof value!=="boolean")throw Error("Estado inválido.");
 readFavorite(storage,user,id);
 const key=favoriteKey(user,id);
 if(value)storage.setItem(key,"1");else storage.removeItem(key);
 return value;
}
export function libraryIndex(catalog){
 const map=new Map();
 for(const m of catalog.modules)for(const t of m.topics)for(const v of t.videos){
  if(!map.has(v.youtubeId))map.set(v.youtubeId,{video:v,locations:[]});
  const item=map.get(v.youtubeId);
  if(!item.locations.some(x=>x.moduleId===m.id&&x.topicId===t.id))item.locations.push({moduleId:m.id,topicId:t.id,discipline:m.discipline,axis:m.axis,topic:t.topic});
 }
 return [...map.values()];
}
export function mountVideoLibrary(root,catalog,{storage,user,active=()=>true,getProgress,onOpen,onChange}){
 const d=root.ownerDocument,index=libraryIndex(catalog);
 const make=(tag,text,cls)=>{const n=d.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
 const select=(label,items)=>{const wrap=make("label",label),field=make("select");for(const [value,title] of items){const opt=make("option",title);opt.value=value;field.append(opt)}wrap.append(field);return {wrap,field}};
 const header=make("p","Reúna suas aulas favoritas e anotações. Os dados ficam neste navegador, separados por conta.","m");
 const filters=make("div",undefined,"video-filters");
 const kind=select("Coleção",[["all","Anotadas ou favoritas"],["notes","Com anotação"],["favorites","Favoritas"]]);
 const disciplines=[...new Set(catalog.modules.map(m=>m.discipline))];
 const subject=select("Disciplina",[["","Todas"],...disciplines.map(x=>[x,x])]);
 const label=make("label","Buscar aulas ou anotações"),search=make("input");search.type="search";search.placeholder="Título, assunto ou texto da anotação";label.append(search);
 filters.append(kind.wrap,subject.wrap,label);
 const count=make("p",undefined,"m"),status=make("p",undefined,"m"),list=make("div",undefined,"personal-video-list");count.setAttribute("role","status");status.setAttribute("role","status");
 root.append(header,filters,count,status,list);
 function refresh(){
  if(!root.open||!active())return;
  const term=norm(search.value).trim(),rows=[];let unavailable=0;
  for(const entry of index){
   const id=entry.video.youtubeId;let note=null,favorite=false;
   try{note=readNote(storage,user,id)}catch{unavailable++}
   try{favorite=readFavorite(storage,user,id)}catch{unavailable++}
   if(!favorite&&!note?.text.trim())continue;
   if(kind.field.value==="notes"&&!note?.text.trim()||kind.field.value==="favorites"&&!favorite)continue;
   const locations=entry.locations.filter(l=>!subject.field.value||l.discipline===subject.field.value);
   if(!locations.length)continue;
   const text=[entry.video.title,entry.video.channel,note?.text,...locations.flatMap(l=>[l.discipline,l.axis,l.topic])].join(" ");
   if(term&&!norm(text).includes(term))continue;
   rows.push({...entry,locations,note,favorite});
  }
  rows.sort((a,b)=>(b.note?.updatedAt??"").localeCompare(a.note?.updatedAt??"")||a.video.title.localeCompare(b.video.title,"pt-BR"));
  count.textContent=rows.length+" aula(s) encontrada(s).";
  status.textContent=unavailable?"Alguns registros locais não puderam ser lidos. Nenhum deles foi substituído.":"";
  list.replaceChildren();
  if(!rows.length){list.append(make("p","Nenhuma aula nesta seleção. Marque favoritas ou escreva anotações na sala de aula."));return}
  for(const row of rows){
   const card=make("article",undefined,"personal-video-card"),loc=row.locations[0],id=row.video.youtubeId;
   card.append(make("h4",row.video.title),make("p",loc.discipline+" · "+loc.axis,"m"),make("p",(row.favorite?"Favorita · ":"")+(getProgress()[id]===true?"Concluída":"Pendente"),"m"));
   if(row.note?.text.trim()){
    const details=make("details");details.append(make("summary","Ler anotação"),make("p",row.note.text,"personal-note-text"));card.append(details);
   }
   const actions=make("div",undefined,"row"),open=make("button","Abrir aula");open.type="button";open.addEventListener("click",()=>{if(active())onOpen(loc.moduleId,id)});actions.append(open);
   if(row.favorite){const remove=make("button","Remover dos favoritos");remove.type="button";remove.addEventListener("click",()=>{if(!active())return;try{setFavorite(storage,user,id,false);onChange?.();refresh()}catch{status.textContent="Não foi possível alterar o favorito."}});actions.append(remove)}
   card.append(actions);list.append(card);
  }
 }
 for(const field of [kind.field,subject.field,search])field.addEventListener(field===search?"input":"change",refresh);
 root.addEventListener("toggle",refresh);return {refresh};
}
