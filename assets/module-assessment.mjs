// Avaliação formativa local: independente do XP, da revisão espaçada e das videoaulas.
const MAX_QUESTIONS=10;
const priority=q=>q.origemTipo==="uneb"?0:q.origemTipo==="vestibular"?1:2;
export function assessmentPool(module,topicResources){
 const seen=new Set(),groups=[];
 for(const topic of module.topics){
  const questions=topicResources(topic).questions.filter(q=>q&&typeof q.id==="string"&&typeof q.q==="string"&&typeof q.e==="string"&&Array.isArray(q.o)&&[4,5].includes(q.o.length)&&q.o.every(x=>typeof x==="string")&&Number.isInteger(q.a)&&q.a>=0&&q.a<q.o.length&&!q.imagemUrl).sort((a,b)=>priority(a)-priority(b));
  const unique=questions.filter(q=>{if(seen.has(q.id))return false;seen.add(q.id);return true});
  if(unique.length)groups.push(unique);
 }
 const items=[];
 for(let round=0;items.length<MAX_QUESTIONS&&groups.some(g=>g.length>round);round++){
  for(const group of groups){if(group[round]&&items.length<MAX_QUESTIONS)items.push(group[round])}
 }
 return {items,available:seen.size,topics:groups.length};
}
export function gradeAssessment(items,answers){
 if(!items.length||items.length!==answers.length||answers.some((a,i)=>!Number.isInteger(a)||a<0||a>=items[i].o.length))throw Error("Respostas incompletas.");
 const topics=new Map();let correct=0;
 for(const [i,q] of items.entries()){
  const t=topics.get(q.topic)||{topic:q.topic,correct:0,total:0};t.total++;
  if(q.a===answers[i]){correct++;t.correct++}topics.set(q.topic,t);
 }
 return {correct,total:items.length,percent:Math.round(correct/items.length*100),topics:[...topics.values()]};
}
export function readAssessmentRecords(storage,user){
 if(typeof user!=="string"||!user)throw Error("Conta inválida.");
 const value=storage.getItem("rota-uneb-module-assessment-v1:"+encodeURIComponent(user));
 if(value===null)return {};
 const r=JSON.parse(value);
 if(!r||typeof r!=="object"||Array.isArray(r))throw Error("Registro inválido.");
 return r;
}
export function assessmentSignature(items){return JSON.stringify(items.map(q=>[q.id,q.revision??null]))}
export function mountAssessment(root,{storage,user,topicResources,active=()=>true,onChange=()=>{}}){
 const d=root.ownerDocument,key="rota-uneb-module-assessment-v1:"+encodeURIComponent(user),drafts=new Map();
 let module=null,pool=null;
 const make=(tag,text,cls)=>{const n=d.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
 const btn=(text,fn)=>{const b=make("button",text);b.type="button";b.addEventListener("click",fn);return b};
 const summary=make("div"),body=make("div"),note=make("p",undefined,"m");note.setAttribute("role","status");
 root.replaceChildren(make("h3","Avaliação de aprendizagem"),summary,body,note);
 const read=()=>readAssessmentRecords(storage,user);
 const signature=assessmentSignature;
 function show(m){
  module=m;pool=assessmentPool(m,topicResources);note.textContent="";
  summary.replaceChildren(make("p",m.axis),make("p",pool.items.length+" questões selecionadas de "+pool.available+" questões textuais vinculadas · "+pool.topics+" assunto(s) com questões.","m"),make("p","Atividade formativa, sem XP. Resultado independente do progresso em vídeo; questões com imagens não entram nesta versão.","m"));
  if(pool.items.length<5)summary.append(make("p","Treino curto: o número de questões é insuficiente para avaliar todo o módulo.","m"));
  let last=null;try{last=read()[m.id]}catch{note.textContent="Não foi possível ler o registro local. Os dados anteriores não serão sobrescritos."}
  if(last&&Number.isInteger(last.correct)&&Number.isInteger(last.total)&&last.total>0&&last.correct>=0&&last.correct<=last.total){
   summary.append(make("p","Último resultado: "+last.correct+"/"+last.total+" · "+Math.round(last.correct/last.total*100)+"%"+(last.signature===signature(pool.items)?"":" (seleção anterior de questões)"),"m"));
  }
  let draft=drafts.get(m.id);if(draft&&draft.signature!==signature(pool.items)){drafts.delete(m.id);draft=null}
  body.replaceChildren();
  if(!pool.items.length){body.append(make("p","Ainda não há questões elegíveis para esta atividade."));return}
  if(draft){render(draft);return}
  body.append(btn(pool.items.length<5?"Iniciar treino curto":"Iniciar avaliação",()=>{
   const draft={signature:signature(pool.items),items:[...pool.items],answers:Array(pool.items.length).fill(null),index:0,finished:false};
   drafts.set(module.id,draft);render(draft);
  }));
 }
 function render(draft){
  body.replaceChildren();
  if(draft.finished){
   const grade=gradeAssessment(draft.items,draft.answers);
   body.append(make("h4","Resultado: "+grade.correct+"/"+grade.total+" · "+grade.percent+"%"),make("p","Este resultado indica desempenho nesta seleção de questões, não domínio integral do módulo.","m"));
   const topics=make("ul");for(const t of grade.topics)topics.append(make("li",t.topic+": "+t.correct+"/"+t.total));body.append(topics);
   const review=make("details");review.append(make("summary","Ver correção e explicações"));
   for(const [i,q] of draft.items.entries()){
    const item=make("article",undefined,"module-assessment-review");
    item.append(make("h4","Questão "+(i+1)+" — "+(draft.answers[i]===q.a?"Correta":"Incorreta")),make("p",q.q),make("p","Sua resposta: "+q.o[draft.answers[i]]),make("p","Gabarito: "+q.o[q.a]),make("p",q.e),make("p","Fonte: "+(q.fonte||"Não informada"),"m"));review.append(item);
   }
   body.append(review,btn("Refazer atividade",()=>{drafts.delete(module.id);show(module)}));return;
  }
  const q=draft.items[draft.index],fieldset=make("fieldset"),legend=make("legend","Questão "+(draft.index+1)+" de "+draft.items.length);
  fieldset.append(legend,make("p",q.topic+" · "+(q.fonte||"Fonte não informada"),"m"));
  if(q.apoio)fieldset.append(make("p",q.apoio,"module-assessment-text"));
  fieldset.append(make("p",q.q,"module-assessment-text"));
  const nav=make("div",undefined,"row");
  const next=btn(draft.index===draft.items.length-1?"Entregar avaliação":"Próxima questão",()=>{
   if(!active()||draft.answers[draft.index]===null)return;
   if(draft.index<draft.items.length-1){draft.index++;render(draft);return}
   if(draft.answers.some(a=>a===null))return;
   const grade=gradeAssessment(draft.items,draft.answers);draft.finished=true;
   let saved=false;
   try{const all=read();all[module.id]={correct:grade.correct,total:grade.total,signature:draft.signature,completedAt:new Date().toISOString(),topics:grade.topics,answers:draft.items.map((q,i)=>({id:q.id,revision:q.revision??null,selected:draft.answers[i]}))};storage.setItem(key,JSON.stringify(all));saved=true;note.textContent="Resultado salvo neste dispositivo."}catch{note.textContent="Resultado calculado, mas não foi possível salvá-lo. O registro anterior foi preservado."}
   if(saved)onChange();
   render(draft);
  });
  next.disabled=draft.answers[draft.index]===null;
  for(const [i,option] of q.o.entries()){
   const label=make("label",undefined,"module-assessment-option"),input=make("input");input.type="radio";input.name="module-answer";input.value=String(i);input.checked=draft.answers[draft.index]===i;
   input.addEventListener("change",()=>{draft.answers[draft.index]=i;next.disabled=false});
   label.append(input,make("span",String.fromCharCode(65+i)+") "+option));fieldset.append(label);
  }
  const prev=btn("Anterior",()=>{if(draft.index>0){draft.index--;render(draft)}});prev.disabled=draft.index===0;nav.append(prev,next);body.append(fieldset,nav);
 }
 return {show};
}
