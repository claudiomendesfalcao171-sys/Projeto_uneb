// Anotações pessoais: armazenamento local por conta e identificador de vídeo.
const pattern=/^[A-Za-z0-9_-]{11}$/;
export const NOTE_LIMIT=8000;
export function noteKey(user,id){
 if(typeof user!=="string"||!user||!pattern.test(id||""))throw Error("Conta ou vídeo inválido.");
 return "rota-uneb-video-note-v1:"+encodeURIComponent(user)+":"+id;
}
export function readNote(storage,user,id){
 const raw=storage.getItem(noteKey(user,id));
 if(raw===null)return {text:"",updatedAt:null};
 const value=JSON.parse(raw);
 if(!value||typeof value.text!=="string"||value.text.length>NOTE_LIMIT||typeof value.updatedAt!=="string"||!Number.isFinite(Date.parse(value.updatedAt)))throw Error("Anotação inválida.");
 return {text:value.text,updatedAt:value.updatedAt};
}
export function saveNote(storage,user,id,text,expected){
 if(typeof text!=="string"||text.length>NOTE_LIMIT)throw Error("Limite de caracteres excedido.");
 const previous=readNote(storage,user,id);
 if(expected&&(previous.text!==expected.text||previous.updatedAt!==expected.updatedAt))throw Error("A anotação mudou em outra aba. Copie seu texto antes de recarregar o registro.");
 const value={text,updatedAt:new Date().toISOString()};
 storage.setItem(noteKey(user,id),JSON.stringify(value));
 return value;
}
export function mountVideoNotes(root,{storage,user,active=()=>true,onChange=()=>{}}){
 const d=root.ownerDocument;
 const make=(tag,text,cls)=>{const n=d.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
 const heading=make("h3","Minhas anotações"),context=make("p","Selecione uma aula.","m");
 const label=make("label","Anotações desta videoaula"),area=make("textarea");area.rows=7;area.maxLength=NOTE_LIMIT;area.placeholder="Registre conceitos, fórmulas, dúvidas e pontos para revisar.";label.append(area);
 const counter=make("p","0 / "+NOTE_LIMIT+" caracteres","m"),status=make("p",undefined,"m");status.setAttribute("role","status");
 const actions=make("div",undefined,"row"),saveButton=make("button","Salvar anotação"),reloadButton=make("button","Recarregar anotação salva");saveButton.type=reloadButton.type="button";reloadButton.hidden=true;
 actions.append(saveButton,reloadButton);root.replaceChildren(heading,context,label,counter,actions,status,make("p","O texto fica neste navegador, separado por conta. Não é sincronizado com outros dispositivos. Aulas compartilhadas usam a mesma anotação.","m"));
 let current=null,base=null,dirty=false;
 // Rascunhos que não puderam ser gravados continuam disponíveis durante a sessão.
 const drafts=new Map();
 function updateCounter(){counter.textContent=area.value.length+" / "+NOTE_LIMIT+" caracteres"}
 function flush(){
  if(!current||!dirty||!active())return true;
  drafts.set(current.youtubeId,{text:area.value,base});
  if(!base){status.textContent="Não foi possível ler a anotação anterior; seu rascunho continua nesta sessão.";reloadButton.hidden=false;return false}
  try{base=saveNote(storage,user,current.youtubeId,area.value,base);dirty=false;drafts.delete(current.youtubeId);status.textContent="Anotação salva neste dispositivo.";reloadButton.hidden=true;onChange();return true}
  catch(error){status.textContent="Não foi possível salvar. "+error.message+" Rascunho preservado nesta sessão.";reloadButton.hidden=false;return false}
 }
 function show(video){
  if(current?.youtubeId===video?.youtubeId)return;
  flush();current=video||null;base=null;dirty=false;area.value="";status.textContent="";reloadButton.hidden=true;
  area.disabled=saveButton.disabled=!current;
  context.textContent=current?current.title:"Selecione uma aula.";
  if(current){
   try{base=readNote(storage,user,current.youtubeId);area.value=base.text;status.textContent=base.updatedAt?"Anotação salva neste dispositivo.":"Nenhuma anotação ainda."}
   catch{status.textContent="Registro anterior indisponível. Ele não será sobrescrito.";reloadButton.hidden=false}
   const draft=drafts.get(current.youtubeId);if(draft){area.value=draft.text;base=draft.base;dirty=true;status.textContent="Rascunho não salvo recuperado nesta sessão.";reloadButton.hidden=false}
  }
  updateCounter();
 }
 area.addEventListener("input",()=>{if(!current||!active())return;dirty=true;updateCounter();flush()});
 saveButton.addEventListener("click",flush);
 reloadButton.addEventListener("click",()=>{if(!current||!active())return;if(dirty&&!d.defaultView?.confirm("Descartar o rascunho não salvo e recarregar a anotação armazenada?"))return;try{base=readNote(storage,user,current.youtubeId);area.value=base.text;dirty=false;drafts.delete(current.youtubeId);reloadButton.hidden=true;status.textContent="Anotação armazenada recarregada.";updateCounter();onChange()}catch{status.textContent="Não foi possível ler a anotação armazenada."}});
 area.disabled=saveButton.disabled=true;
 return {show,flush,hasNote(id){try{return !!readNote(storage,user,id).text.trim()}catch{return false}}};
}
