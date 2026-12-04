// Recomendações transparentes com base no histórico sincronizado do banco.
import {topicResources} from "./video-trails.mjs";
export function recommendVideos(catalog,{matrix,questions,stats,completed={},limit=4}){
 const recommendations=[],gaps=[];
 for(const topic of catalog.topics.values()){
  const related=topicResources(topic,matrix,questions,[]).questions;
  const seen=new Set();let n=0,c=0;
  for(const q of related){
   if(seen.has(q.id))continue;
   const r=stats?.[q.id];
   if(!r||!Number.isSafeInteger(r.n)||r.n<1||!Number.isSafeInteger(r.c)||r.c<0||r.c>r.n)continue;
   seen.add(q.id);n+=r.n;c+=r.c;
  }
  const accuracy=n?c/n:null;
  // Repetir uma única questão não constitui uma amostra de questões distintas.
  const reason=accuracy===null?"exploration":accuracy<0.7?(seen.size>=3?"weak":"early"):null;
  if(!reason)continue;
  const primary=topic.videos.find(v=>v.role==="principal");
  const evidence={topicId:topic.id,discipline:topic.discipline,topic:topic.topic,n,c,distinct:seen.size,accuracy,reason};
  if(!primary){if(reason==="weak")gaps.push(evidence);continue}
  if(completed[primary.youtubeId]===true)continue;
  recommendations.push({...evidence,video:primary});
 }
 const rank={weak:0,early:1,exploration:2};
 const compare=(a,b)=>rank[a.reason]-rank[b.reason]||(a.accuracy??1)-(b.accuracy??1)||b.distinct-a.distinct||a.topic.localeCompare(b.topic,"pt-BR");
 recommendations.sort(compare);gaps.sort(compare);
 const used=new Set(),items=[];
 for(const row of recommendations){
  if(used.has(row.video.youtubeId))continue;
  used.add(row.video.youtubeId);items.push(row);
  if(items.length>=limit)break;
 }
 return {items,gaps};
}
