import test from "node:test";
import assert from "node:assert/strict";
import {readVideoProgress,setVideoCompleted,videoCompletion,embedUrl,videoProgressKey} from "../assets/video-progress.mjs";
const first="abcdefghijk",second="12345678901",allowed=new Set([first,second]);
function storage(){
 const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
}
test("conclusão manual é reversível e isolada por conta",()=>{
 const s=storage();
 setVideoCompleted(s,"alice",first,true,allowed);
 setVideoCompleted(s,"alice",second,true,allowed);
 assert.equal(readVideoProgress(s,"alice")[first],true);
 assert.equal(readVideoProgress(s,"bob")[first],undefined);
 setVideoCompleted(s,"alice",first,false,allowed);
 assert.equal(readVideoProgress(s,"alice")[first],undefined);
 assert.equal(readVideoProgress(s,"alice")[second],true);
});
test("registro corrompido não é sobrescrito e vídeo não catalogado é rejeitado",()=>{
 const s=storage(),key=videoProgressKey("alice");s.setItem(key,"{corrompido");
 assert.throws(()=>setVideoCompleted(s,"alice",first,true,allowed));
 assert.equal(s.getItem(key),"{corrompido");
 assert.throws(()=>setVideoCompleted(storage(),"alice","zzzzzzzzzzz",true,allowed));
});
test("falha de escrita não confirma conclusão",()=>{
 const s=storage();s.setItem=()=>{throw Error("quota")};
 assert.throws(()=>setVideoCompleted(s,"alice",first,true,allowed),/quota/);
});
test("contagem deduplica vídeos e ignora retirados do catálogo",()=>{
 const catalog={topics:new Map([["a",{videos:[{youtubeId:first}]}],["b",{videos:[{youtubeId:first},{youtubeId:second}]}]])};
 const n=videoCompletion(catalog,{[first]:true,zzzzzzzzzzz:true});
 assert.equal(n.available,2);assert.equal(n.completed,1);
});
test("player usa apenas ID válido, domínio fixo e nenhuma opção de autoplay",()=>{
 assert.equal(embedUrl(first),"https://www.youtube-nocookie.com/embed/"+first);
 assert.throws(()=>embedUrl("https://example.org"));
});

test("progresso reúne vídeos curriculares e literários sem contar duplicatas",()=>{
 const catalog={topics:new Map([["a",{videos:[{youtubeId:first}]}]]),reading:[{videos:[{youtubeId:first},{youtubeId:second}]}]};
 const n=videoCompletion(catalog,{[second]:true});assert.equal(n.available,2);assert.equal(n.completed,1);
});
