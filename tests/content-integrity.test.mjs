import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const questions = JSON.parse(readFileSync(new URL("../questoes.json", import.meta.url), "utf8"));
const lessons = JSON.parse(readFileSync(new URL("../conteudos.json", import.meta.url), "utf8"));

const areas = new Set(["Matemática", "Linguagens", "Natureza", "Humanas"]);
const difficulties = new Set(["Fácil", "Intermediária", "Difícil"]);

test("banco de questões é um array não vazio com IDs únicos", () => {
  assert.ok(Array.isArray(questions) && questions.length > 0);
  const ids = questions.map(q => q.id);
  assert.ok(ids.every(id => typeof id === "string" && id.length > 0));
  assert.equal(new Set(ids).size, ids.length, "IDs de questões duplicados");
});

test("questões têm campos essenciais, alternativas e gabarito válidos", () => {
  for (const [index, q] of questions.entries()) {
    assert.ok(q && areas.has(q.area), `área inválida na questão ${index}`);
    assert.ok(typeof q.disciplina === "string" && q.disciplina.trim(), `disciplina ausente em ${q.id}`);
    assert.ok(typeof q.topic === "string" && q.topic.trim(), `tópico ausente em ${q.id}`);
    assert.ok(typeof q.q === "string" && q.q.trim(), `enunciado ausente em ${q.id}`);
    assert.ok(Array.isArray(q.o) && (q.o.length === 4 || (q.estiloBanca && q.estiloBanca.startsWith("uneb-") && q.o.length === 5)), `alternativas inválidas em ${q.id}`);
    assert.ok(q.o.every(option => typeof option === "string" && option.trim()), `alternativa vazia em ${q.id}`);
    assert.ok(Number.isInteger(q.a) && q.a >= 0 && q.a < q.o.length, `gabarito inválido em ${q.id}`);
    assert.ok(typeof q.e === "string" && q.e.trim(), `explicação ausente em ${q.id}`);
    assert.ok(difficulties.has(q.dificuldade), `dificuldade inválida em ${q.id}`);
    assert.ok(typeof q.fonte === "string" && q.fonte.trim(), `fonte ausente em ${q.id}`);
    if (q.ano != null) assert.ok(Number.isInteger(q.ano) && q.ano > 1900 && q.ano < 2200, `ano inválido em ${q.id}`);
    if (q.imagemUrl != null && q.imagemUrl !== "") assert.match(q.imagemUrl, /^https:\/\//i, `imagem não HTTPS em ${q.id}`);
  }
});

test("aulas têm IDs únicos e todos os campos exigidos pela interface", () => {
  assert.ok(Array.isArray(lessons) && lessons.length > 0);
  const ids = lessons.map(lesson => lesson.id);
  assert.ok(ids.every(id => typeof id === "string" && id.length > 0));
  assert.equal(new Set(ids).size, ids.length, "IDs de aulas duplicados");

  for (const [index, lesson] of lessons.entries()) {
    assert.ok(lesson && areas.has(lesson.area), `área inválida na aula ${index}`);
    for (const field of ["disciplina", "topic", "title", "summary", "example", "tip"]) {
      assert.ok(typeof lesson[field] === "string" && lesson[field].trim(), `${field} ausente em ${lesson.id}`);
    }
    assert.ok(Array.isArray(lesson.concepts) && lesson.concepts.length > 0, `conceitos ausentes em ${lesson.id}`);
    assert.ok(lesson.concepts.every(item => typeof item === "string" && item.trim()), `conceito inválido em ${lesson.id}`);
    assert.ok(Array.isArray(lesson.solution) && lesson.solution.length > 0, `solução ausente em ${lesson.id}`);
    assert.ok(lesson.solution.every(item => typeof item === "string" && item.trim()), `passo inválido em ${lesson.id}`);
  }
});

test("questões e aulas usam apenas áreas reconhecidas pelo aplicativo", () => {
  assert.ok(questions.every(q => areas.has(q.area)));
  assert.ok(lessons.every(lesson => areas.has(lesson.area)));
});

test("auditoria, banco e matriz curricular mantêm totais e classificações sincronizados",()=>{const audit=JSON.parse(readFileSync(new URL("../analise_uneb_historico.json",import.meta.url),"utf8"));const matrix=JSON.parse(readFileSync(new URL("../matriz_edital.json",import.meta.url),"utf8"));const core=questions.filter(q=>q.prioridadeTreino==="nucleo");const complementary=questions.filter(q=>q.prioridadeTreino==="complementar");const difficulty={facil:questions.filter(q=>q.dificuldade==="Fácil").length,intermediaria:questions.filter(q=>q.dificuldade==="Intermediária").length,dificil:questions.filter(q=>q.dificuldade==="Difícil").length};const officialUNEB=questions.filter(q=>q.origemTipo==="oficial-uneb").length;const officialOther=questions.filter(q=>q.origemTipo==="oficial-outro-vestibular").length;const authorial=questions.filter(q=>q.origemTipo==="autoral").length;const authorialStyle=questions.filter(q=>q.origemTipo==="autoral"&&String(q.estiloBanca||"").startsWith("uneb-")).length;const coreMatches=core.filter(q=>matrix.disciplines.some(d=>d.items.some(item=>(item.topics||[]).includes(q.topic)))).length;assert.equal(core.length+complementary.length,questions.length);assert.equal(audit.statusBancoAtual.totalQuestoes,questions.length);assert.equal(audit.statusBancoAtual.questoesOficiaisUNEB,officialUNEB);assert.equal(audit.statusBancoAtual.questoesOficiaisOutrosVestibulares,officialOther);assert.equal(audit.statusBancoAtual.questoesAutorais,authorial);assert.equal(audit.statusBancoAtual.questoesAutoraisComEstiloUNEB,authorialStyle);assert.equal(audit.statusBancoAtual.auditoriaCoberturaMatriz.totalQuestoes,questions.length);assert.equal(audit.statusBancoAtual.auditoriaCoberturaMatriz.nucleo,core.length);assert.equal(audit.statusBancoAtual.auditoriaCoberturaMatriz.complementares,complementary.length);assert.equal(audit.statusBancoAtual.auditoriaCoberturaMatriz.nucleoComCorrespondenciaTematica,coreMatches);assert.deepEqual(audit.statusBancoAtual.auditoriaCoberturaMatriz.dificuldade,difficulty);assert.deepEqual(audit.statusBancoAtual.auditoriaQualidadePedagogica.calibracaoDificuldade.distribuicao,difficulty);assert.equal(audit.statusBancoAtual.ultimaRevisaoBanco.quantidadeTotal,questions.length);assert.equal(audit.statusBancoAtual.ultimaRevisaoBanco.questoesNucleo,core.length);assert.equal(audit.statusBancoAtual.ultimaRevisaoBanco.questoesComplementares,complementary.length);assert.equal(audit.statusBancoAtual.ultimaRevisaoBanco.questoesDificeis,difficulty.dificil);assert.equal(audit.statusBancoAtual.ultimaRevisaoBanco.alternativasDeCincoOpcoes,questions.filter(q=>q.o.length===5).length);});

test("os cinco eixos de Inglês da matriz possuem aulas específicas em inglês",()=>{const matrix=JSON.parse(readFileSync(new URL("../matriz_edital.json",import.meta.url),"utf8"));const english=matrix.disciplines.find(d=>d.name==="Inglês");const englishLessons=lessons.filter(l=>l.disciplina==="Inglês");assert.equal(englishLessons.length,5);for(const item of english.items){assert.ok(englishLessons.some(l=>(l.matrixTopics||[l.topic]).some(topic=>(item.topics||[]).includes(topic))),"sem aula para "+item.label);}for(const lesson of englishLessons){assert.equal(lesson.area,"Linguagens");assert.ok(lesson.summary.length>=100);assert.ok(lesson.concepts.length>=5);assert.ok(lesson.solution.length>=3);assert.ok(Array.isArray(lesson.matrixTopics)&&lesson.matrixTopics.length>0);assert.ok(questions.some(q=>q.disciplina==="Inglês"&&q.topic===lesson.topic),"sem questões associadas a "+lesson.topic);}});


test("os três eixos de Literatura da matriz possuem aulas específicas e questões associadas",()=>{const matrix=JSON.parse(readFileSync(new URL("../matriz_edital.json",import.meta.url),"utf8"));const literature=matrix.disciplines.find(d=>d.name==="Literatura Brasileira");assert.ok(literature);const literatureLessons=lessons.filter(l=>l.disciplina==="Literatura");for(const item of literature.items){assert.ok(literatureLessons.some(l=>(l.matrixTopics||[l.topic]).some(topic=>(item.topics||[]).includes(topic))),"sem aula para "+item.label);}for(const lesson of literatureLessons){assert.ok(lesson.summary.length>=100,"resumo curto em "+lesson.id);assert.ok(lesson.concepts.length>=5,"conceitos insuficientes em "+lesson.id);assert.ok(lesson.solution.length>=3,"resolução insuficiente em "+lesson.id);assert.ok(Array.isArray(lesson.matrixTopics)&&lesson.matrixTopics.length>0,"mapeamento ausente em "+lesson.id);assert.ok(questions.some(q=>q.disciplina==="Literatura"&&q.topic===lesson.topic),"sem questões associadas a "+lesson.topic);}});


test("os cinco eixos de Língua Portuguesa da matriz possuem aulas específicas e questões associadas",()=>{const matrix=JSON.parse(readFileSync(new URL("../matriz_edital.json",import.meta.url),"utf8"));const portuguese=matrix.disciplines.find(d=>d.name==="Língua Portuguesa");assert.ok(portuguese);const portugueseLessons=lessons.filter(l=>l.disciplina==="Língua Portuguesa");for(const item of portuguese.items){assert.ok(portugueseLessons.some(l=>(l.matrixTopics||[l.topic]).some(topic=>(item.topics||[]).includes(topic))),"sem aula para "+item.label);}for(const lesson of portugueseLessons){assert.equal(lesson.area,"Linguagens");assert.ok(lesson.summary.length>=100,"resumo curto em "+lesson.id);assert.ok(lesson.concepts.length>=5,"conceitos insuficientes em "+lesson.id);assert.ok(lesson.solution.length>=3,"resolução insuficiente em "+lesson.id);assert.ok(Array.isArray(lesson.matrixTopics)&&lesson.matrixTopics.length>0,"mapeamento ausente em "+lesson.id);assert.ok(questions.some(q=>q.disciplina==="Língua Portuguesa"&&q.topic===lesson.topic),"sem questões associadas a "+lesson.topic);}});


test("Verbos e Semântica possuem aulas específicas e questões associadas",()=>{for(const topic of ["Verbos","Semântica"]){const lesson=lessons.find(l=>l.disciplina==="Língua Portuguesa"&&l.topic===topic);assert.ok(lesson,"aula ausente: "+topic);assert.ok(lesson.summary.length>=100);assert.ok(lesson.concepts.length>=5);assert.ok(lesson.solution.length>=3);assert.ok(questions.some(q=>q.disciplina==="Língua Portuguesa"&&q.topic===topic),"questões ausentes: "+topic);}});


test("aulas de História e Atualidades cobrem os eixos da matriz e possuem questões associadas",()=>{const matrix=JSON.parse(readFileSync(new URL("../matriz_edital.json",import.meta.url),"utf8"));const historyMatrix=matrix.disciplines.find(d=>d.name==="História / Atualidades");assert.ok(historyMatrix);const areaLessons=lessons.filter(l=>["História","Atualidades"].includes(l.disciplina));for(const item of historyMatrix.items){assert.ok(areaLessons.some(l=>(l.matrixTopics||[l.topic]).some(topic=>(item.topics||[]).includes(topic))),"sem aula para "+item.label);}for(const lesson of areaLessons){assert.ok(lesson.summary.length>=100);assert.ok(lesson.concepts.length>=5);assert.ok(lesson.solution.length>=3);assert.ok(Array.isArray(lesson.matrixTopics)&&lesson.matrixTopics.length>0);assert.ok(questions.some(q=>q.disciplina===lesson.disciplina&&q.topic===lesson.topic),"sem questões associadas a "+lesson.topic);}});


test("Geografia possui aulas alinhadas aos eixos da matriz e questões correspondentes",()=>{const matrix=JSON.parse(readFileSync(new URL("../matriz_edital.json",import.meta.url),"utf8"));const geography=matrix.disciplines.find(d=>d.name==="Geografia");assert.ok(geography);const geographyLessons=lessons.filter(l=>l.disciplina==="Geografia");for(const item of geography.items){assert.ok(geographyLessons.some(l=>(l.matrixTopics||[l.topic]).some(topic=>(item.topics||[]).includes(topic))),"sem aula para "+item.label);}for(const lesson of geographyLessons){assert.equal(lesson.area,"Humanas");assert.ok(lesson.summary.length>=100,"resumo curto em "+lesson.id);assert.ok(lesson.concepts.length>=5,"conceitos insuficientes em "+lesson.id);assert.ok(lesson.solution.length>=3,"resolução insuficiente em "+lesson.id);assert.ok(Array.isArray(lesson.matrixTopics)&&lesson.matrixTopics.length>0,"mapeamento ausente em "+lesson.id);assert.ok(questions.some(q=>q.disciplina==="Geografia"&&q.topic===lesson.topic),"sem questões associadas a "+lesson.topic);}});


test("cada aula de Geografia possui questões associadas e os eixos da matriz estão cobertos",()=>{const matrix=JSON.parse(readFileSync(new URL("../matriz_edital.json",import.meta.url),"utf8"));const geography=matrix.disciplines.find(d=>d.name==="Geografia");assert.ok(geography);const geographyLessons=lessons.filter(l=>l.disciplina==="Geografia");for(const item of geography.items){assert.ok(geographyLessons.some(l=>(l.matrixTopics||[l.topic]).some(topic=>(item.topics||[]).includes(topic))),"sem aula para "+item.label);}for(const lesson of geographyLessons){assert.equal(lesson.area,"Humanas");assert.ok(lesson.summary.length>=100,"resumo curto em "+lesson.id);assert.ok(lesson.concepts.length>=5,"conceitos insuficientes em "+lesson.id);assert.ok(lesson.solution.length>=3,"resolução insuficiente em "+lesson.id);assert.ok(Array.isArray(lesson.matrixTopics)&&lesson.matrixTopics.length>0,"mapeamento ausente em "+lesson.id);assert.ok(questions.some(q=>q.disciplina==="Geografia"&&q.topic===lesson.topic),"sem questões associadas a "+lesson.topic);}});


test("Física possui aulas específicas para os eixos da matriz e questões associadas",()=>{const matrix=JSON.parse(readFileSync(new URL("../matriz_edital.json",import.meta.url),"utf8"));const physics=matrix.disciplines.find(d=>d.name==="Física");assert.ok(physics);const physicsLessons=lessons.filter(l=>l.disciplina==="Física");for(const item of physics.items){assert.ok(physicsLessons.some(l=>(l.matrixTopics||[l.topic]).some(topic=>(item.topics||[]).includes(topic))),"sem aula para "+item.label);}for(const lesson of physicsLessons){assert.equal(lesson.area,"Natureza");assert.ok(lesson.summary.length>=100,"resumo curto em "+lesson.id);assert.ok(lesson.concepts.length>=5,"conceitos insuficientes em "+lesson.id);assert.ok(lesson.solution.length>=3,"resolução insuficiente em "+lesson.id);assert.ok(Array.isArray(lesson.matrixTopics)&&lesson.matrixTopics.length>0,"mapeamento ausente em "+lesson.id);assert.ok(questions.some(q=>q.disciplina==="Física"&&q.topic===lesson.topic),"sem questões associadas a "+lesson.topic);}});


test("Química possui aulas específicas para os eixos da matriz e questões associadas",()=>{const matrix=JSON.parse(readFileSync(new URL("../matriz_edital.json",import.meta.url),"utf8"));const chemistry=matrix.disciplines.find(d=>d.name==="Química");assert.ok(chemistry);const chemistryLessons=lessons.filter(l=>l.disciplina==="Química");for(const item of chemistry.items){assert.ok(chemistryLessons.some(l=>(l.matrixTopics||[l.topic]).some(topic=>(item.topics||[]).includes(topic))),"sem aula para "+item.label);}for(const lesson of chemistryLessons){assert.equal(lesson.area,"Natureza");assert.ok(lesson.summary.length>=100,"resumo curto em "+lesson.id);assert.ok(lesson.concepts.length>=5,"conceitos insuficientes em "+lesson.id);assert.ok(lesson.solution.length>=3,"resolução insuficiente em "+lesson.id);assert.ok(Array.isArray(lesson.matrixTopics)&&lesson.matrixTopics.length>0,"mapeamento ausente em "+lesson.id);assert.ok(questions.some(q=>q.disciplina==="Química"&&q.topic===lesson.topic),"sem questões associadas a "+lesson.topic);}});


test("as aulas de Geografia cobrem os tópicos climáticos e geopolíticos com questões próprias",()=>{for(const topic of ["Mudanças climáticas e vulnerabilidade socioambiental","Globalização e geopolítica"]){const lesson=lessons.find(l=>l.disciplina==="Geografia"&&l.topic===topic);assert.ok(lesson,"aula ausente: "+topic);assert.ok(lesson.concepts.length>=5);assert.ok(lesson.solution.length>=3);assert.ok(questions.some(q=>q.disciplina==="Geografia"&&q.topic===topic),"questão ausente: "+topic);}});


test("Biologia possui aulas específicas para os eixos da matriz e questões associadas",()=>{const matrix=JSON.parse(readFileSync(new URL("../matriz_edital.json",import.meta.url),"utf8"));const biology=matrix.disciplines.find(d=>d.name==="Biologia");assert.ok(biology);const biologyLessons=lessons.filter(l=>l.disciplina==="Biologia");for(const item of biology.items){assert.ok(biologyLessons.some(l=>(l.matrixTopics||[l.topic]).some(topic=>(item.topics||[]).includes(topic))),"sem aula para "+item.label);}for(const lesson of biologyLessons){assert.equal(lesson.area,"Natureza");assert.ok(lesson.summary.length>=100,"resumo curto em "+lesson.id);assert.ok(lesson.concepts.length>=5,"conceitos insuficientes em "+lesson.id);assert.ok(lesson.solution.length>=3,"resolução insuficiente em "+lesson.id);assert.ok(Array.isArray(lesson.matrixTopics)&&lesson.matrixTopics.length>0,"mapeamento ausente em "+lesson.id);assert.ok(questions.some(q=>q.disciplina==="Biologia"&&q.topic===lesson.topic),"sem questões associadas a "+lesson.topic);}});


test("Matemática possui aulas específicas para os eixos da matriz e questões associadas",()=>{const matrix=JSON.parse(readFileSync(new URL("../matriz_edital.json",import.meta.url),"utf8"));const math=matrix.disciplines.find(d=>d.name==="Matemática");assert.ok(math);const mathLessons=lessons.filter(l=>l.disciplina==="Matemática");for(const item of math.items){assert.ok(mathLessons.some(l=>(l.matrixTopics||[l.topic]).some(topic=>(item.topics||[]).includes(topic))),"sem aula para "+item.label);}for(const lesson of mathLessons){assert.equal(lesson.area,"Matemática");assert.ok(lesson.summary.length>=100,"resumo curto em "+lesson.id);assert.ok(lesson.concepts.length>=5,"conceitos insuficientes em "+lesson.id);assert.ok(lesson.solution.length>=3,"resolução insuficiente em "+lesson.id);assert.ok(Array.isArray(lesson.matrixTopics)&&lesson.matrixTopics.length>0,"mapeamento ausente em "+lesson.id);assert.ok(questions.some(q=>q.disciplina==="Matemática"&&q.topic===lesson.topic),"sem questões associadas a "+lesson.topic);}});


test("Função quadrática, plano cartesiano e porcentagem sucessiva possuem aulas específicas",()=>{for(const topic of ["Função quadrática e valor máximo","Plano cartesiano e distância","Porcentagem sucessiva e crescimento"]){const lesson=lessons.find(l=>l.disciplina==="Matemática"&&l.topic===topic);assert.ok(lesson,"aula ausente: "+topic);assert.ok(lesson.summary.length>=100);assert.ok(lesson.concepts.length>=5);assert.ok(lesson.solution.length>=3);assert.ok(questions.some(q=>q.disciplina==="Matemática"&&q.topic===topic),"questão ausente: "+topic);}});


test("q218-q220 ampliam Física com resolução verificável e vínculo na matriz",()=>{const expected={q218:["Cinemática",2,/área sob o gráfico/],q219:["Dinâmica e leis de Newton",3,/segunda lei de Newton/],q220:["Óptica geométrica e lentes",4,/equação das lentes delgadas/]};const matrix=JSON.parse(readFileSync(new URL("../matriz_edital.json",import.meta.url),"utf8"));const physics=matrix.disciplines.find(d=>d.name==="Física");for(const [id,[topic,answer,explanation]] of Object.entries(expected)){const q=questions.find(x=>x.id===id);assert.ok(q,id+" ausente");assert.equal(q.disciplina,"Física");assert.equal(q.topic,topic);assert.equal(q.dificuldade,"Intermediária");assert.equal(q.origemTipo,"autoral");assert.equal(q.prioridadeTreino,"nucleo");assert.equal(q.o.length,5);assert.equal(q.a,answer);assert.ok(q.e.length>=100);assert.match(q.e,explanation);assert.ok(physics.items.some(item=>(item.topics||[]).includes(topic)));}});


test("conteúdos complementares de Sociologia e Filosofia possuem aulas aprofundadas e questões",()=>{for(const [discipline,topics] of [["Sociologia",["Sociologia","Cidadania","Desigualdade social","Trabalho, tecnologia e desigualdade"]],["Filosofia",["Filosofia","Ética","Cidadania","Rousseau e propriedade privada"]]]){for(const topic of topics){const lesson=lessons.find(l=>l.disciplina===discipline&&l.topic===topic);assert.ok(lesson,"aula complementar ausente: "+discipline+" / "+topic);assert.ok(lesson.summary.length>=100);assert.ok(lesson.concepts.length>=5);assert.ok(lesson.solution.length>=3);assert.ok(questions.some(q=>q.disciplina===discipline&&q.topic===topic),"questão associada ausente: "+discipline+" / "+topic);}}});


test("q221 e q222 ampliam Química com estrutura dos polímeros e esterificação",()=>{const expected={q221:["Polímeros e materiais",1,/termoplásticos|ligações cruzadas/],q222:["Funções orgânicas: ésteres e esterificação",3,/esterificação de Fischer|etanoato de etila/]};const matrix=JSON.parse(readFileSync(new URL("../matriz_edital.json",import.meta.url),"utf8"));const chemistry=matrix.disciplines.find(d=>d.name==="Química");for(const [id,[topic,answer,explanation]] of Object.entries(expected)){const q=questions.find(x=>x.id===id);assert.ok(q,id+" ausente");assert.equal(q.disciplina,"Química");assert.equal(q.topic,topic);assert.equal(q.dificuldade,"Intermediária");assert.equal(q.origemTipo,"autoral");assert.equal(q.prioridadeTreino,"nucleo");assert.equal(q.o.length,5);assert.equal(q.a,answer);assert.ok(q.e.length>=100);assert.match(q.e,explanation);assert.ok(chemistry.items.some(item=>(item.topics||[]).includes(topic)));}});


test("q221 e q222 ampliam a cobertura de Química com explicações verificáveis",()=>{const expected={q221:["Polímeros e materiais",1,/ligações cruzadas/],q222:["Funções orgânicas: ésteres e esterificação",3,/esterificação de Fischer/]};const matrix=JSON.parse(readFileSync(new URL("../matriz_edital.json",import.meta.url),"utf8"));const chemistry=matrix.disciplines.find(d=>d.name==="Química");for(const [id,[topic,answer,explanation]] of Object.entries(expected)){const q=questions.find(x=>x.id===id);assert.ok(q,id+" ausente");assert.equal(q.disciplina,"Química");assert.equal(q.topic,topic);assert.equal(q.dificuldade,"Intermediária");assert.equal(q.origemTipo,"autoral");assert.equal(q.prioridadeTreino,"nucleo");assert.equal(q.o.length,5);assert.equal(q.a,answer);assert.ok(q.e.length>=100);assert.match(q.e,explanation);assert.ok(chemistry.items.some(item=>(item.topics||[]).includes(topic)));}});
