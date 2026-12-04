// Uma resolução só é exibida se corresponder ao caderno exato e à chave oficial.
const youtubeId=/^[A-Za-z0-9_-]{11}$/;
const validAnswer=/^[A-E]$/;
export function resolutionIndex(raw,historical){
 const index=new Map();
 if(!Array.isArray(raw?.officialResolutionPapers)||!Array.isArray(raw?.officialQuestionResolutions))throw Error("Catálogo de resoluções inválido.");
 const papers=new Map(),sources=[...(historical?.editions??[]),...(historical?.pendingSources??[])];
 for(const p of raw.officialResolutionPapers){
  const official=sources.find(s=>s.sourceUrl===p.officialSourceUrl&&s.totalQuestions===p.totalQuestions&&Array.isArray(s.questions));
  if(!official||p.paperId!=="uneb-"+(official.year===2022?"2022-2":official.year)+":day"+official.day||p.bookletVersion!==(official.sourceVersion==null?"matriz":String(official.sourceVersion))||papers.has(p.paperId))throw Error("Identificação de caderno inválida.");
  papers.set(p.paperId,{...p,questions:new Map(official.questions.map(q=>[q.number,q]))});
 }
 for(const entry of raw.officialQuestionResolutions){
  if(entry?.status!=="verified")continue;
  const paper=papers.get(entry.paperId),q=paper?.questions.get(entry.questionNumber);
  if(!paper||!q||q.status==="anulada"||!Number.isInteger(entry.questionNumber)||entry.questionNumber<1||entry.questionNumber>paper.totalQuestions||!validAnswer.test(q.officialAnswer??"")||entry.officialAnswer!==q.officialAnswer||entry.bookletVersion!==paper.bookletVersion||entry.officialSourceUrl!==paper.officialSourceUrl||!youtubeId.test(entry.youtubeId??"")||entry.free!==true||entry.verificationLevel!=="exact-question"||typeof entry.title!=="string"||!entry.title.trim()||typeof entry.channel!=="string"||!entry.channel.trim()||typeof entry.matchEvidence!=="string"||!entry.matchEvidence.trim()||!/^\d{4}-\d{2}-\d{2}$/.test(entry.checkedAt??"")||(entry.startSeconds!==undefined&&(!Number.isSafeInteger(entry.startSeconds)||entry.startSeconds<0)))throw Error("Resolução oficial sem correspondência validada.");
  const key=entry.paperId+":"+entry.questionNumber;
  if(index.has(key))throw Error("Resolução oficial duplicada.");
  index.set(key,entry);
 }
 return index;
}
export function paperResolutions(index,paper){
 const id=paper.exam.id+":"+paper.day.id;
 const entries=[];
 for(let n=1;n<=paper.day.questions;n++){
  const v=index.get(id+":"+n),q=paper.questions.get(n);
  if(v&&v.officialSourceUrl===paper.day.pdf&&q?.status!=="anulada"&&validAnswer.test(q?.officialAnswer??"")&&v.officialAnswer===q.officialAnswer)entries.push(v);
 }
 return entries;
}
export function pendingResolutionCount(raw,paper){
 const paperId=paper.exam.id+":"+paper.day.id;
 const ids=new Set();
 for(const row of raw.officialQuestionResolutions??[]){
  const q=paper.questions.get(row.questionNumber);
  if(row.status==="pending"&&row.paperId===paperId&&row.officialSourceUrl===paper.day.pdf&&q&&q.status!=="anulada"&&validAnswer.test(q.officialAnswer??"")&&youtubeId.test(row.youtubeId??"")&&Number.isSafeInteger(row.questionNumber)&&row.questionNumber>=1&&row.questionNumber<=paper.day.questions)ids.add(row.questionNumber);
 }
 return ids.size;
}
export function resolutionUrl(entry){
 if(!youtubeId.test(entry?.youtubeId??"")||(entry.startSeconds!==undefined&&(!Number.isSafeInteger(entry.startSeconds)||entry.startSeconds<0)))throw Error("Identificador inválido.");
 return "https://www.youtube.com/watch?v="+entry.youtubeId+(entry.startSeconds===undefined?"":"&t="+entry.startSeconds+"s");
}
