import {moduleSequence,moduleProgress} from "./video-classroom.mjs";
const shortNames={"Língua Portuguesa":"Português","Literatura Brasileira":"Literatura","História / Atualidades":"História e Atualidades"};
const subjectCodes={"Língua Portuguesa":"LP","Literatura Brasileira":"LT","Inglês":"EN","História / Atualidades":"HI","Geografia":"GE","Matemática":"MA","Física":"FI","Química":"QU","Biologia":"BI"};
export function courseProgress(modules,progress){
 const ids=new Set(modules.flatMap(m=>moduleSequence(m).map(x=>x.video.youtubeId)));
 const completed=[...ids].filter(id=>progress[id]===true).length;
 const finishedModules=modules.filter(m=>{const p=moduleProgress(m,progress);return p.total>0&&p.completed===p.total}).length;
 return {total:ids.size,completed,percent:ids.size?Math.round(completed/ids.size*100):0,finishedModules,moduleCount:modules.length};
}
export function nextModule(modules,progress){
 return modules.find(m=>{const p=moduleProgress(m,progress);return p.completed<p.total})??modules.find(m=>moduleSequence(m).length>0)??modules[0];
}
export function mountCourseDirectory(root,catalog,{getProgress,onModule,onResume,initial}){
 const d=root.ownerDocument,groups=new Map(),cards=new Map(),moduleCards=new Map();
 for(const m of catalog.modules){if(!groups.has(m.discipline))groups.set(m.discipline,[]);groups.get(m.discipline).push(m)}
 const make=(tag,txt,cls)=>{const node=d.createElement(tag);if(txt!==undefined)node.textContent=txt;if(cls)node.className=cls;return node};
 const btn=(txt,fn)=>{const b=make("button",txt);b.type="button";b.addEventListener("click",fn);return b};
 function meter(parent,label){const text=make("p",undefined,"m"),bar=make("progress");bar.max=100;bar.value=0;bar.setAttribute("aria-label",label);parent.append(text,bar);return {text,bar}}
 const header=make("div",undefined,"course-directory-header"),title=make("div");
 title.append(make("p","CENTRAL DE CURSOS","eyebrow"),make("h2","Escolha sua disciplina"),make("p","Siga os módulos na ordem sugerida ou retome sua aula. O progresso é de videoaulas concluídas, não de domínio do edital.","m"));
 header.append(title,btn("Retomar última aula",()=>onResume?.()));
 const grid=make("div",undefined,"course-directory-grid"),detail=make("section",undefined,"course-directory-detail");detail.hidden=true;
 const detailTitle=make("h3"),detailText=make("p",undefined,"m"),moduleGrid=make("div",undefined,"course-module-grid");
 const detailHeader=make("div",undefined,"course-directory-header"),detailInfo=make("div");detailInfo.append(detailTitle,detailText);
 const continueButton=btn("Continuar curso",()=>{const m=nextModule(groups.get(selected)??[],getProgress());if(m)onModule(m.id)});
 const back=btn("Todas as disciplinas",()=>show(null,true));
 const detailActions=make("div",undefined,"row");detailActions.append(continueButton,back);detailHeader.append(detailInfo,detailActions);detail.append(detailHeader,moduleGrid);
 let selected=null;
 for(const [name,modules] of groups){
  const card=make("article",undefined,"course-directory-card"),b=btn("",()=>show(name,true));
  b.className="course-directory-select";b.setAttribute("aria-pressed","false");
  const mark=make("span",subjectCodes[name]??"•","course-subject-code");mark.setAttribute("aria-hidden","true");
  const heading=make("span",shortNames[name]??name,"course-subject-name");
  b.append(mark,heading);card.append(b);
  const progress=meter(card,"Videoaulas concluídas em "+name);
  card.append(make("p",modules.length+" módulos","m"));cards.set(name,{b,card,...progress});grid.append(card)
 }
 function refresh(){
  const progress=getProgress();
  for(const [name,card] of cards){const p=courseProgress(groups.get(name),progress);card.text.textContent=p.completed+"/"+p.total+" aulas · "+p.percent+"%";card.bar.value=p.percent}
  if(selected){
   const p=courseProgress(groups.get(selected),progress);detailText.textContent=p.finishedModules+"/"+p.moduleCount+" módulos com todas as videoaulas marcadas · "+p.completed+"/"+p.total+" aulas distintas";
   continueButton.textContent=p.total>0&&p.completed===p.total?"Revisar curso":"Continuar curso";
   for(const [id,item] of moduleCards){const p=moduleProgress(item.module,progress);item.text.textContent=p.completed+"/"+p.total+" aulas · "+p.percent+"%";item.bar.value=p.percent;item.action.textContent=p.total===0?"Abrir módulo":p.completed===p.total?"Revisar módulo":p.completed?"Continuar módulo":"Iniciar módulo";}
  }
 }
 function show(name,focus=false){
  if(name!==null&&!groups.has(name))return;
  const previous=selected;selected=name;
  for(const [key,{b,card}] of cards){b.setAttribute("aria-pressed",String(key===name));card.classList.toggle("selected",key===name)}
  detail.hidden=!name;moduleCards.clear();moduleGrid.replaceChildren();
  if(!name){if(focus)cards.get(previous)?.b.focus();return}
  detailTitle.textContent=shortNames[name]??name;
  const modules=groups.get(name);
  modules.forEach((m,i)=>{
   const card=make("article",undefined,"course-module-card");card.append(make("p","MÓDULO "+String(i+1).padStart(2,"0"),"eyebrow"),make("h4",m.axis));
   if(m.chapters?.length)card.append(make("p",m.chapters.length+" capítulos temáticos","m"));
   const p=meter(card,"Videoaulas concluídas no módulo "+m.axis);
   const prereq=m.prerequisites.map(id=>catalog.modules.find(x=>x.id===id)?.axis).filter(Boolean);
   if(prereq.length)card.append(make("p","Pré-requisitos sugeridos: "+prereq.join(" · "),"m"));
   const action=btn("Abrir módulo",()=>onModule(m.id));card.append(action);moduleCards.set(m.id,{module:m,action,...p});moduleGrid.append(card)
  });
  refresh();if(focus){detailTitle.tabIndex=-1;detailTitle.focus();detail.scrollIntoView?.({block:"nearest"})}
 }
 root.replaceChildren(header,grid,detail);
 if(groups.has(initial?.discipline))show(initial.discipline);else refresh();
 return {refresh,show};
}
