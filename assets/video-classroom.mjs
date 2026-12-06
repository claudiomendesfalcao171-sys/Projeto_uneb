// Sala de aula: sequência de estudo baseada no catálogo, sem duplicar progresso.
import {mountAssessment} from "./module-assessment.mjs";
import {mountVideoNotes} from "./video-notes.mjs";
import {readFavorite,setFavorite} from "./video-library.mjs";
const roleLabels={principal:"Aula principal",reforco:"Aprofundamento",revisao:"Revisão",exercicios:"Exercícios"};
const stageLabels={study:"Teoria e aprofundamento",review:"Revisão",practice:"Exercícios resolvidos"};
const stageOrder=["study","review","practice"];
export function moduleSequence(module){
 const available=new Map(),items=[],seen=new Set();
 for(const topic of module?.topics??[]){
  for(const video of topic.videos??[]){
   if(!available.has(video.youtubeId))available.set(video.youtubeId,{video,topic,topics:[]});
   available.get(video.youtubeId).topics.push(topic);
  }
 }
 const append=(id,stage)=>{
  if(seen.has(id)||!available.has(id))return;
  const item=available.get(id);
  seen.add(id);items.push({...item,stage:stageOrder.includes(stage)?stage:({revisao:"review",exercicios:"practice"}[item.video.role]||"study")});
 };
 for(const item of module?.lessonPlan??[])append(item.videoId,item.stage);
 for(const id of available.keys())append(id);
 return items.sort((a,b)=>stageOrder.indexOf(a.stage)-stageOrder.indexOf(b.stage));
}
// Preserve a sequência global inclusive quando novas aulas ainda não têm capítulo explícito.
export function moduleChapters(module){
 const items=moduleSequence(module),byVideo=new Map(),groups=[];
 for(const ch of module?.chapters??[])for(const id of ch.videoIds)if(!byVideo.has(id))byVideo.set(id,ch);
 for(const [index,item] of items.entries()){
  const ch=byVideo.get(item.video.youtubeId);
  const valid=ch&&ch.stage===item.stage;
  const key=valid?ch.id:"fallback-"+item.stage;
  let group=groups[groups.length-1];
  if(!group||group.key!==key){group={key,title:valid?ch.title:stageLabels[item.stage],stage:item.stage,items:[]};groups.push(group)}
  group.items.push({item,index});
 }
 return groups;
}
export function chapterProgress(group,progress){
 const total=group.items.length,completed=group.items.filter(x=>progress[x.item.video.youtubeId]===true).length;
 return {total,completed,percent:total?Math.round(completed/total*100):0};
}
export function sharedVideoLocations(modules){
 const map=new Map();
 for(const m of modules)for(const item of moduleSequence(m)){
  const id=item.video.youtubeId;if(!map.has(id))map.set(id,[]);
  map.get(id).push({id:m.id,discipline:m.discipline,axis:m.axis});
 }
 return map;
}
export function moduleProgress(module,progress){
 const items=moduleSequence(module),total=items.length,completed=items.filter(x=>progress[x.video.youtubeId]===true).length;
 return {total,completed,percent:total?Math.round(completed/total*100):0};
}
export function nextLessonIndex(items,progress){
 const i=items.findIndex(x=>progress[x.video.youtubeId]!==true);
 return i>=0?i:items.length?0:-1;
}
export function mountClassroom(root,catalog,options){
 const d=root.ownerDocument,modules=catalog.modules,sharedLocations=sharedVideoLocations(modules);
 let chapterViews=[];
 const make=(tag,text,cls)=>{const n=d.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
 const button=(label,action)=>{const n=make("button",label);n.type="button";n.addEventListener("click",action);return n};
 const select=(label,items)=>{const wrap=make("label",label),field=make("select");for(const [value,title] of items){const opt=make("option",title);opt.value=value;field.append(opt)}wrap.append(field);return {wrap,field}};
 const disciplines=[...new Set(modules.map(m=>m.discipline))];
 const key="rota-uneb-classroom-v1:"+encodeURIComponent(options.user);
 let saved=null;try{saved=JSON.parse(options.storage.getItem(key)||"null")}catch{}
 let module=modules.find(m=>m.id===saved?.moduleId)||modules[0],items=[],index=-1;
 const initial=options.initial?.discipline;
 if(disciplines.includes(initial)&&module?.discipline!==initial)module=modules.find(m=>m.discipline===initial);
 const header=make("div",undefined,"video-classroom-header");
 header.append(make("p","SALA DE AULA","eyebrow"),make("h2","Minha trilha de estudos"),make("p","Escolha um módulo, siga a sequência sugerida e marque as aulas que estudar. Nenhuma aula é reproduzida automaticamente.","m"));
 const selectors=make("div",undefined,"video-filters");
 const discipline=select("Disciplina",disciplines.map(x=>[x,x])),moduleSelect=select("Módulo",[]);
 selectors.append(discipline.wrap,moduleSelect.wrap);
 const progressText=make("p",undefined,"m"),bar=make("progress");bar.max=100;bar.value=0;bar.setAttribute("aria-label","Progresso das videoaulas do módulo");
 progressText.setAttribute("role","status");
 const layout=make("div",undefined,"video-classroom-layout"),viewer=make("div",undefined,"video-classroom-viewer"),sidebar=make("aside",undefined,"video-classroom-sidebar");
 const heading=make("h3","Aula selecionada"),meta=make("p",undefined,"m"),resource=make("div"),resources=make("div",undefined,"row");
 const nav=make("div",undefined,"row");
 const prev=button("← Aula anterior",()=>choose(index-1)),next=button("Próxima aula →",()=>choose(index+1));
 const resume=button("Continuar pela primeira pendente",()=>choose(nextLessonIndex(items,options.getProgress())));
 const favoriteStatus=make("p",undefined,"m");favoriteStatus.setAttribute("role","status");
 const favorite=button("Adicionar aos favoritos",()=>{if(options.active&&!options.active())return;const id=items[index]?.video.youtubeId;if(!id)return;try{const value=setFavorite(options.storage,options.user,id,!readFavorite(options.storage,options.user,id));favoriteStatus.textContent=value?"Aula adicionada aos favoritos.":"Aula removida dos favoritos.";refresh();options.onLibraryChange?.()}catch{favoriteStatus.textContent="Não foi possível alterar o favorito. O registro anterior foi preservado."}});
 favorite.setAttribute("aria-pressed","false");
 const notesRoot=make("section",undefined,"video-notes");
 nav.append(prev,next,resume);viewer.append(heading,meta,resource,favorite,favoriteStatus,resources,nav,notesRoot);
 const outlineHeading=make("h3","Aulas do módulo"),outline=make("div",undefined,"video-classroom-outline"),objectives=make("details");
 objectives.append(make("summary","Objetivos e pré-requisitos"));const objectiveBody=make("div");objectives.append(objectiveBody);
 const practice=make("section",undefined,"video-classroom-practice");
 sidebar.append(outlineHeading,outline,objectives,practice);layout.append(viewer,sidebar);
 const assessmentRoot=make("section",undefined,"module-assessment");
 root.replaceChildren(header,selectors,progressText,bar,layout,assessmentRoot);
 const assessment=mountAssessment(assessmentRoot,{storage:options.storage,user:options.user,topicResources:options.topicResources,active:options.active,onChange:()=>options.onAssessmentChange?.()});
 const notes=mountVideoNotes(notesRoot,{storage:options.storage,user:options.user,active:options.active,onChange:()=>{refresh();options.onLibraryChange?.()}});
 const save=()=>{try{if(module&&items[index])options.storage.setItem(key,JSON.stringify({moduleId:module.id,videoId:items[index].video.youtubeId,title:items[index].video.title}));}catch{}};
 const isFavorite=id=>{try{return readFavorite(options.storage,options.user,id)}catch{return false}};
 function sharedLabel(id){const locations=sharedLocations.get(id)??[];return locations.length>1?" · Compartilhada em "+locations.length+" módulos":""}
 function refresh(){
  const id=items[index]?.video.youtubeId;const marked=id?isFavorite(id):false;
  favorite.disabled=!id;favorite.textContent=marked?"Remover dos favoritos":"Adicionar aos favoritos";favorite.setAttribute("aria-pressed",String(marked));
  const p=moduleProgress(module,options.getProgress());progressText.textContent=p.completed+" de "+p.total+" aulas marcadas como concluídas · "+p.percent+"%";bar.value=p.percent;
  for(const b of outline.querySelectorAll("button[data-classroom-index]")){
   const i=Number(b.dataset.classroomIndex),item=items[i],done=options.getProgress()[item.video.youtubeId]===true;
   b.querySelector("[data-lesson-state]").textContent=(done?"Concluída":"Pendente")+(notes.hasNote(item.video.youtubeId)?" · Com anotação":"")+(isFavorite(item.video.youtubeId)?" · Favorita":"");
   b.setAttribute("aria-current",i===index?"step":"false");
  }
  for(const {group,summary,meter} of chapterViews){const p=chapterProgress(group,options.getProgress());summary.textContent=p.completed+"/"+p.total+" aulas · "+p.percent+"%";meter.value=p.percent;}
  resume.disabled=!items.length||p.completed===p.total;
 }
 function choose(i,{persist=true}={}){
  if(i<0||i>=items.length)return;
  index=i;favoriteStatus.textContent="";const {video,topic,topics,stage}=items[i];heading.textContent=video.title;meta.textContent="Aula "+(i+1)+" de "+items.length+" · "+stageLabels[stage]+" · "+topic.topic+sharedLabel(video.youtubeId);
  for(const {group,section} of chapterViews)if(group.items.some(x=>x.index===i))section.open=true;
  resource.innerHTML=options.renderResources([video]);notes.show(video);
  resources.replaceChildren();const linkedTopics=topics.map(t=>({topic:t,...options.topicResources(t)}));const written=new Set();
  for(const linked of linkedTopics){
   if(linked.lessons.length&&!written.has(linked.lessons[0].id)){written.add(linked.lessons[0].id);const b=make("button","Aula escrita: "+linked.topic.topic);b.type="button";b.dataset.lesson=linked.lessons[0].id;resources.append(b)}
   if(linked.questions.length){const b=make("button","Praticar: "+linked.topic.topic+" ("+linked.questions.length+")");b.type="button";b.dataset.practice=linked.topic.id;resources.append(b)}
  }
  if(!resources.childElementCount)resources.append(make("p","Sem material escrito ou questões vinculadas a este assunto.","m"));
  prev.disabled=i===0;next.disabled=i===items.length-1;refresh();if(persist)save();
 }
 function showModule(id,{restore=false,persist=true,videoId=null}={}){
  const m=modules.find(x=>x.id===id);if(!m)return false;
  module=m;discipline.field.value=m.discipline;moduleSelect.field.replaceChildren();
  for(const [i,x] of modules.filter(x=>x.discipline===m.discipline).entries()){
   const opt=make("option",(i+1)+". "+x.axis);opt.value=x.id;moduleSelect.field.append(opt)
  }
  moduleSelect.field.value=m.id;items=moduleSequence(m);index=-1;chapterViews=[];outline.replaceChildren();objectiveBody.replaceChildren();
  assessment.show(m);
  if(m.prerequisites.length)objectiveBody.append(make("p","Pré-requisitos sugeridos: "+m.prerequisites.map(id=>modules.find(x=>x.id===id)?.axis).filter(Boolean).join(" · "),"m"));
  const ul=make("ul");for(const o of m.objectives)ul.append(make("li",o.label));objectiveBody.append(ul);
  if(m.curriculumNote)objectiveBody.append(make("p",m.curriculumNote,"m"));
  const groups=moduleChapters(m);
  for(const [chapterIndex,group] of groups.entries()){
   const section=make("details",undefined,"video-chapter"),head=make("summary");
   const name=make("span",String(chapterIndex+1).padStart(2,"0")+" · "+group.title);
   const summary=make("small",undefined,"m"),meter=make("progress");meter.max=100;meter.value=0;meter.setAttribute("aria-label","Progresso de "+group.title);
   head.append(name,summary);section.append(head,meter);
   section.open=groups.length===1;
   const list=make("ol");
   for(const {item,index:i} of group.items){
    const li=make("li"),b=button("",()=>choose(i));b.dataset.classroomIndex=String(i);
    b.append(make("span",(i+1)+". "+item.video.title),make("small",item.topic.topic+" · "+(roleLabels[item.video.role]||"Aula")+sharedLabel(item.video.youtubeId),"m"));const state=make("small");state.dataset.lessonState="";b.append(state);li.append(b);list.append(li)
   }
   section.append(list);outline.append(section);chapterViews.push({group,section,summary,meter});
  }
  if(items.some(x=>(sharedLocations.get(x.video.youtubeId)?.length??0)>1))objectiveBody.append(make("p","Aulas compartilhadas aparecem em mais de um módulo. A conclusão e as anotações são únicas por vídeo; não é necessário assistir novamente para registrar progresso.","m"));
  practice.replaceChildren(make("h4","Prática do módulo"));
  const practiceTopics=[];
  for(const t of m.topics){const linked=options.topicResources(t);if(linked.questions.length){practiceTopics.push({topic:t,count:linked.questions.length})}}
  if(practiceTopics.length){
   practice.append(make("p","Escolha um assunto para resolver questões disponíveis. A conclusão das aulas não mede o desempenho nos exercícios.","m"));
   for(const {topic,count} of practiceTopics){const b=make("button",topic.topic+" ("+count+")");b.type="button";b.dataset.practice=topic.id;practice.append(b)}
  }else practice.append(make("p","Questões de fixação ainda não vinculadas a este módulo.","m"));
  if(!items.some(x=>x.stage==="review"))practice.append(make("p","Revisão em vídeo ainda não cadastrada como etapa específica.","m"));
  practice.append(button("Ir à avaliação do módulo",()=>{assessmentRoot.scrollIntoView?.({block:"start"});assessmentRoot.tabIndex=-1;assessmentRoot.focus()}));
  if(!items.length){notes.show(null);heading.textContent="Módulo aguardando videoaulas";meta.textContent="Nenhum vídeo liberado.";resource.replaceChildren();resources.replaceChildren();prev.disabled=next.disabled=true;refresh();return true}
  const restored=videoId?items.findIndex(x=>x.video.youtubeId===videoId):restore&&saved?.moduleId===m.id?items.findIndex(x=>x.video.youtubeId===saved.videoId):-1;
  choose(restored>=0?restored:nextLessonIndex(items,options.getProgress()),{persist});return true;
 }
 discipline.field.addEventListener("change",()=>{const m=modules.find(x=>x.discipline===discipline.field.value);if(m)showModule(m.id)});
 moduleSelect.field.addEventListener("change",()=>showModule(moduleSelect.field.value));
 if(module)showModule(module.id,{restore:!initial,persist:false});
 function focusVideo(){
  heading.tabIndex=-1;heading.focus({preventScroll:true});heading.scrollIntoView?.({block:"start"});
 }
 return {refresh,openAssessment(id){if(showModule(id)){assessmentRoot.scrollIntoView?.({block:"start"});assessmentRoot.tabIndex=-1;assessmentRoot.focus();}},
  openModule(id,videoId=null){
   if(!showModule(id,{videoId}))return;
   if(videoId)focusVideo();
   else{root.scrollIntoView?.({block:"start"});discipline.field.focus()}
  },resume:focusVideo};
}
