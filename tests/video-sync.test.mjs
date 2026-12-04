import test from "node:test";
import assert from "node:assert/strict";
import {parseVideoFields,compareVideoProgress,sameVideoSnapshot} from "../assets/video-sync.mjs";
const id="abcdefghijk",other="12345678901",retired="zzzzzzzzzzz",allowed=new Set([id,other]);
const response=(fields,user="alice")=>({ok:true,user,fields});
test("compara diferenças sem apagar registros locais ou de vídeos retirados",()=>{
 const remote=parseVideoFields(response([{youtubeId:id,completed:false,version:3},{youtubeId:other,completed:true,version:2}]),"alice");
 const local={[id]:true,[retired]:true};
 assert.deepEqual(compareVideoProgress(local,remote,allowed),[{id,localDone:true,remoteDone:false,version:3},{id:other,localDone:false,remoteDone:true,version:2}]);
 assert.equal(local[retired],true);
});
test("ausência de registro remoto é distinta de desmarcação persistida",()=>{
 const rows=compareVideoProgress({[id]:true},new Map(),allowed);
 assert.equal(rows[0].version,0);
 assert.equal(compareVideoProgress({},new Map(),allowed).length,0);
});
test("rejeita conta divergente, versões inválidas e duplicatas",()=>{
 const row={youtubeId:id,completed:true,version:1};
 assert.throws(()=>parseVideoFields(response([row],"bob"),"alice"));
 for(const fields of [[row,row],[{...row,version:0}],[{...row,completed:1}],[{...row,youtubeId:"invalid"}]])assert.throws(()=>parseVideoFields(response(fields),"alice"));
});
test("detecta alterações locais e remotas antes de aplicar uma escolha",()=>{
 const remote=new Map([[id,{completed:false,version:3}]]);
 const row=compareVideoProgress({[id]:true},remote,allowed)[0];
 assert.equal(sameVideoSnapshot(row,{[id]:true},remote),true);
 assert.equal(sameVideoSnapshot(row,{},remote),false);
 assert.equal(sameVideoSnapshot(row,{[id]:true},new Map([[id,{completed:false,version:5}]])),false);
});
