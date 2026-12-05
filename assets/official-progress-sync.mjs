// A ausência de um campo e uma resposta limpa são registros distintos.
const values = ["", "A", "B", "C", "D", "E"];
const fields = ["answer", "key"];
const fieldId = (number, field) => `${number}:${field}`;
const own = (record, key) => record && Object.hasOwn(record, key) ? record[key] : undefined;
const record = value => value !== null && typeof value === "object" && !Array.isArray(value);

export function parseOfficialFields(response, user, paperId) {
  if (!response?.ok || response.user !== user || !Array.isArray(response.fields)) {
    throw new Error("Resposta da nuvem inválida para esta conta.");
  }
  const result = new Map();
  for (const row of response.fields) {
    if (row?.paper_id !== paperId) continue;
    const { question_number: number, field, value, version } = row;
    const id = fieldId(number, field);
    if (!Number.isInteger(number) || number < 1 || number > 45 || !fields.includes(field) ||
        !values.includes(value) || !Number.isSafeInteger(version) || version < 1 || result.has(id)) {
      throw new Error("Registro do caderno inválido na nuvem.");
    }
    result.set(id, { value, version });
  }
  return result;
}

export function compareOfficialProgress(local, remote, questions) {
  const differences = [];
  for (const [number, question] of questions) {
    if (question.status === "anulada") continue;
    for (const field of fields) {
      if (field === "key" && /^[A-E]$/.test(question.officialAnswer || "")) continue;
      const saved = own(own(local, number), field);
      const localValue = values.includes(saved) ? saved : undefined;
      const cloud = remote.get(fieldId(number, field));
      if (localValue !== cloud?.value) {
        differences.push({ number, field, localValue, cloudValue: cloud?.value, version: cloud?.version ?? 0 });
      }
    }
  }
  return differences;
}

function readProgress(storage, storageKey) {
  try {
    const data = JSON.parse(storage.getItem(storageKey) ?? "{}");
    if (record(data)) return data;
  } catch {
    // A comparação não deve substituir um registro que não pôde ser lido.
  }
  throw new Error("Não foi possível ler o progresso local. Confira o armazenamento do navegador.");
}

export function mountOfficialProgressSync(root, { storage, storageKey, user, paperId, questions, api, active, onApply }) {
  const load = root.querySelector("[data-official-load]");
  const status = root.querySelector("[data-official-status]");
  const list = root.querySelector("[data-official-differences]");
  const doc = root.ownerDocument;
  let busy = false;

  async function loadCloud() {
    const response = await api("official-progress");
    if (response?.code === "OFFICIAL_MIGRATION_REQUIRED") {
      throw new Error("A sincronização precisa ser ativada no banco. Seus dados locais foram preservados.");
    }
    if (!response?.ok) throw new Error(response?.error || "Não foi possível consultar a nuvem.");
    return parseOfficialFields(response, user, paperId);
  }

  function readPaper(data) {
    const paper = own(data, paperId);
    if (paper !== undefined && !record(paper)) throw new Error("O caderno local está ilegível. Exporte os dados antes de tentar novamente.");
    return paper ?? {};
  }

  const label = value => value === undefined ? "Sem registro" : value === "" ? "Em branco" : value;

  function render(remote, notice) {
    const differences = compareOfficialProgress(readPaper(readProgress(storage, storageKey)), remote, questions);
    list.replaceChildren();
    status.textContent = notice ?? (differences.length
      ? `${differences.length} diferença(s) neste caderno. Escolha quais campos sincronizar.`
      : "Sem diferenças entre este dispositivo e a nuvem neste caderno.");
    for (const row of differences) {
      const item = doc.createElement("li");
      const title = `Questão ${row.number} · ${row.field === "answer" ? "Sua resposta" : "Gabarito manual"}`;
      const detail = doc.createElement("p");
      detail.textContent = `${title} — Neste dispositivo: ${label(row.localValue)} · Nuvem: ${label(row.cloudValue)}`;
      item.append(detail);
      const actions = doc.createElement("div");
      actions.className = "row";
      for (const [choice, value, caption] of [
        ["local", row.localValue, "Enviar registro local"],
        ["cloud", row.cloudValue, "Usar registro da nuvem"]
      ]) {
        if (value === undefined) continue;
        const button = doc.createElement("button");
        button.type = "button";
        button.textContent = caption;
        button.setAttribute("aria-label", `${caption} · ${title}`);
        button.addEventListener("click", () => void perform(row, choice));
        actions.append(button);
      }
      item.append(actions);
      list.append(item);
    }
  }

  async function perform(row, choice) {
    if (busy || !active()) return;
    busy = load.disabled = true;
    list.querySelectorAll("button").forEach(button => { button.disabled = true; });
    status.textContent = "Consultando a nuvem…";
    try {
      const remote = await loadCloud();
      if (!active()) return;
      if (!row) {
        render(remote);
        return;
      }

      const progress = readProgress(storage, storageKey);
      const paper = readPaper(progress);
      const current = compareOfficialProgress(paper, remote, questions)
        .find(item => item.number === row.number && item.field === row.field);
      if (!current || current.localValue !== row.localValue || current.cloudValue !== row.cloudValue ||
          current.version !== row.version) {
        render(remote, "Os registros mudaram. Compare os valores atualizados antes de escolher.");
        return;
      }

      if (choice === "local") {
        const response = await api("official-progress", {
          expectedUser: user, paperId, number: row.number, field: row.field,
          value: row.localValue, expectedVersion: row.version
        });
        if (!active()) return;
        if (response?.code === "OFFICIAL_CONFLICT") {
          const latest = await loadCloud();
          if (active()) render(latest, "A nuvem foi atualizada em outro dispositivo. Compare novamente antes de escolher.");
          return;
        }
        if (!response?.ok || response.saved !== true) {
          throw new Error(response?.error || "Não foi possível confirmar o envio.");
        }
        const saved = parseOfficialFields({ ...response, fields: [response.current] }, user, paperId)
          .get(fieldId(row.number, row.field));
        if (saved?.value !== row.localValue || saved.version < row.version) {
          throw new Error("Confirmação da nuvem inválida. Consulte novamente para verificar o envio.");
        }
        remote.set(fieldId(row.number, row.field), saved);
        render(remote, "Registro enviado à nuvem.");
      } else {
        const previous = own(paper, row.number);
        if (previous !== undefined && !record(previous)) throw new Error("O registro local está ilegível.");
        const updated = { ...previous, [row.field]: row.cloudValue };
        storage.setItem(storageKey, JSON.stringify({
          ...progress, [paperId]: { ...paper, [row.number]: updated }
        }));
        onApply(row.number, row.field, updated);
        render(remote, "Registro da nuvem aplicado neste dispositivo.");
      }
    } catch (error) {
      if (active()) {
        list.replaceChildren();
        status.textContent = error?.message || "Não foi possível sincronizar. Consulte novamente.";
      }
    } finally {
      busy = load.disabled = false;
      list.querySelectorAll("button").forEach(button => { button.disabled = false; });
    }
  }

  load.addEventListener("click", () => void perform());
}
