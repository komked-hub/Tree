import { findHomes, indexSupporterName, onCommittedInput } from './content.js';
import { makeRosterCsv, readRosterCsv } from './roster-csv.js';

const byId = id => document.getElementById(id);
const recordKey = (roster, id) => `${roster}:${id}`;
const pendingLabels = { add: '추가 대기', edit: '수정 대기', delete: '삭제 대기' };
const amounts = new Intl.NumberFormat('ko');

function editDraft(roster, row, name, amount) {
  if (row.name === name && row.amount === amount) return null;
  return {
    action: 'edit', roster, id: row.id, version: row.version, village: row.village,
    name, ...(amount !== row.amount && amount != null ? { amount } : {}),
  };
}

export function createSupporterManager({ request, drafts, changed, formatError }) {
  const section = byId('supporter-management');
  const workspace = byId('account-workspace');
  const list = byId('manage-list');
  const filters = byId('manage-filters');
  const roster = byId('manage-roster');
  const query = byId('manage-query');
  const results = byId('manage-results');
  const count = byId('manage-count');
  const empty = byId('manage-empty');
  const message = byId('manage-message');
  const editor = byId('supporter-edit-form');
  const fields = byId('edit-supporter-fields');
  const name = byId('edit-supporter-name');
  const amount = byId('edit-supporter-amount');
  const hint = byId('edit-supporter-hint');
  const confirm = byId('edit-supporter-confirm');
  const fileInput = byId('manage-file');
  const exportButton = byId('manage-export');
  const importButton = byId('manage-import');
  const saved = new Map();
  let generation = 0;
  let listRequest;
  let selected;
  let scrollBeforeEdit = 0;
  let workingWithFile = false;

  async function getRoster(key, { signal, refresh = false } = {}) {
    if (!refresh && saved.has(key)) return saved.get(key);
    const current = generation;
    const { results: rows } = await request(`./api/manage-supporters?roster=${key}&all=1`, undefined, { signal });
    if (current === generation && !signal?.aborted) saved.set(key, rows);
    return rows;
  }

  function withDraft(key, row, draft = drafts.get(key)) {
    return {
      key, original: row, draft, name: draft?.name ?? row?.name,
      amount: draft?.amount ?? row?.amount ?? null, village: row?.village ?? draft?.village,
      stale: !!(row && draft && draft.version !== row.version),
    };
  }

  function render(focusKey) {
    const rows = saved.get(roster.value);
    exportButton.disabled = !rows || workingWithFile;
    if (!rows) return;
    const active = rows.map(row => withDraft(recordKey(roster.value, row.id), row));
    const keys = new Set(active.map(row => row.key));
    const pending = [...drafts].flatMap(([key, change]) =>
      change.roster === roster.value && !keys.has(key) ? [withDraft(key, null, change)] : []);
    const visible = findHomes([...pending, ...active].map(row => ({ ...row, ...indexSupporterName(row.name) })),
      query.value.trim(), { nameOnly: true });
    count.textContent = query.value.trim() ? `검색 결과 ${visible.length.toLocaleString('ko')}건` : `후원자 ${visible.length.toLocaleString('ko')}건`;
    empty.hidden = visible.length !== 0;
    let focusRow;
    results.replaceChildren(...visible.map(row => {
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'secondary-button';
      button.toggleAttribute('data-pending', !!row.draft);
      const title = document.createElement('span');
      title.textContent = row.name;
      const details = document.createElement('small');
      const status = row.stale ? '다른 변경 있음' : pendingLabels[row.draft?.action];
      details.textContent = status ?? `${row.village === 'forest' ? '개인' : '기관'} · ${row.original.id}번`;
      button.append(title, details);
      button.addEventListener('click', () => openEditor(row));
      if (row.key === focusKey) focusRow = button;
      item.append(button);
      return item;
    }));
    if (focusKey) (focusRow ?? query).focus({ preventScroll: true });
  }

  async function load({ refresh = false, scroll = 0 } = {}) {
    listRequest?.abort();
    const controller = new AbortController();
    listRequest = controller;
    const key = roster.value;
    count.textContent = '명단을 불러오고 있습니다…';
    empty.hidden = true;
    results.replaceChildren();
    exportButton.disabled = true;
    try {
      await getRoster(key, { signal: controller.signal, refresh });
      if (!controller.signal.aborted) {
        render();
        workspace.scrollTop = scroll;
      }
    } catch (error) {
      if (!controller.signal.aborted) count.textContent = formatError(error);
    }
  }

  function showList(focusKey) {
    selected = null;
    editor.reset();
    name.setCustomValidity('');
    confirm.hidden = true;
    editor.hidden = true;
    list.hidden = false;
    if (focusKey) {
      render(focusKey);
      workspace.scrollTop = scrollBeforeEdit;
    }
    changed();
  }

  function openEditor(row) {
    scrollBeforeEdit = workspace.scrollTop;
    selected = row;
    const adding = row.draft?.action === 'add';
    fields.hidden = !(row.original || adding) || row.draft?.action === 'delete';
    const number = row.original?.id ?? row.draft?.id;
    byId('manage-record').textContent = [row.village === 'forest' ? '개인' : '기관',
      number ? `기록 ${number}` : '', pendingLabels[row.draft?.action]].filter(Boolean).join(' · ');
    name.value = row.name;
    amount.value = row.amount ?? '';
    amount.placeholder = row.amount == null ? '미등록' : '';
    if (row.stale) {
      hint.textContent = `최신 저장 값은 ${row.original.name} · ${row.original.amount == null ? '금액 미등록' : amounts.format(row.original.amount) + '원'}입니다. 입력값을 확인해 주세요.`;
    } else {
      hint.textContent = row.amount == null ? '금액 미등록 · 새 금액을 입력할 수 있습니다.'
        : '금액을 바꾸면 저장할 때 성장 장식도 갱신됩니다.';
    }
    if (fields.hidden && !row.original) {
      byId('manage-record').textContent = '현재 명단에서 찾을 수 없는 항목입니다.';
    }
    byId('edit-supporter-remove').hidden = adding;
    byId('edit-supporter-undo').hidden = !row.draft;
    list.hidden = true;
    editor.hidden = false;
    confirm.hidden = true;
    message.textContent = '';
    workspace.scrollTop = 0;
    if (!fields.hidden) name.focus();
    else byId('edit-supporter-undo').focus();
    changed();
  }

  function editedAmount() {
    return amount.value === '' ? selected.amount : Number(amount.value);
  }

  function hasEdit() {
    return !!selected && !fields.hidden && (selected.stale || name.value.trim().normalize('NFC') !== selected.name ||
      amount.validity.badInput || editedAmount() !== selected.amount);
  }

  function capture(report = true) {
    if (!hasEdit()) return true;
    const value = name.value.trim().normalize('NFC');
    name.setCustomValidity(value ? '' : '후원자 이름을 입력해 주세요.');
    if (!(report ? editor.reportValidity() : editor.checkValidity())) return false;
    const updated = selected.draft?.action === 'add'
      ? { ...selected.draft, name: value, amount: editedAmount() }
      : editDraft(roster.value, selected.original, value, editedAmount());
    if (updated) drafts.set(selected.key, updated);
    else drafts.delete(selected.key);
    return true;
  }

  function leaveEditor() {
    const key = selected?.key;
    if (!capture()) return false;
    showList(key);
    return true;
  }

  function setFileBusy(busy) {
    workingWithFile = busy;
    exportButton.disabled = busy || !saved.has(roster.value);
    importButton.disabled = busy;
    roster.disabled = busy;
    changed();
  }

  filters.addEventListener('submit', event => event.preventDefault());
  onCommittedInput(query, () => render());
  roster.addEventListener('change', () => {
    message.textContent = '';
    query.value = '';
    load();
  });
  editor.addEventListener('input', () => {
    name.setCustomValidity('');
    changed();
  });
  editor.addEventListener('submit', event => {
    event.preventDefault();
    if (hasEdit() && !capture()) return;
    const key = selected?.key;
    showList(key);
  });
  byId('manage-back').addEventListener('click', leaveEditor);
  byId('edit-supporter-undo').addEventListener('click', () => {
    const key = selected.key;
    drafts.delete(key);
    showList(key);
  });
  byId('edit-supporter-remove').addEventListener('click', () => {
    if (!selected?.original) return;
    byId('edit-supporter-question').textContent = `저장하면 ${selected.name} 님의 팻말이 명단에서 삭제됩니다.`;
    confirm.hidden = false;
    byId('edit-supporter-cancel').focus();
  });
  byId('edit-supporter-cancel').addEventListener('click', () => {
    confirm.hidden = true;
    byId('edit-supporter-remove').focus();
  });
  byId('edit-supporter-delete').addEventListener('click', () => {
    const { id, version, name, village } = selected.original;
    const key = selected.key;
    drafts.set(key, { action: 'delete', roster: roster.value, id, version, name, village });
    showList(key);
  });

  exportButton.addEventListener('click', async () => {
    const current = generation;
    setFileBusy(true);
    try {
      const text = await makeRosterCsv(roster.value, saved.get(roster.value));
      if (current !== generation) return;
      const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = roster.value === 'camp' ? '캠프-후원자-명단.csv' : '정기-후원자-명단.csv';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      message.textContent = '저장된 명단을 내려받았습니다.';
    } catch (error) {
      if (current === generation) message.textContent = formatError(error);
    } finally {
      if (current === generation) setFileBusy(false);
    }
  });

  importButton.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const [file] = fileInput.files;
    fileInput.value = '';
    if (!file) return;
    const current = generation;
    setFileBusy(true);
    message.textContent = 'CSV 변경 사항을 확인하고 있습니다…';
    try {
      if (file.size > 3_000_000) throw new Error('CSV 파일이 너무 큽니다.');
      let text;
      try {
        text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
      } catch {
        throw new Error('스프레드시트에서 CSV UTF-8 형식으로 저장해 다시 올려 주세요.');
      }
      const incoming = await readRosterCsv(text);
      const sources = await Promise.all([...new Set(incoming.map(row => row.roster))].map(async key =>
        [key, new Map((await getRoster(key, { refresh: true })).map(row => [row.id, row]))]));
      if (current !== generation) return;
      const byRoster = new Map(sources);
      const prepared = incoming.flatMap(row => {
        const currentRow = byRoster.get(row.roster).get(row.id);
        const key = recordKey(row.roster, row.id);
        const pending = drafts.get(key);
        if (!currentRow || currentRow.version !== row.version || (pending && pending.version !== row.version)) {
          throw new Error(`CSV ${row.line}행의 최신 명단을 다시 내려받아 수정해 주세요.`);
        }
        if (pending?.action === 'delete') throw new Error(`CSV ${row.line}행의 삭제 대기를 먼저 취소해 주세요.`);
        const nextName = row.name === currentRow.name ? pending?.name ?? row.name : row.name;
        const nextAmount = row.amount == null || row.amount === currentRow.amount
          ? pending?.amount ?? currentRow.amount : row.amount;
        const draft = editDraft(row.roster, currentRow, nextName, nextAmount);
        return draft ? [[key, draft]] : [];
      });
      for (const [key, draft] of prepared) drafts.set(key, draft);
      render();
      message.textContent = prepared.length
        ? `CSV 변경 ${prepared.length.toLocaleString('ko')}건을 담았습니다. 하단에서 저장하세요.`
        : 'CSV에 반영할 변경 사항이 없습니다.';
    } catch (error) {
      if (current === generation) message.textContent = formatError(error);
    } finally {
      if (current === generation) setFileBusy(false);
    }
  });

  return {
    get roster() { return roster.value; },
    get busy() { return workingWithFile; },
    get unstaged() { return hasEdit() && !drafts.has(selected.key) ? 1 : 0; },
    capture,
    focus() { query.focus(); },
    open(currentRoster) {
      roster.value = currentRoster;
      query.value = '';
      message.textContent = '';
      showList();
      load({ refresh: true });
    },
    refresh() {
      const scroll = selected ? scrollBeforeEdit : workspace.scrollTop;
      saved.clear();
      showList();
      if (!section.hidden && byId('account-dialog').open) load({ refresh: true, scroll });
    },
    close() {
      generation++;
      listRequest?.abort();
      saved.clear();
      showList();
      results.replaceChildren();
      count.textContent = '';
      message.textContent = '';
      setFileBusy(false);
    },
  };
}
