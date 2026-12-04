// Revisão formativa: usa somente avaliações concluídas e versões atuais das questões.
import {assessmentPool,assessmentSignature,gradeAssessment,readAssessmentRecords} from "./module-assessment.mjs";
import {createErrorPractice,renderErrorPractice} from "./video-error-practice.mjs";
export function reviewRecommendations(catalog,records,topicResources){
 const rows=[],legacy=[],stale=[];let assessed=0,perfect=0;
 for(const m of catalog.modules){
  const record=records[m.id];if(!record)continue;
  const pool=assessmentPool(m,topicResources).items;
  if(!Array.isArray(record.answers)){legacy.push(m);continue}
  if(record.signature!==assessmentSignature(pool)||record.answers.length!==pool.length||record.answers.some((a,i)=>!a||a.id!==pool[i].id||a.revision!==(pool[i].revision??null)||!Number.isInteger(a.selected)||a.selected<0||a.selected>=pool[i].o.length)){stale.push(m);continue}
  if(!pool.length){stale.push(m);continue}
  const grade=gradeAssessment(pool,record.answers.map(a=>a.selected));assessed++;
  if(grade.correct===grade.total){perfect++;continue}
  for(const result of grade.topics){
   if(result.correct===result.total)continue;
   const topics=m.topics.filter(t=>t.topic===result.topic);
   const ids=new Set(),videos=[];
   for(const t of topics)for(const video of t.videos){
    if(ids.has(video.youtubeId))continue;
    ids.add(video.youtubeId);videos.push(video);
   }
   const missed=pool.filter((q,i)=>q.topic===result.topic&&record.answers[i].selected!==q.a);
   rows.push({moduleId:m.id,discipline:m.discipline,axis:m.axis,topic:result.topic,topicId:topics[0]?.id,correct:result.correct,total:result.total,errors:result.total-result.correct,missed,videos,completedAt:record.completedAt});
  }
 }
 rows.sort((a,b)=>b.errors-a.errors||a.correct/a.total-b.correct/b.total||a.topic.localeCompare(b.topic,"pt-BR"));
 return {rows,legacy,stale,assessed,perfect};
}
export function mountReviewCenter(root,catalog,{storage,user,topicResources,active=()=>true,onOpen,onPractice,onAssessment,getProgress}){
 const d=root.ownerDocument,practiceDrafts=new Map();
 const make=(tag,text,cls)=>{const n=d.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
 const button=(text,action)=>{const b=make("button",text);b.type="button";b.addEventListener("click",()=>{if(active())action()});return b};
 const intro=make("p","Sugestões a partir dos erros na última avaliação de cada módulo. A lista muda quando você conclui uma nova avaliação; não mede domínio do edital.","m");
 const filters=make("div",undefined,"video-filters"),label=make("label","Disciplina"),subject=make("select");
 for(const value of ["",...new Set(catalog.modules.map(m=>m.discipline))]){const o=make("option",value||"Todas");o.value=value;subject.append(o)}label.append(subject);filters.append(label);
 const summary=make("p",undefined,"m");summary.setAttribute("role","status");
 const results=make("div",undefined,"video-review-list"),old=make("div");
 root.append(intro,filters,summary,results,old);
 function refresh(){
  if(!root.open||!active())return;
  results.replaceChildren();old.replaceChildren();
  let data;try{data=reviewRecommendations(catalog,readAssessmentRecords(storage,user),topicResources)}catch{summary.textContent="Não foi possível ler as avaliações. Os registros anteriores foram preservados.";return}
  const currentKeys=new Set(data.rows.map(r=>JSON.stringify([r.moduleId,r.topic,r.completedAt,r.missed.map(q=>[q.id,q.revision??null])])));
  for(const key of practiceDrafts.keys())if(!currentKeys.has(key))practiceDrafts.delete(key);
  const rows=data.rows.filter(r=>!subject.value||r.discipline===subject.value);
  summary.textContent=data.assessed+" módulos com diagnóstico atual · "+data.perfect+" sem erros na última seleção · "+rows.length+" recomendações exibidas.";
  if(!rows.length)results.append(make("p",data.assessed?"Nenhum assunto com erros nesta seleção. Continue estudando os demais módulos.":"Conclua uma avaliação para receber recomendações personalizadas.","m"));
  for(const r of rows){
   const card=make("article",undefined,"video-review-card");
   card.append(make("h4",r.topic),make("p",r.discipline+" · "+r.axis,"m"),make("p",r.errors+" erro(s) em "+r.total+" questão(ões) · "+r.correct+"/"+r.total+" acertos"));
   if(r.total<3)card.append(make("p","Amostra pequena: sugestão de revisão, não diagnóstico definitivo.","m"));
   const progress=getProgress();
   const videos=[...r.videos].sort((a,b)=>Number(b.role==="principal")-Number(a.role==="principal")||Number(progress[a.youtubeId]===true)-Number(progress[b.youtubeId]===true));
   if(videos.length){
    const list=make("ul",undefined,"video-review-lessons");
    for(const v of videos){const li=make("li");li.append(button(v.title+(progress[v.youtubeId]===true?" · Rever":""),()=>onOpen(r.moduleId,v.youtubeId)));list.append(li)}
    card.append(list);
   }else card.append(make("p","Ainda não há videoaulas vinculadas a este assunto.","m"));
   const actions=make("div",undefined,"row");
   if(r.topicId)actions.append(button("Praticar assunto",()=>onPractice(r.topicId)));
   actions.append(button("Refazer avaliação",()=>onAssessment(r.moduleId)));card.append(actions);
   const key=JSON.stringify([r.moduleId,r.topic,r.completedAt,r.missed.map(q=>[q.id,q.revision??null])]);
   const practice=make("div",undefined,"video-error-practice");
   const start=button("Refazer apenas os erros ("+r.missed.length+")",()=>{
    if(!practiceDrafts.has(key))practiceDrafts.set(key,createErrorPractice(r.missed));
    showPractice();practice.scrollIntoView?.({block:"nearest"});
   });
   function showPractice(){
    const state=practiceDrafts.get(key);if(!state)return;
    start.hidden=true;
    renderErrorPractice(practice,r.missed,state,{active,onReset:()=>{practiceDrafts.set(key,createErrorPractice(r.missed));showPractice()}});
   }
   card.append(start,practice);if(practiceDrafts.has(key))showPractice();
   results.append(card);
  }
  const pending=[...data.legacy,...data.stale].filter(m=>!subject.value||m.discipline===subject.value);
  if(pending.length){const details=make("details");details.append(make("summary",pending.length+" avaliação(ões) precisam ser refeitas"),make("p","Resultados antigos não contêm respostas detalhadas ou a seleção de questões foi atualizada. Não inferimos erros a partir apenas da nota.","m"));for(const m of pending)details.append(button(m.discipline+" · "+m.axis,()=>onAssessment(m.id)));old.append(details)}
 }
 subject.addEventListener("change",refresh);root.addEventListener("toggle",refresh);
 return {refresh};
}
