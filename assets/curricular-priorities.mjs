// Prioridades históricas: dados públicos, sem alteração de progresso.
const bands={ "recorrente-na-amostra":"3 ou mais edições","presente-em-multiplas-edicoes":"2 edições","presente-em-uma-edicao":"1 edição","sem-vinculo-nesta-triagem":"Sem associação identificada" };
const reviewLabels={"partial-resource-linked":"Aprofundamento parcial","awaiting-targeted-review":"Aguardando revisão específica","not-reviewed":"Sem revisão registrada"};
const key=e=>[e.year,e.day,e.bookletVersion,e.questionNumber].join(":");
const safeSource=url=>{try{const u=new URL(url);return u.protocol==="https:"&&/^vestibular[0-9]{4}\.uneb\.br$/.test(u.hostname)&&!u.username&&!u.password}catch{return false}};
export function preparePriorities(raw,audit,catalog){
 if(raw?.schemaVersion!==1||audit?.schemaVersion!==1||!Array.isArray(raw.entries)||!Array.isArray(audit.entries)||!Array.isArray(raw.sample?.years)||!Array.isArray(raw.sample?.sourcePapers))throw Error("Dados de prioridades inválidos.");
 const years=raw.sample.years;
 if(!years.length||new Set(years).size!==years.length||years.some(y=>!Number.isInteger(y)))throw Error("Edições inválidas.");
 const modules=new Map(catalog.modules.map(m=>[m.id,m])),gaps=new Map(audit.entries.map(e=>[e.id,e])),seen=new Set();
 if(gaps.size!==audit.entries.length||raw.entries.length!==gaps.size)throw Error("Auditoria inconsistente.");
 const sources=new Map(raw.sample.sourcePapers.map(s=>[[s.year,s.day,s.bookletVersion].join(":"),s.sourceUrl]));
 const entries=raw.entries.map(e=>{
  const gap=gaps.get(e.gapId),m=modules.get(gap?.moduleId);
  if(!gap||!m||seen.has(e.gapId)||e.discipline!==gap.discipline||m.discipline!==e.discipline||e.topic!==gap.topic||!Array.isArray(e.evidence))throw Error("Lacuna inválida.");
  seen.add(e.gapId);
  const refs=new Set();
  for(const q of e.evidence){
   if(!years.includes(q.year)||![1,2].includes(q.day)||!Number.isInteger(q.questionNumber)||q.questionNumber<1||q.questionNumber>(q.day===1?45:40)||refs.has(key(q))||typeof q.subtopic!=="string"||!safeSource(q.sourceUrl)||sources.get([q.year,q.day,q.bookletVersion].join(":"))!==q.sourceUrl)throw Error("Referência histórica inválida.");
   refs.add(key(q));
  }
  const editions=[...new Set(e.evidence.map(q=>q.year))].sort((a,b)=>a-b);
  const band=editions.length>=3?"recorrente-na-amostra":editions.length===2?"presente-em-multiplas-edicoes":editions.length===1?"presente-em-uma-edicao":"sem-vinculo-nesta-triagem";
  if(e.editionCount!==editions.length||e.evidenceCount!==refs.size||e.priorityBand!==band||JSON.stringify(e.editions)!==JSON.stringify(editions))throw Error("Contagem histórica inválida.");
  const review=gap.resourceReview;
  const allowedVideos=new Map(m.topics.flatMap(t=>t.videos.map(v=>[v.youtubeId,v])));
  const linkedVideos=Array.isArray(review?.youtubeIds)?[...new Set(review.youtubeIds)].filter(id=>allowedVideos.has(id)).map(id=>allowedVideos.get(id)):[];
  const resourceStatus=review?.status==="partial-resource-linked"&&linkedVideos.length?"partial-resource-linked":review?.status==="awaiting-targeted-review"?"awaiting-targeted-review":"not-reviewed";
  return {...e,moduleId:m.id,axis:m.axis,assessment:gap.assessment,resourceStatus,linkedVideos};
 });
 entries.sort((a,b)=>b.editionCount-a.editionCount||b.evidenceCount-a.evidenceCount||a.gapId.localeCompare(b.gapId));
 return {entries,years,partialCount:entries.filter(e=>e.resourceStatus==="partial-resource-linked").length,awaitingCount:entries.filter(e=>e.resourceStatus==="awaiting-targeted-review").length,uniqueQuestions:new Set(entries.flatMap(e=>e.evidence.map(key))).size};
}
export function filterPriorities(data,{discipline="",band="",query="",resourceStatus=""}={}){
 const norm=s=>String(s??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
 const term=norm(query);
 return data.entries.filter(e=>(!discipline||e.discipline===discipline)&&(!band||e.priorityBand===band)&&(!resourceStatus||e.resourceStatus===resourceStatus)&&norm(e.topic+" "+e.axis+" "+e.discipline).includes(term));
}
export function mountPriorities(root,catalog,{active=()=>true,onModule}={}){
 if(!root)return;
 const d=root.ownerDocument;
 const make=(tag,text)=>{const node=d.createElement(tag);if(text!==undefined)node.textContent=text;return node};
 const status=make("p","Abra esta seção para carregar as prioridades.");status.className="m";status.setAttribute("role","status");
 const body=make("div");root.append(status,body);
 let loading=false,loaded=false;
 async function load(){
  if(loading||loaded||!root.open||!active())return;
  loading=true;status.textContent="Carregando análise histórica…";body.replaceChildren();
  try{
   const read=async path=>{const r=await fetch(path,{cache:"no-store"});if(!r.ok)throw Error("Dados indisponíveis");return r.json()};
   const [raw,audit]=await Promise.all([read("/prioridades_lacunas_curriculares.json"),read("/auditoria_lacunas_curriculares.json")]);
   if(!active()||!root.isConnected)return;
   const data=preparePriorities(raw,audit,catalog);
   const controls=make("div");controls.className="video-filters";
   const select=(label,items)=>{const wrap=make("label",label);const node=make("select");for(const [value,title] of items){const opt=make("option",title);opt.value=value;node.append(opt)}wrap.append(node);controls.append(wrap);return node};
   const discipline=select("Disciplina",[["","Todas"],...[...new Set(data.entries.map(e=>e.discipline))].sort((a,b)=>a.localeCompare(b,"pt-BR")).map(s=>[s,s])]);
   const band=select("Recorrência",[["","Todas"],...Object.entries(bands)]);
   const resource=select("Aprofundamento",[["","Todos"],...Object.entries(reviewLabels)]);
   const searchLabel=make("label","Busca");const search=make("input");search.type="search";search.placeholder="Conteúdo ou módulo";searchLabel.append(search);controls.append(searchLabel);
   const count=make("p");count.className="m";count.setAttribute("role","status");const results=make("div");results.className="video-topic-list";
   const more=make("button","Mostrar mais");more.type="button";
   let limit=12;
   const redraw=()=>{const rows=filterPriorities(data,{discipline:discipline.value,band:band.value,query:search.value,resourceStatus:resource.value});count.textContent=rows.length+" grupo(s) encontrado(s) · "+Math.min(limit,rows.length)+" exibido(s)";results.replaceChildren();
    for(const e of rows.slice(0,limit)){
     const card=make("article");card.className="video-topic";card.append(make("h4",e.topic));
     const meta=make("p",e.discipline+" · "+e.editionCount+"/"+data.years.length+" edições · "+e.evidenceCount+" vínculo(s)");meta.className="m";card.append(meta);
     const note=make("p","Diagnóstico inicial: "+e.assessment);note.className="m";card.append(note);
     const review=make("p",reviewLabels[e.resourceStatus]);review.className="m";card.append(review);
     if(e.linkedVideos.length){
      const resources=make("details");resources.append(make("summary",e.linkedVideos.length+" aula(s) complementar(es) vinculada(s)"));const ul=make("ul");
      for(const v of e.linkedVideos){const li=make("li");const a=make("a",v.title+" — "+v.channel);a.href="https://www.youtube.com/watch?v="+v.youtubeId;a.target="_blank";a.rel="noopener noreferrer";li.append(a);ul.append(li)}
      resources.append(ul,make("p","Vínculo por metadados; cobertura integral e reprodução não confirmadas."));card.append(resources);
     }
     const jump=make("button","Abrir módulo relacionado");jump.type="button";jump.addEventListener("click",()=>{if(active())onModule?.(e.moduleId)});card.append(jump);
     if(e.evidence.length){const details=make("details");details.append(make("summary","Ver referências das questões"));const list=make("ul");
      for(const q of e.evidence){const li=make("li");const a=make("a","UNEB "+(q.year===2022?"2022.2":q.year)+" · dia "+q.day+" · questão "+q.questionNumber+" · caderno "+q.bookletVersion);a.href=q.sourceUrl;a.target="_blank";a.rel="noopener noreferrer";li.append(a,make("p",q.subtopic));list.append(li)}details.append(list);card.append(details)}
     else card.append(make("p","Nenhum vínculo identificado nesta triagem. O conteúdo continua no planejamento."));
     results.append(card)
    }
    if(!rows.length)results.append(make("p","Nenhum conteúdo encontrado. Altere os filtros."));
    more.hidden=rows.length<=limit;
   };
   for(const field of [discipline,band,resource,search])field.addEventListener(field===search?"input":"change",()=>{limit=12;redraw()});
   more.addEventListener("click",()=>{limit+=12;redraw()});
   status.textContent=data.entries.length+" grupos de aprofundamento · "+data.partialCount+" com recursos parciais · "+data.awaitingCount+" aguardando revisão específica · "+data.uniqueQuestions+" questões distintas associadas · "+data.years.length+" edições. Associação preliminar a pelo menos um componente, não previsão de cobrança nem domínio. Uma questão pode aparecer em vários grupos.";
   body.append(controls,count,results,more);redraw();loaded=true;
  }catch{if(active()&&root.isConnected){status.textContent="Não foi possível carregar as prioridades. As videoaulas continuam disponíveis.";const retry=make("button","Tentar novamente");retry.type="button";retry.addEventListener("click",load);body.replaceChildren(retry)}}finally{loading=false}
 }
 root.addEventListener("toggle",load);if(root.open)load();
}
