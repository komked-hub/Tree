import { VILLAGES, createHomes, isLocalPreview, loadDraft, loadPublished, numberLabel, saveDraft } from './content.js';
import { createLayout, floorForHome } from './world.js';

if (isLocalPreview()) {
  await mountSettings();
} else {
  location.replace('./');
}

async function mountSettings() {
  const byId = id => document.getElementById(id);
  const settingsStatus = byId('settings-status');
  const contributorId = byId('contributor-id');
  const contributorVillage = byId('contributor-village');
  const contributorName = byId('contributor-name');
  const contributorNote = byId('contributor-note');
  const importFile = byId('import-content');

  const published = await loadPublished();
  let content = loadDraft(published.revision) ?? published;
  let homes = createHomes(content);

  function reportSettings(message, error = false) {
    settingsStatus.textContent = message;
    settingsStatus.dataset.error = String(error);
  }

  function updateContent(next, message, refill = false) {
    try {
      content = saveDraft({ ...next, revision: published.revision });
      homes = createHomes(content);
      renderSettings(refill);
      reportSettings(message);
      return true;
    } catch (error) {
      const reason = error.name === 'QuotaExceededError' || error.name === 'SecurityError'
        ? '이 브라우저에 초안을 저장할 수 없습니다.'
        : error.message;
      reportSettings(reason, true);
      return false;
    }
  }

  function chosenContributor() {
    const id = Number(contributorId.value);
    const home = homes.find(item => item.id === id);
    const entry = content.contributors.find(item => item.id === id);
    return { home, entry };
  }

  function fillContributor() {
    const { home, entry } = chosenContributor();
    contributorName.value = entry?.name ?? '';
    contributorNote.value = entry?.note ?? '';
    if (home) contributorVillage.value = home.village;
    byId('remove-contributor').disabled = !entry;
    let selection = '집 번호를 입력해 주세요.';
    if (home) {
      const layout = createLayout(homes.filter(item => item.village === home.village).length);
      selection = `${content.villages[home.village].title} · ${floorForHome(layout, home.position)}층`;
      if (home.sample) selection += ` · 예시 이름 ${home.person}`;
    }
    byId('contributor-selection').textContent = selection;
  }

  function renderSettings(refill = true) {
    if (refill) {
      byId('site-title-setting').value = content.siteTitle;
      for (const id of VILLAGES) {
        byId(`${id}-title-setting`).value = content.villages[id].title;
        byId(`${id}-description-setting`).value = content.villages[id].description;
      }
      fillContributor();
    }
    for (const option of contributorVillage.options) {
      option.textContent = content.villages[option.value].title;
    }
    byId('sample-setting').checked = content.sampleNames;
    const saved = content !== published;
    byId('settings-note').textContent = saved
      ? '이 브라우저의 초안을 미리 보고 있습니다. 공개 반영용 JSON을 내려받을 수 있습니다.'
      : '공개 사이트 반영에 사용할 변경 사항은 JSON 파일로 내보낼 수 있습니다.';
    const list = byId('roster-list');
    list.replaceChildren(...content.contributors.map(entry => {
      const item = document.createElement('button');
      item.type = 'button';
      item.textContent = `${numberLabel(entry.id)}호 ${entry.name}`;
      item.addEventListener('click', () => {
        contributorId.value = entry.id;
        fillContributor();
        contributorName.focus();
      });
      return item;
    }));
    if (!content.contributors.length) list.textContent = '직접 추가한 이름이 여기에 표시됩니다.';
  }

  byId('site-settings').addEventListener('submit', event => {
    event.preventDefault();
    const siteTitle = byId('site-title-setting').value;
    const villages = Object.fromEntries(VILLAGES.map(id => [id, {
      title: byId(`${id}-title-setting`).value,
      description: byId(`${id}-description-setting`).value,
    }]));
    updateContent({ ...content, siteTitle, villages }, '사이트 문구를 초안에 저장했습니다.');
  });
  contributorId.addEventListener('change', fillContributor);
  byId('sample-setting').addEventListener('change', event => {
    if (!updateContent({ ...content, sampleNames: event.target.checked }, '예시 이름 표시를 저장했습니다.')) {
      event.target.checked = content.sampleNames;
    }
  });
  byId('contributor-settings').addEventListener('submit', event => {
    event.preventDefault();
    const id = Number(contributorId.value);
    const { entry: previous } = chosenContributor();
    const entry = {
      id, village: contributorVillage.value, name: contributorName.value,
      note: contributorNote.value, ornament: previous?.ornament,
    };
    const contributors = content.contributors.filter(item => item.id !== id);
    if (updateContent({ ...content, contributors: [...contributors, entry] }, `${numberLabel(id)}호 이름을 초안에 저장했습니다.`)) {
      fillContributor();
    }
  });
  byId('remove-contributor').addEventListener('click', () => {
    const { entry } = chosenContributor();
    if (!entry) return;
    const contributors = content.contributors.filter(item => item.id !== entry.id);
    if (updateContent({ ...content, contributors }, `${numberLabel(entry.id)}호 이름을 초안에서 삭제했습니다.`)) {
      fillContributor();
    }
  });
  byId('import-button').addEventListener('click', () => importFile.click());
  importFile.addEventListener('change', async () => {
    const file = importFile.files[0];
    if (!file) return;
    try {
      if (file.size > 2_000_000) throw new Error('2MB보다 작은 설정 파일을 선택해 주세요.');
      const next = JSON.parse(await file.text());
      updateContent(next, '설정을 이 브라우저 초안으로 불러왔습니다.', true);
    } catch (error) {
      reportSettings(error instanceof SyntaxError ? '올바른 JSON 파일을 선택해 주세요.' : error.message, true);
    } finally {
      importFile.value = '';
    }
  });
  byId('export-button').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(content, null, 2) + '\n'], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'site-content.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    reportSettings('공개 반영용 설정 파일을 내려받았습니다.');
  });

  renderSettings();
  byId('settings-view').hidden = false;
}
