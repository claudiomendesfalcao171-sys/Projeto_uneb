// Treino dos erros, separado da avaliação original e do XP.
export function createErrorPractice(questions){
 if(!Array.isArray(questions)||!questions.length)throw Error("Nenhuma questão para revisar.");
 const ids=new Set();
 for(const q of questions){
  if(!q||typeof q.id!=="string"||ids.has(q.id)||!Array.isArray(q.o)||!Number.isInteger(q.a)||q.a<0||q.a>=q.o.length)throw Error("Questão inválida.");
  ids.add(q.id);
 }
 return {questions:[...questions],index:0,answers:[],finished:false};
}
export function answerErrorPractice(state,selected){
 const q=state.questions[state.index];
 if(state.finished||!q||state.answers.length!==state.index||!Number.isInteger(selected)||selected<0||selected>=q.o.length)return false;
 state.answers.push(selected);return true;
}
export function advanceErrorPractice(state){
 if(state.finished||state.answers.length!==state.index+1)return false;
 if(state.index+1===state.questions.length)state.finished=true;else state.index++;
 return true;
}
export function errorPracticeResult(state){
 return {correct:state.answers.filter((a,i)=>a===state.questions[i].a).length,total:state.questions.length,answered:state.answers.length};
}
export function renderErrorPractice(root,questions,state,{active=()=>true,onReset=()=>{}}={}){
 const d=root.ownerDocument;
 const make=(tag,text,cls)=>{const n=d.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
 const button=(text,fn)=>{const b=make("button",text);b.type="button";b.addEventListener("click",()=>{if(active())fn()});return b};
 const draw=()=>{
  root.replaceChildren();
  if(state.finished){
   const r=errorPracticeResult(state);
   const status=make("p","Resultado da revisão: "+r.correct+"/"+r.total+" acertos.");status.setAttribute("role","status");
   root.append(status,make("p",r.correct===r.total?"Você acertou todas as questões deste treino. Refazer a avaliação completa atualiza seu diagnóstico.":"Revise as explicações e tente novamente quando desejar.","m"),button("Repetir treino dos erros",onReset));return;
  }
  const q=state.questions[state.index],answered=state.answers.length>state.index;
  const form=make("fieldset"),legend=make("legend","Questão "+(state.index+1)+" de "+state.questions.length);
  form.append(legend,make("p",q.fonte||"Fonte não informada","m"));
  if(q.apoio)form.append(make("p",q.apoio,"module-assessment-text"));
  form.append(make("p",q.q,"module-assessment-text"));
  const status=make("p",undefined,"m");status.setAttribute("role","status");
  const feedback=make("div"),nav=make("div",undefined,"row");
  let selected=answered?state.answers[state.index]:null;
  const check=button("Conferir resposta",()=>{
   if(answerErrorPractice(state,selected))draw();
  });check.disabled=selected===null;
  for(const [i,text] of q.o.entries()){
   const label=make("label",undefined,"module-assessment-option"),input=make("input");input.type="radio";input.name="review-"+q.id;input.checked=selected===i;input.disabled=answered;
   input.addEventListener("change",()=>{selected=i;check.disabled=false});
   label.append(input,make("span",String.fromCharCode(65+i)+") "+text));form.append(label);
  }
  if(answered){
   status.textContent=selected===q.a?"Resposta correta.":"Resposta incorreta.";
   feedback.append(make("p","Gabarito: "+q.o[q.a]),make("p",q.e||"Explicação indisponível.","module-assessment-text"));
   nav.append(button(state.index+1===state.questions.length?"Concluir revisão":"Próxima questão",()=>{if(advanceErrorPractice(state))draw()}));
  }else nav.append(check);
  root.append(form,status,feedback,nav);
 };
 draw();
}
