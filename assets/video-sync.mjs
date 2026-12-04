// Sincronização explícita: nunca presume que ausência local significa desmarcação.
import {readVideoProgress,setVideoCompleted} from "./video-progress.mjs";
const validId=/^[A-Za-z0-9_-]{11}$/;
export function parseVideoFields(response,user){
 if(!response?.ok||response.user!==user||!Array.isArray(response.fields)||response.fields.length>10000)throw Error("Resposta da nuvem inválida.");
 const map=new Map();
 for(const row of response.fields){
  if(!row||typeof row.youtubeId!=="string"||!validId.test(row.youtubeId)||typeof row.completed!=="boolean"||!Number.isSafeInteger(row.version)||row.version<1||map.has(row.youtubeId))throw Error("Registro da nuvem inválido.");
  map.set(row.youtubeId,{completed:row.completed,version:row.version});
 }
 return map;
}
export function compareVideoProgress(local,remote,allowed){
 const differences=[];
 for(const id of allowed){
  const localDone=local[id]===true,cloud=remote.get(id);
  if(localDone!==(cloud?.completed===true))differences.push({id,localDone,remoteDone:cloud?.completed===true,version:cloud?.version??0});
 }
 return differences;
}
export function sameVideoSnapshot(row,local,remote){
 const cloud=remote.get(row.id);
 return (local[row.id]===true)===row.localDone&&(cloud?.completed===true)===row.remoteDone&&(cloud?.version??0)===row.version;
}
export function mountVideoSync(root,{storage,user,api,active,allowed,titles,onUpdate}){
 if(!root||typeof api!=="function")return;
 const status=root.querySelector("[data-sync-status]"),list=root.querySelector("[data-sync-list]"),load=root.querySelector("[data-sync-load]");
 let busy=false,rows=[];
 const text=(value)=>{status.textContent=value};
 const clear=()=>{rows=[];list.replaceChildren()};
 function setBusy(value){
  busy=value;load.disabled=value;
  for(const button of list.querySelectorAll("button"))button.disabled=value;
 }
 async function cloud(){
  const r=await api("video-progress");
  if(!r?.ok)throw Error(r?.code==="VIDEO_MIGRATION_REQUIRED"?"A sincronização ainda precisa ser ativada no banco de dados. O progresso local foi preservado.":r?.error||"Não foi possível consultar a nuvem.");
  return parseVideoFields(r,user);
 }
 const stateLabel=value=>value?"Concluída":"Não concluída";
 function render(remote){
  rows=compareVideoProgress(readVideoProgress(storage,user),remote,allowed);
  list.replaceChildren();
  if(!rows.length){text("Nenhuma diferença entre os vídeos disponíveis neste dispositivo e na nuvem.");return}
  text(rows.length+" diferença(s). Escolha qual registro manter para cada vídeo.");
  for(const row of rows){
   const article=document.createElement("article");article.className="video-topic";
   const title=document.createElement("b");title.textContent=titles.get(row.id)||row.id;
   const detail=document.createElement("p");detail.className="m";
   detail.textContent="Neste dispositivo: "+stateLabel(row.localDone)+" · Nuvem: "+(row.version?stateLabel(row.remoteDone):"Sem registro");
   const actions=document.createElement("div");actions.className="row";
   for(const [choice,label] of [["local","Enviar registro local"],["cloud","Usar registro da nuvem"]]){
    const button=document.createElement("button");button.type="button";button.dataset.syncChoice=choice;button.dataset.syncId=row.id;button.textContent=label;
    actions.append(button);
   }
   article.append(title,detail,actions);list.append(article);
  }
 }
 root.addEventListener("click",async event=>{
  const button=event.target.closest("button");
  if(!button||!root.contains(button)||busy||!active())return;
  if(button===load){
   setBusy(true);clear();text("Consultando a nuvem…");
   try{const remote=await cloud();if(active())render(remote)}catch(e){if(active())text(e.message||"Falha na consulta.")}
   finally{if(active())setBusy(false)}
   return;
  }
  const row=rows.find(r=>r.id===button.dataset.syncId),choice=button.dataset.syncChoice;
  if(!row||!["local","cloud"].includes(choice))return;
  setBusy(true);text("Conferindo se os registros continuam atuais…");
  try{
   const remote=await cloud();
   if(!active())return;
   if(!sameVideoSnapshot(row,readVideoProgress(storage,user),remote)){
    render(remote);text("Os registros mudaram. Confira as diferenças atualizadas antes de escolher.");return;
   }
   if(choice==="local"){
    const r=await api("video-progress",{expectedUser:user,youtubeId:row.id,completed:row.localDone,expectedVersion:row.version});
    if(!active())return;
    if(!r?.ok){
     if(r?.code==="VIDEO_PROGRESS_CONFLICT"){clear();text("Conflito na nuvem. Consulte novamente antes de enviar.");return}
     throw Error(r?.error||"Não foi possível enviar o registro.");
    }
    const current=r.current;
    if(r.user!==user||current?.youtubeId!==row.id||current.completed!==row.localDone||!Number.isSafeInteger(current.version)||current.version<1)throw Error("Confirmação da nuvem inválida. Consulte novamente.");
   }else{
    const updated=setVideoCompleted(storage,user,row.id,row.remoteDone,allowed);
    onUpdate(updated);
   }
   const fresh=await cloud();
   if(active())render(fresh);
  }catch(e){if(active()){clear();text((e.message||"Não foi possível confirmar a operação.")+" Consulte novamente para verificar o estado atual.")}}
  finally{if(active())setBusy(false)}
 });
 return {invalidate(){if(!busy&&active()){clear();text("Progresso local alterado. Consulte a nuvem novamente para comparar.");}}};
}
