const fields = ["answer", "key"];
const values = ["", "A", "B", "C", "D", "E"];
const MAX_BYTES = 10 * 1024 * 1024;
const record = value => value !== null && typeof value === "object" && !Array.isArray(value);
const own = (value, key) => value && Object.hasOwn(value, key) ? value[key] : undefined;

export function parseArchiveBackup(text, user) {
  let backup;
  try {
    backup = JSON.parse(text);
  } catch {
    throw new Error("O arquivo não contém um JSON válido.");
  }
  if (backup?.app !== "Rota UNEB" || backup.backupVersion !== 1 ||
      !record(backup.localStudy?.officialExamProgress)) {
    throw new Error("Selecione um backup do Rota UNEB com dados do acervo oficial.");
  }
  if (backup.account !== user) {
    throw new Error("Use um backup exportado pela conta conectada.");
  }
  return backup.localStudy.officialExamProgress;
}

export function planArchiveRestore(imported, localRaw, papers) {
  let progress;
  try {
    progress = localRaw === null ? {} : JSON.parse(localRaw);
  } catch {
    throw new Error("O acervo salvo neste navegador está ilegível. A importação foi interrompida.");
  }
  if (!record(progress)) throw new Error("O acervo salvo neste navegador está ilegível. A importação foi interrompida.");

  const counts = { added: 0, equal: 0, conflicts: 0, ignored: 0 };
  for (const [paperId, incomingPaper] of Object.entries(imported)) {
    if (!record(incomingPaper)) throw new Error("O arquivo contém um caderno inválido.");
    const questions = papers.get(paperId);
    for (const [number, incoming] of Object.entries(incomingPaper)) {
      if (!record(incoming) || !/^[1-9][0-9]*$/.test(number)) {
        throw new Error("O arquivo contém uma questão inválida.");
      }
      const question = questions?.get(Number(number));
      for (const field of fields) {
        const value = own(incoming, field);
        if (value === undefined) continue;
        if (!values.includes(value)) throw new Error("O arquivo contém uma resposta ou um gabarito manual inválido.");
        if (!question || question.status === "anulada" ||
            (field === "key" && /^[A-E]$/.test(question.officialAnswer || ""))) {
          counts.ignored++;
          continue;
        }
        const paper = own(progress, paperId);
        const local = own(paper, number);
        if ((paper !== undefined && !record(paper)) || (local !== undefined && !record(local))) {
          throw new Error("O caderno salvo neste navegador está ilegível. A importação foi interrompida.");
        }
        const current = own(local, field);
        if (current === value) {
          counts.equal++;
        } else if (current !== undefined) {
          counts.conflicts++;
        } else {
          const target = progress[paperId] ??= {};
          const item = target[number] ??= {};
          item[field] = value;
          counts.added++;
        }
      }
    }
  }
  return { counts, progress };
}

export function mountArchiveRestore(root, { storage, key, user, loadPapers, active }) {
  const input = root.querySelector("[data-archive-file]");
  const apply = root.querySelector("[data-archive-apply]");
  const status = root.querySelector("[data-archive-restore-status]");
  let pending;
  let selection = 0;

  function review(imported, papers, notice = "") {
    const baseline = storage.getItem(key);
    const { counts, progress } = planArchiveRestore(imported, baseline, papers);
    pending = counts.added ? { baseline, progress, imported, papers, added: counts.added } : undefined;
    apply.disabled = !pending;
    status.textContent = notice +
      `${counts.added} para importar · ${counts.equal} já iguais · ${counts.conflicts} com valor local preservado · ${counts.ignored} fora dos cadernos ou campos elegíveis.`;
  }

  input.addEventListener("change", async () => {
    if (!active()) return;
    const version = ++selection;
    const file = input.files[0];
    pending = undefined;
    apply.disabled = true;
    status.textContent = "";
    if (!file) return;
    status.textContent = "Conferindo o backup…";
    try {
      if (file.size > MAX_BYTES) throw new Error("O arquivo excede o limite de 10 MB.");
      const imported = parseArchiveBackup(await file.text(), user);
      if (!active() || version !== selection) return;
      const papers = await loadPapers();
      if (active() && version === selection) review(imported, papers);
    } catch (error) {
      if (active() && version === selection) status.textContent = error.message;
    }
  });

  apply.addEventListener("click", () => {
    if (!active() || !pending) return;
    const plan = pending;
    pending = undefined;
    apply.disabled = true;
    try {
      if (storage.getItem(key) !== plan.baseline) {
        review(plan.imported, plan.papers, "O progresso local mudou. Confira a nova comparação. ");
        return;
      }
      storage.setItem(key, JSON.stringify(plan.progress));
      status.textContent = `${plan.added} campo(s) importado(s) neste navegador.`;
      input.value = "";
    } catch {
      status.textContent = "Não foi possível salvar a importação. Selecione o backup para tentar novamente.";
    }
  });
}
