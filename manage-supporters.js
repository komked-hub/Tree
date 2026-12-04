const byId = id => document.getElementById(id);

export function createSupporterManager({ request, publish, formatError }) {
  const modal = byId('account-dialog');
  const section = byId('supporter-management');
  const list = byId('manage-list');
  const filters = byId('manage-filters');
  const roster = byId('manage-roster');
  const query = byId('manage-query');
  const results = byId('manage-results');
  const count = byId('manage-count');
  const previous = byId('manage-previous');
  const next = byId('manage-next');
  const message = byId('manage-message');
  const editor = byId('supporter-edit-form');
  const name = byId('edit-supporter-name');
  const amount = byId('edit-supporter-amount');
  const confirm = byId('edit-supporter-confirm');
  let listRequest;
  let selected;
  let pending;
  let page = 1;
  let saving = false;
  const shown = () => modal.open && !section.hidden;
  const recordLabel = row => `${row.village === 'forest' ? '개인' : '기관'} · 기록 ${row.id}`;

  function showList() {
    selected = null;
    pending = undefined;
    editor.reset();
    confirm.hidden = true;
    editor.hidden = true;
    list.hidden = false;
  }

  function openEditor(row) {
    selected = { ...row, roster: roster.value };
    pending = undefined;
    byId('manage-record').textContent = recordLabel(row);
    byId('edit-supporter-hint').textContent = row.amount == null
      ? '금액 미등록 · 새 금액을 입력하면 성장 장식이 적용됩니다.'
      : '금액을 변경하면 그에 맞는 성장 장식이 적용됩니다.';
    name.value = row.name;
    amount.value = row.amount ?? '';
    amount.placeholder = row.amount == null ? '미등록' : '';
    list.hidden = true;
    editor.hidden = false;
    confirm.hidden = true;
    message.textContent = '';
    name.focus();
  }

  function showResults({ results: entries, total, page: activePage, pages }) {
    page = activePage;
    count.textContent = total ? `후원자 ${total.toLocaleString('ko')}건` : '검색 조건에 맞는 후원자가 없습니다.';
    results.replaceChildren(...entries.map(row => {
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'secondary-button';
      const title = document.createElement('span');
      title.textContent = row.name;
      const details = document.createElement('small');
      details.textContent = recordLabel(row);
      button.append(title, details);
      button.addEventListener('click', () => openEditor(row));
      item.append(button);
      return item;
    }));
    byId('manage-pages').hidden = pages < 2;
    byId('manage-page').textContent = `${page} / ${pages}`;
    previous.disabled = page <= 1;
    next.disabled = page >= pages;
  }

  async function load(requestedPage = 1) {
    listRequest?.abort();
    const controller = new AbortController();
    listRequest = controller;
    const params = new URLSearchParams({ roster: roster.value, q: query.value.trim(), page: requestedPage });
    count.textContent = '명단을 불러오고 있습니다…';
    byId('manage-pages').hidden = true;
    results.replaceChildren();
    try {
      const data = await request(`./api/manage-supporters?${params}`, undefined, { signal: controller.signal });
      if (!controller.signal.aborted) showResults(data);
    } catch (error) {
      if (!controller.signal.aborted) count.textContent = formatError(error);
    }
  }

  filters.addEventListener('submit', event => {
    event.preventDefault();
    if (event.isComposing) return;
    message.textContent = '';
    load();
  });
  roster.addEventListener('change', () => {
    message.textContent = '';
    load();
  });
  previous.addEventListener('click', () => load(page - 1));
  next.addEventListener('click', () => load(page + 1));
  byId('manage-back').addEventListener('click', () => {
    showList();
    message.textContent = '';
    query.focus();
    load(page);
  });
  byId('edit-supporter-remove').addEventListener('click', () => {
    if (!selected) return;
    byId('edit-supporter-question').textContent = `${selected.name} 님의 팻말을 명단에서 삭제할까요?`;
    confirm.hidden = false;
    byId('edit-supporter-cancel').focus();
  });
  byId('edit-supporter-cancel').addEventListener('click', () => {
    confirm.hidden = true;
    byId('edit-supporter-remove').focus();
  });

  async function save(action) {
    if (saving || !selected) return;
    const record = selected;
    const mutation = { action, id: record.id, version: record.version, roster: record.roster };
    if (action === 'edit') {
      mutation.name = name.value.trim();
      if (amount.value !== '' && Number(amount.value) !== record.amount) mutation.amount = Number(amount.value);
    }
    const fields = JSON.stringify(mutation);
    if (pending?.fields !== fields) pending = { fields, requestId: crypto.randomUUID() };
    saving = true;
    const controls = [...editor.querySelectorAll('input, button')];
    for (const control of controls) control.disabled = true;
    message.textContent = action === 'delete' ? '삭제 중입니다…' : '저장 중입니다…';
    try {
      const { content } = await request('./api/supporters', { ...mutation, requestId: pending.requestId });
      publish(content);
      showList();
      if (shown()) {
        message.textContent = action === 'delete' ? `${record.name} 님의 팻말을 삭제했습니다.` : '후원자 정보를 저장했습니다.';
        query.focus();
        await load(page);
      }
    } catch (error) {
      if (shown()) message.textContent = formatError(error);
    } finally {
      saving = false;
      for (const control of controls) control.disabled = false;
    }
  }

  editor.addEventListener('submit', event => {
    event.preventDefault();
    save('edit');
  });
  byId('edit-supporter-delete').addEventListener('click', () => save('delete'));

  return {
    get roster() { return roster.value; },
    get busy() { return saving; },
    focus() { query.focus(); },
    open(currentRoster) {
      roster.value = currentRoster;
      query.value = '';
      message.textContent = '';
      showList();
      load();
    },
    close() {
      listRequest?.abort();
      showList();
      results.replaceChildren();
      count.textContent = '';
      message.textContent = '';
    },
  };
}
