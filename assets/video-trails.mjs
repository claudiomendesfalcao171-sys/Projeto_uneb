// Rota UNEB — interface de trilhas de vídeo, carregada somente ao abrir a seção.
import {readVideoProgress,setVideoCompleted,videoCompletion,embedUrl} from "./video-progress.mjs";
import {mountVideoSync} from "./video-sync.mjs";
import {mountPriorities} from "./curricular-priorities.mjs";
import {mountClassroom} from "./video-classroom.mjs";
import {mountCourseDirectory} from "./video-courses.mjs";
import {mountVideoLibrary} from "./video-library.mjs";
import {mountReviewCenter} from "./video-review.mjs";
const idPattern=/^[a-z0-9][a-z0-9-]{0,160}$/;
const youtubePattern=/^[A-Za-z0-9_-]{11}$/;
const normalize=value=>String(value??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

export function isVerifiedVideo(v){
 return !!v&&youtubePattern.test(v.youtubeId||"")&&v.status==="verified"&&v.free===true&&typeof v.title==="string"&&!!v.title.trim()&&typeof v.channel==="string"&&!!v.channel.trim()&&(v.durationSeconds===null||(Number.isInteger(v.durationSeconds)&&v.durationSeconds>0))&&/^\d{4}-\d{2}-\d{2}$/.test(v.checkedAt||"")&&["principal","reforco","revisao","exercicios"].includes(v.role);
}
function validatedVideos(entries,context){
 const videos=entries.filter(isVerifiedVideo);
 const seen=new Set();
 for(const {youtubeId} of videos){
  if(seen.has(youtubeId))throw Error(`${context} — ID de vídeo repetido no mesmo registro: ${youtubeId}.`);
  seen.add(youtubeId);
 }
 const main=videos.filter(v=>v.role==="principal");
 if(main.length>1)throw Error(`${context} — no máximo um vídeo principal verificado; encontrados: ${main.map(v=>v.youtubeId).join(", ")}.`);
 return videos;
}
export function prepareCatalog(raw){
 if(raw?.schemaVersion!==1||!Array.isArray(raw.modules)||!Array.isArray(raw.topics))throw Error("Catálogo inválido.");
 const topics=new Map(),ids=new Set();
 for(const t of raw.topics){
  if(!t||!idPattern.test(t.id||"")||topics.has(t.id)||typeof t.discipline!=="string"||typeof t.topic!=="string"||!Array.isArray(t.videos))throw Error("Assunto inválido.");
  const videos=validatedVideos(t.videos,`Assunto "${t.topic}" (${t.id})`);
  topics.set(t.id,{id:t.id,discipline:t.discipline,topic:t.topic,videos});
 }
 const referenced=new Set();
 const modules=raw.modules.map(m=>{
  if(!m||!idPattern.test(m.id||"")||ids.has(m.id)||typeof m.discipline!=="string"||typeof m.axis!=="string"||!Number.isInteger(m.order)||!Array.isArray(m.topicIds)||!m.topicIds.length||new Set(m.topicIds).size!==m.topicIds.length)throw Error("Módulo inválido.");
  ids.add(m.id);
  const items=m.topicIds.map(id=>{const t=topics.get(id);if(!t||t.discipline!==m.discipline)throw Error("Vínculo curricular inválido.");referenced.add(id);return t});
  const objectives=Array.isArray(m.objectives)?m.objectives.map(o=>{
   if(!o||!idPattern.test(o.id||"")||typeof o.label!=="string"||!o.label.trim()||!Array.isArray(o.sourcePages)||!o.sourcePages.length||!o.sourcePages.every(p=>Number.isInteger(p)&&p>0)||!["mapped-from-mirror","mapped-from-primary"].includes(o.status))throw Error("Objetivo curricular inválido.");
   return {id:o.id,label:o.label,sourcePages:o.sourcePages};
  }):[];
  if(new Set(objectives.map(o=>o.id)).size!==objectives.length)throw Error("Objetivos duplicados.");
  const available=new Set(items.flatMap(t=>t.videos.map(v=>v.youtubeId)));
  const plan=Array.isArray(m.lessonPlan)?m.lessonPlan:[];
  // Um vídeo removido ou suspenso não invalida o módulo; só não aparece na sequência.
  const planSeen=new Set();
  const lessonPlan=plan.filter(x=>x&&youtubePattern.test(x.videoId||"")&&["study","review","practice"].includes(x.stage)&&available.has(x.videoId)&&!planSeen.has(x.videoId)&&(planSeen.add(x.videoId),true)).map(x=>({videoId:x.videoId,stage:x.stage}));
  const chapters=[],chapterIds=new Set(),chapterVideos=new Set(),stagesById=new Map(lessonPlan.map(x=>[x.videoId,x.stage]));
  for(const ch of Array.isArray(m.chapters)?m.chapters:[]){
   if(!ch||!idPattern.test(ch.id||"")||chapterIds.has(ch.id)||typeof ch.title!=="string"||!ch.title.trim()||!["study","review","practice"].includes(ch.stage)||!Array.isArray(ch.videoIds))continue;
   const videoIds=ch.videoIds.filter(id=>available.has(id)&&stagesById.get(id)===ch.stage&&!chapterVideos.has(id)&&(chapterVideos.add(id),true));
   if(videoIds.length){chapterIds.add(ch.id);chapters.push({id:ch.id,title:ch.title,stage:ch.stage,videoIds})}
  }
  return {id:m.id,discipline:m.discipline,axis:m.axis,order:m.order,topics:items,objectives,lessonPlan,chapters,prerequisites:m.prerequisites??[],curriculumNote:typeof m.curriculumNote==="string"?m.curriculumNote:""};
 });
 if(referenced.size!==topics.size)throw Error("Assuntos sem módulo.");
 const ordered=orderModules(modules);
 const reading=raw.literaryReading?.works??[];
 if(!Array.isArray(reading)||new Set(reading.map(w=>w.id)).size!==reading.length||reading.some(w=>!idPattern.test(w.id||"")||typeof w.title!=="string"||typeof w.author!=="string"||!Array.isArray(w.videos)))throw Error("Lista literária inválida.");
 const works=reading.map(w=>{
  const videos=validatedVideos(w.videos,`Obra "${w.title}" (${w.id})`);
  return {...w,videos};
 });
 const literarySources=(raw.literaryReading?.curationSources??[]).filter(s=>s&&s.status==="source-discovery"&&typeof s.title==="string"&&typeof s.note==="string"&&s.announcementUrl==="https://www.ba.gov.br/educacao/noticias/2024-10/556/uneb-realiza-projeto-de-leituras-de-obras-comentadas-do-vestibular-2025"&&s.channelUrl==="https://www.youtube.com/@pro-reitoriadeensinodegrad2601");
 return {modules:ordered,topics,reading:works,literarySources};
}
export function orderModules(modules){
 const byId=new Map(modules.map(m=>[m.id,m])),done=new Set(),visiting=new Set(),ordered=[];
 function visit(m){
  if(done.has(m.id))return;
  if(visiting.has(m.id))throw Error("Ciclo de pré-requisitos.");
  visiting.add(m.id);
  if(!Array.isArray(m.prerequisites)||new Set(m.prerequisites).size!==m.prerequisites.length)throw Error("Pré-requisitos inválidos.");
  for(const id of m.prerequisites){const p=byId.get(id);if(!p||p.discipline!==m.discipline)throw Error("Pré-requisito inválido.");visit(p)}
  visiting.delete(m.id);done.add(m.id);ordered.push(m);
 }
 modules.forEach(visit);return ordered;
}
export function coverage(catalog){
 const all=[...catalog.topics.values()];
 return {modules:catalog.modules.length,topics:all.length,covered:all.filter(t=>t.videos.some(v=>v.role==="principal")).length,videos:new Set(all.flatMap(t=>t.videos.map(v=>v.youtubeId))).size};
}
export function literaryCoverage(catalog){
 const works=catalog.reading??[];
 return {works:works.length,withVideo:works.filter(w=>w.videos.length>0).length,withPrimary:works.filter(w=>w.videos.some(v=>v.role==="principal")).length,videos:new Set(works.flatMap(w=>w.videos.map(v=>v.youtubeId))).size};
}
export function filterTrails(catalog,{discipline="",query="",status=""}={}){
 const term=normalize(query);
 return catalog.modules.filter(m=>!discipline||m.discipline===discipline).map(m=>{
  const full=normalize(m.axis+" "+m.discipline+" "+m.objectives.map(o=>o.label).join(" ")).includes(term);
  const topics=m.topics.filter(t=>{
   const available=t.videos.some(v=>v.role==="principal");
   return (!status||(status==="covered"?available:!available))&&(full||normalize(t.topic+" "+t.videos.map(v=>v.title+" "+v.channel).join(" ")).includes(term));
  });
  return {...m,topics};
 }).filter(m=>m.topics.length);
}
export function topicResources(topic,matrix,questions,lessons){
 const group=matrix?.disciplines?.find(d=>d.name===topic.discipline);
 const allowed=group?.disciplines||[topic.discipline];
 const match=x=>allowed.includes(x.disciplina)&&x.topic===topic.topic;
 return {questions:questions.filter(match),lessons:lessons.filter(match)};
}
function duration(seconds){const m=Math.ceil(seconds/60);return m<60?m+" min":Math.floor(m/60)+" h "+m%60+" min"}
const roles={principal:"Aula principal",reforco:"Reforço",revisao:"Revisão",exercicios:"Exercícios"};
const playlistLink=v=>typeof v.playlistUrl==="string"&&/^https:\/\/www\.youtube\.com\/playlist\?list=[A-Za-z0-9_-]{10,100}$/.test(v.playlistUrl)?'<a href="'+esc(v.playlistUrl)+'" target="_blank" rel="noopener noreferrer">Playlist relacionada</a>':"";

function mountVideoFinder(root,catalog,disciplines,{initial,getProgress,onOpen}){
 const search=root.querySelector("#video-quick-search"),discipline=root.querySelector("#video-quick-discipline");
 const results=root.querySelector("#video-quick-results"),count=root.querySelector("#video-quick-count");
 const clear=root.querySelector("#video-quick-clear"),more=root.querySelector("#video-quick-more");
 const batch=8;
 let limit=batch;
 const index=catalog.modules.flatMap(m=>m.topics.flatMap(t=>t.videos.map(v=>({
  video:v,moduleId:m.id,discipline:m.discipline,topic:t.topic,
  title:normalize(v.title),search:normalize([v.title,t.topic,v.channel,m.discipline,m.axis].join(" "))
 }))));
 if(disciplines.includes(initial?.discipline))discipline.value=initial.discipline;
 if(initial?.query)search.value=String(initial.query).slice(0,160);
 function redraw(){
  const value=normalize(search.value),terms=value?value.split(/\s+/):[];
  const active=!!(terms.length||discipline.value);
  clear.hidden=!active;
  if(!active){count.textContent="";results.replaceChildren();more.hidden=true;return}
  const matching=index.filter(entry=>(!discipline.value||entry.discipline===discipline.value)&&terms.every(term=>entry.search.includes(term)));
  matching.sort((a,b)=>Number(terms.every(term=>b.title.includes(term)))-Number(terms.every(term=>a.title.includes(term))));
  const distinct=new Map();
  for(const entry of matching)if(!distinct.has(entry.video.youtubeId))distinct.set(entry.video.youtubeId,entry);
  const found=[...distinct.values()];
  count.textContent=found.length===0?"Nenhuma videoaula encontrada.":found.length===1?"1 videoaula encontrada":found.length+" videoaulas encontradas";
  const progress=getProgress();
  results.innerHTML=found.slice(0,limit).map(({video,moduleId,discipline,topic})=>`<li>
   <button type="button" data-find-module="${esc(moduleId)}" data-find-video="${esc(video.youtubeId)}">
    <span><strong>${esc(video.title)}</strong><small>${esc(discipline)} · ${esc(topic)}${progress[video.youtubeId]===true?" · Concluída":""}</small></span>
    <span class="video-finder-arrow" aria-hidden="true">→</span>
   </button></li>`).join("");
  more.hidden=limit>=found.length;
 }
 const apply=()=>{limit=batch;redraw()};
 search.addEventListener("input",apply);
 discipline.addEventListener("change",apply);
 clear.addEventListener("click",()=>{search.value=discipline.value="";apply();search.focus()});
 more.addEventListener("click",()=>{
  const previous=limit;limit+=batch;redraw();
  results.querySelectorAll("button")[previous]?.focus();
 });
 results.addEventListener("click",event=>{
  const button=event.target.closest("button[data-find-video]");
  if(button)onOpen(button.dataset.findModule,button.dataset.findVideo);
 });
 redraw();
 return {refresh:redraw};
}

export function mountVideoTrails(root,catalog,options){
 const counts=coverage(catalog),disciplines=[...new Set(catalog.modules.map(m=>m.discipline))];
 let progress=Object.create(null),progressError="";
 try{progress=readVideoProgress(options.storage,options.user)}catch{progressError="Não foi possível ler o progresso local. O registro original foi preservado."}
 const completion=()=>videoCompletion(catalog,progress);
 const literary=literaryCoverage(catalog);
 const renderResources=videos=>videos.map(v=>'<article class="video-resource"><div><span class="m">'+roles[v.role]+' · '+(v.durationSeconds===null?'duração não confirmada':(v.durationApproximate?'aprox. ':'')+duration(v.durationSeconds))+'</span><h4>'+esc(v.title)+'</h4><p class="m">'+esc(v.channel)+' · '+(v.verificationLevel==="educational-reference"?"referência educacional conferida em ":"metadados conferidos em ")+esc(v.checkedAt)+'</p>'+(v.scopeNote?'<p class="m">'+esc(v.scopeNote)+'</p>':'')+'</div><div class="row"><button type="button" data-play="'+esc(v.youtubeId)+'">Reproduzir aqui</button><a href="https://www.youtube.com/watch?v='+esc(v.youtubeId)+'" target="_blank" rel="noopener noreferrer">Abrir no YouTube</a>'+playlistLink(v)+'<button type="button" data-complete="'+esc(v.youtubeId)+'" aria-pressed="'+String(progress[v.youtubeId]===true)+'" '+(progressError?'disabled':'')+'>'+(progress[v.youtubeId]===true?'Concluída · desmarcar':'Marcar como concluída')+'</button></div><div class="video-player" hidden></div></article>').join("");
 root.innerHTML='<div class="video-page"><div class="section-heading"><div><h1>Videoaulas</h1><p class="m">Busque uma aula ou siga os módulos de uma disciplina.</p></div></div>'+
 '<section class="card video-finder" aria-labelledby="video-finder-heading">'+
 '<div class="video-finder-heading"><h2 id="video-finder-heading">Buscar videoaulas</h2><button id="video-quick-clear" type="button" hidden>Limpar busca</button></div>'+
 '<div class="video-finder-controls"><label for="video-quick-search">Assunto ou título<input id="video-quick-search" type="search" maxlength="160" placeholder="Ex. hidrostática"></label>'+
 '<label for="video-quick-discipline">Disciplina<select id="video-quick-discipline" aria-label="Disciplina da busca de videoaulas"><option value="">Todas</option>'+disciplines.map(d=>'<option value="'+esc(d)+'">'+esc(d)+'</option>').join("")+'</select></label></div>'+
 '<p class="m" id="video-quick-count" role="status"></p><ul id="video-quick-results" class="video-finder-results" aria-label="Resultados da busca"></ul>'+
 '<button type="button" id="video-quick-more" hidden>Mostrar mais videoaulas</button></section>'+
 '<section class="card course-directory" id="video-course-directory"></section>'+
 '<details class="card" id="video-personal-library"><summary>Minha biblioteca — favoritos e anotações</summary></details>'+
 '<details class="card" id="video-review-center"><summary>Minha revisão — recomendações pelas avaliações</summary></details>'+
 '<section class="card video-classroom" id="video-classroom"></section>'+
 '<div class="grid video-metrics">'+[["Módulos",counts.modules],["Assuntos catalogados",counts.topics],["Assuntos com aula inicial",counts.covered+"/"+counts.topics],["Vídeos disponíveis no catálogo",counts.videos]].map(([label,n])=>'<article class="card"><div class="n">'+n+'</div><div class="m">'+label+'</div></article>').join("")+'</div>'+
 '<section class="card"><h2>Meu progresso em videoaulas</h2><p id="video-completion" role="status"></p><div class="bar"><i id="video-progress-bar" style="width:0%"></i></div><p class="m">Marque a aula como concluída após estudar. Abrir um vídeo não registra conclusão. O progresso fica neste dispositivo, separado por conta e sem alterar XP.</p><p id="video-progress-status" class="m" role="status">'+esc(progressError)+'</p><details id="video-sync"><summary>Sincronizar entre dispositivos</summary><p class="m">Compare os registros antes de escolher qual manter. Nenhum dado é enviado ou substituído automaticamente.</p><button type="button" data-sync-load>Consultar progresso na nuvem</button><p class="m" data-sync-status role="status"></p><div data-sync-list></div></details></section>'+
 '<details class="card" id="video-curricular-priorities"><summary>Prioridades de estudo — incidência histórica da UNEB</summary></details>'+
 '<details class="card" id="video-catalog-browser"><summary>Explorar catálogo completo</summary><section><p class="m">Estrutura derivada da matriz curricular atual; a conferência integral do edital ainda está pendente. Só são exibidos vídeos gratuitos com metadados verificados. Isso não significa que toda a aula foi assistida ou todo o objetivo curricular foi coberto. Ausência de vídeo não significa ausência do assunto no edital.</p><div class="video-filters">'+
 '<label>Disciplina<select id="video-discipline"><option value="">Todas as disciplinas</option>'+disciplines.map(d=>'<option value="'+esc(d)+'">'+esc(d)+'</option>').join("")+'</select></label>'+
 '<label>Busca<input id="video-search" type="search" placeholder="Assunto, eixo ou título"></label>'+
 '<label>Disponibilidade<select id="video-status"><option value="">Todos os assuntos</option><option value="covered">Com aula principal</option><option value="gap">Aguardando aula principal</option></select></label></div></section><p class="m" id="video-results-count" role="status" aria-live="polite"></p><div id="video-results"></div></details>'+ 
 '<details class="card" id="literary-videos"><summary>Obras literárias indicadas — '+literary.works+'</summary><p class="m">Anexo III da republicação do edital. A leitura integral continua recomendada. Os vídeos são complementares; não equivalem à conclusão da leitura.</p><p class="m">'+literary.withVideo+' de '+literary.works+' obras com algum vídeo · '+literary.withPrimary+' com análise principal · '+literary.videos+' vídeos literários</p>'+catalog.literarySources.map(s=>'<aside class="video-topic"><h4>'+esc(s.title)+'</h4><p class="m">'+esc(s.note)+'</p><div class="row"><a href="'+esc(s.announcementUrl)+'" target="_blank" rel="noopener noreferrer">Informação institucional</a><a href="'+esc(s.channelUrl)+'" target="_blank" rel="noopener noreferrer">Canal oficial da PROGRAD</a></div></aside>').join("")+'<div class="video-topic-list">'+catalog.reading.map(w=>'<article class="video-topic"><h4>'+esc(w.title)+'</h4><p class="m">'+esc(w.author)+'</p>'+(!w.videos.some(v=>v.role==="principal")?'<p class="m">Análise principal aguardando curadoria.</p>':'')+renderResources(w.videos)+'</article>').join("")+'</div></details></div>';
 const select=root.querySelector("#video-discipline"),search=root.querySelector("#video-search"),status=root.querySelector("#video-status"),results=root.querySelector("#video-results"),counter=root.querySelector("#video-results-count");
 if(options.initial){if(disciplines.includes(options.initial.discipline))select.value=options.initial.discipline;search.value=String(options.initial.query||"").slice(0,160)}
 const browser=root.querySelector("#video-catalog-browser");
 const openIds=new Set();let catalogDrawn=false,classroom=null,directory=null,library=null,reviewCenter=null,finder=null;
 const completionText=root.querySelector("#video-completion"),completionBar=root.querySelector("#video-progress-bar"),progressStatus=root.querySelector("#video-progress-status");
 const updateCompletion=()=>{const c=completion();completionText.textContent=c.completed+" de "+c.available+" vídeos disponíveis marcados como concluídos";completionBar.style.width=(c.available?Math.round(c.completed/c.available*100):0)+"%"};
 const refreshCompletion=next=>{
  progress=next;
  for(const toggle of root.querySelectorAll("[data-complete]")){
   const done=progress[toggle.dataset.complete]===true;
   toggle.textContent=done?"Concluída · desmarcar":"Marcar como concluída";toggle.setAttribute("aria-pressed",String(done));
  }
  updateCompletion();classroom?.refresh();directory?.refresh();library?.refresh();reviewCenter?.refresh();finder?.refresh();
 };
 updateCompletion();
 const titles=new Map([...catalog.topics.values(),...catalog.reading].flatMap(t=>t.videos.map(v=>[v.youtubeId,v.title])));
 const sync=mountVideoSync(root.querySelector("#video-sync"),{storage:options.storage,user:options.user,api:options.api,active:options.isActive||(()=>true),allowed:completion().ids,titles,onUpdate:refreshCompletion});
 const redraw=()=>{
  catalogDrawn=true;
  for(const node of results.querySelectorAll("details[data-module]")){if(node.open)openIds.add(node.dataset.module);else openIds.delete(node.dataset.module)}
  const filtered=filterTrails(catalog,{discipline:select.value,query:search.value,status:status.value});
  const unique=new Set(filtered.flatMap(m=>m.topics.map(t=>t.id)));
  counter.textContent=filtered.length+" módulo(s) · "+unique.size+" assunto(s)";
  if(!filtered.length){results.innerHTML='<div class="card"><h3>Nenhum resultado</h3><p>Altere os filtros ou a busca.</p></div>';return}
  results.innerHTML=filtered.map(m=>'<details class="card video-module" data-module="'+esc(m.id)+'" '+(openIds.has(m.id)||search.value.trim()?'open':'')+'><summary><div><span class="m">'+esc(m.discipline)+'</span><h3>'+esc(m.axis)+'</h3></div><span class="m">'+m.topics.filter(t=>t.videos.some(v=>v.role==="principal")).length+'/'+m.topics.length+' assuntos com aula</span></summary>'+(m.objectives.length?'<section class="video-topic"><h4>Objetivos de aprendizagem</h4>'+(m.prerequisites.length?'<p class="m">Pré-requisitos sugeridos: '+m.prerequisites.map(id=>esc(catalog.modules.find(x=>x.id===id).axis)).join(" · ")+'</p>':'')+'<p class="m">Mapeamento preliminar do edital · cópia da republicação</p><ul>'+m.objectives.map(o=>'<li>'+esc(o.label)+'</li>').join("")+'</ul>'+(m.curriculumNote?'<p class="m">'+esc(m.curriculumNote)+'</p>':'')+'</section>':'')+'<div class="video-topic-list">'+m.topics.map(t=>{
   const r=topicResources(t,options.matrix,options.questions,options.lessons);
   const videos=renderResources(t.videos);
   return '<article class="video-topic"><h4>'+esc(t.topic)+'</h4>'+(!t.videos.some(v=>v.role==="principal")?'<p class="m">Aula principal aguardando curadoria.</p>':'')+videos+
    '<div class="row">'+(r.lessons.length?'<button data-lesson="'+esc(r.lessons[0].id)+'">Estudar aula escrita</button>':'')+(r.questions.length?'<button data-practice="'+esc(t.id)+'">Praticar '+r.questions.length+' questão(ões)</button>':'')+'</div>'+(!r.lessons.length&&!r.questions.length?'<p class="m">Ainda não há aula escrita nem questões vinculadas a este assunto.</p>':'')+'</article>';
  }).join("")+'</div></details>').join("");
 };
 browser.addEventListener("toggle",()=>{if(browser.open&&!catalogDrawn)redraw()});
 for(const element of [select,search,status])element.addEventListener(element===search?"input":"change",redraw);
 root.addEventListener("click",event=>{
  const button=event.target.closest("button");if(!button||!root.contains(button))return;
  if(options.isActive&&!options.isActive())return;
  if(button.dataset.play){
   const id=button.dataset.play;
   if(!completion().ids.has(id))return;
   const player=button.closest(".video-resource")?.querySelector(".video-player");
   if(!player)return;
   if(!player.hidden){player.replaceChildren();player.hidden=true;button.textContent="Reproduzir aqui";return}
   for(const other of root.querySelectorAll(".video-player:not([hidden])")){
    other.replaceChildren();other.hidden=true;const toggle=other.closest(".video-resource")?.querySelector("[data-play]");if(toggle)toggle.textContent="Reproduzir aqui";
   }
   const iframe=document.createElement("iframe");
   iframe.src=embedUrl(id);iframe.title="Videoaula no YouTube";iframe.loading="lazy";
   iframe.allow="encrypted-media; picture-in-picture; fullscreen";iframe.allowFullscreen=true;
   iframe.referrerPolicy="strict-origin-when-cross-origin";
   player.replaceChildren(iframe);player.hidden=false;button.textContent="Fechar vídeo";return;
  }
  if(button.dataset.complete){
   const id=button.dataset.complete;
   try{
    // Releitura evita substituir dados anteriores de outros vídeos.
    const current=readVideoProgress(options.storage,options.user);
    progress=setVideoCompleted(options.storage,options.user,id,current[id]!==true,completion().ids);
    refreshCompletion(progress);sync?.invalidate();progressStatus.textContent=progress[id]?"Conclusão salva neste dispositivo.":"Conclusão removida.";
   }catch{progressStatus.textContent="Não foi possível salvar o progresso. Confira o armazenamento do navegador."}
   return;
  }
  if(button.dataset.lesson&&options.lessons.some(l=>l.id===button.dataset.lesson))options.onLesson(button.dataset.lesson);
  if(button.dataset.practice){const t=catalog.topics.get(button.dataset.practice);if(!t)return;const r=topicResources(t,options.matrix,options.questions,options.lessons);if(r.questions.length)options.onPractice(r.questions[0]);}
 });
 classroom=mountClassroom(root.querySelector("#video-classroom"),catalog,{user:options.user,storage:options.storage,active:options.isActive,onLibraryChange:()=>library?.refresh(),onAssessmentChange:()=>reviewCenter?.refresh(),initial:options.initial,getProgress:()=>progress,renderResources,topicResources:t=>topicResources(t,options.matrix,options.questions,options.lessons)});
 const openCourseModule=(id,videoId=null)=>{
  if(options.isActive&&!options.isActive())return;
  const m=catalog.modules.find(x=>x.id===id);
  if(!m)return;
  directory?.show(m.discipline);classroom?.openModule(id,videoId);
 };
 finder=mountVideoFinder(root,catalog,disciplines,{initial:options.initial,getProgress:()=>progress,onOpen:openCourseModule});
 directory=mountCourseDirectory(root.querySelector("#video-course-directory"),catalog,{getProgress:()=>progress,onModule:openCourseModule,onResume:()=>classroom?.resume(),initial:options.initial});
 library=mountVideoLibrary(root.querySelector("#video-personal-library"),catalog,{storage:options.storage,user:options.user,active:options.isActive,getProgress:()=>progress,onOpen:openCourseModule,onChange:()=>classroom?.refresh()});
 reviewCenter=mountReviewCenter(root.querySelector("#video-review-center"),catalog,{storage:options.storage,user:options.user,active:options.isActive,getProgress:()=>progress,topicResources:t=>topicResources(t,options.matrix,options.questions,options.lessons),onOpen:openCourseModule,onPractice:id=>{const t=catalog.topics.get(id);if(!t)return;const r=topicResources(t,options.matrix,options.questions,options.lessons);if(r.questions.length)options.onPractice(r.questions[0]);},onAssessment:id=>{const m=catalog.modules.find(x=>x.id===id);if(m){directory?.show(m.discipline);classroom?.openAssessment(id);}}});
 mountPriorities(root.querySelector("#video-curricular-priorities"),catalog,{active:options.isActive||(()=>true),onModule:openCourseModule});
 if(options.resumeClassroom)classroom.resume();
}
