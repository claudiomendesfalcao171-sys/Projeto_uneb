import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
const app=readFileSync(new URL("../index.html",import.meta.url),"utf8");
function setup(){
 const a=app.indexOf("function profileStorageKey("),b=app.indexOf("function renderAccount()",a),store=new Map();
 assert.ok(a>=0&&b>a);
 const ctx={S:{user:"alice"},localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},esc:String};
 runInNewContext(app.slice(a,b)+";globalThis.f={normalizeProfile,readProfile,writeProfile,profileStorageKey};",ctx);
 return {ctx,f:ctx.f,store};
}
test("perfil é isolado por conta e dados opcionais são limitados",()=>{
 const {ctx,f}=setup();
 f.writeProfile({name:"A".repeat(90),goal:"Medicina",photo:""});
 assert.equal(f.readProfile().name.length,60);
 ctx.S.user="bob";assert.equal(f.readProfile().name,"");
 ctx.S.user="alice";assert.equal(f.readProfile().goal,"Medicina");
});
test("foto permite apenas JPEG local e rejeita conteúdo externo ou executável",()=>{
 const {f}=setup();
 assert.equal(f.normalizeProfile({photo:"https://example.com/x.png"}).photo,"");
 assert.equal(f.normalizeProfile({photo:"data:image/svg+xml;base64,AAAA"}).photo,"");
 assert.equal(f.normalizeProfile({photo:"data:image/jpeg;base64,AAAA"}).photo,"data:image/jpeg;base64,AAAA");
});
test("seção de conta está integrada à navegação e tem controles de privacidade",()=>{
 assert.ok(app.includes('["account","Minha conta"]'));
 assert.ok(app.includes('if(v==="account")renderAccount()'));
 assert.ok(app.includes('onclick="removeProfilePhoto()"'));
 assert.ok(app.includes('onclick="clearProfile()"'));
});
