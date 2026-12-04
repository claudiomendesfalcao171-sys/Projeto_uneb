// Sala de aula: sequência de estudo baseada no catálogo, sem duplicar progresso.
const roleLabels={principal:"Aula principal",reforco:"Aprofundamento",revisao:"Revisão",exercicios:"Exercícios"};
export function moduleSequence(module){
 const seen=new Set(),items=[];
 for(const topic of module?.topics??[]){
  for(const video of topic.videos??[]){
   if(seen.has(video.youtubeId))continue;
   seen.add(video.youtubeId);items.push({video,topic});
  }
 }
 return items;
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
 const d=root.ownerDocument,modules=catalog.modules;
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
 nav.append(prev,next,resume);viewer.append(heading,meta,resource,resources,nav);
 const outlineHeading=make("h3","Aulas do módulo"),outline=make("ol",undefined,"video-classroom-outline"),objectives=make("details");
 objectives.append(make("summary","Objetivos e pré-requisitos"));const objectiveBody=make("div");objectives.append(objectiveBody);
 sidebar.append(outlineHeading,outline,objectives);layout.append(viewer,sidebar);
 root.replaceChildren(header,selectors,progressText,bar,layout);
 const save=()=>{try{if(module&&items[index])options.storage.setItem(key,JSON.stringify({moduleId:module.id,videoId:items[index].video.youtubeId}));}catch{}};
 function refresh(){
  const p=moduleProgress(module,options.getProgress());progressText.textContent=p.completed+" de "+p.total+" aulas marcadas como concluídas · "+p.percent+"%";bar.value=p.percent;
  for(const b of outline.querySelectorAll("button[data-classroom-index]")){
   const i=Number(b.dataset.classroomIndex),item=items[i],done=options.getProgress()[item.video.youtubeId]===true;
   b.querySelector("[data-lesson-state]").textContent=done?"Concluída":"Pendente";
   b.setAttribute("aria-current",i===index?"step":"false");
  }
  resume.disabled=!items.length||p.completed===p.total;
 }
 function choose(i,{persist=true}={}){
  if(i<0||i>=items.length)return;
  index=i;const {video,topic}=items[i];heading.textContent=video.title;meta.textContent="Aula "+(i+1)+" de "+items.length+" · "+topic.topic+" · "+(roleLabels[video.role]||"Aula");
  resource.innerHTML=options.renderResources([video]);
  resources.replaceChildren();const linked=options.topicResources(topic);
  if(linked.lessons.length){const b=make("button","Aula escrita");b.type="button";b.dataset.lesson=linked.lessons[0].id;resources.append(b)}
  if(linked.questions.length){const b=make("button","Praticar "+linked.questions.length+" questão(ões)");b.type="button";b.dataset.practice=topic.id;resources.append(b)}
  if(!linked.lessons.length&&!linked.questions.length)resources.append(make("p","Sem material escrito ou questões vinculadas a este assunto.","m"));
  prev.disabled=i===0;next.disabled=i===items.length-1;refresh();if(persist)save();
 }
 function showModule(id,{restore=false,persist=true}={}){
  const m=modules.find(x=>x.id===id);if(!m)return false;
  module=m;discipline.field.value=m.discipline;moduleSelect.field.replaceChildren();
  for(const [i,x] of modules.filter(x=>x.discipline===m.discipline).entries()){
   const opt=make("option",(i+1)+". "+x.axis);opt.value=x.id;moduleSelect.field.append(opt)
  }
  moduleSelect.field.value=m.id;items=moduleSequence(m);index=-1;outline.replaceChildren();objectiveBody.replaceChildren();
  if(m.prerequisites.length)objectiveBody.append(make("p","Pré-requisitos sugeridos: "+m.prerequisites.map(id=>modules.find(x=>x.id===id)?.axis).filter(Boolean).join(" · "),"m"));
  const ul=make("ul");for(const o of m.objectives)ul.append(make("li",o.label));objectiveBody.append(ul);
  if(m.curriculumNote)objectiveBody.append(make("p",m.curriculumNote,"m"));
  for(const [i,item] of items.entries()){
   const li=make("li"),b=button("",()=>choose(i));b.dataset.classroomIndex=String(i);
   b.append(make("span",(i+1)+". "+item.video.title),make("small",item.topic.topic+" · "+(roleLabels[item.video.role]||"Aula"),"m"));const state=make("small");state.dataset.lessonState="";b.append(state);li.append(b);outline.append(li)
  }
  if(!items.length){heading.textContent="Módulo aguardando videoaulas";meta.textContent="Nenhum vídeo liberado.";resource.replaceChildren();resources.replaceChildren();prev.disabled=next.disabled=true;refresh();return true}
  const restored=restore&&saved?.moduleId===m.id?items.findIndex(x=>x.video.youtubeId===saved.videoId):-1;
  choose(restored>=0?restored:nextLessonIndex(items,options.getProgress()),{persist});return true;
 }
 discipline.field.addEventListener("change",()=>{const m=modules.find(x=>x.discipline===discipline.field.value);if(m)showModule(m.id)});
 moduleSelect.field.addEventListener("change",()=>showModule(moduleSelect.field.value));
 if(module)showModule(module.id,{restore:!initial,persist:false});
 return {refresh,openModule(id){if(showModule(id)){root.scrollIntoView?.({block:"start"});discipline.field.focus();}}};
}
