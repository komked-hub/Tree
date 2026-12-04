import { createSupporterManager } from './manage-supporters.js';

const byId = id => document.getElementById(id);
const opener = byId('account-open');
const dialog = byId('account-dialog');
const title = byId('account-title');
const credentials = byId('credentials-form');
const supporterForm = byId('supporter-form');
const newSupporterName = supporterForm.elements.namedItem('name');
const newSupporterAmount = supporterForm.elements.namedItem('amount');
const feedback = byId('account-feedback');
const password = byId('account-password');
const setupFields = byId('account-setup-fields');
const loginMode = byId('account-login-mode');
const signupMode = byId('account-signup-mode');
const credentialSubmit = byId('credentials-submit');
const logout = byId('account-logout');
const save = byId('account-save');
const saveStatus = byId('account-save-status');
const pendingLabel = byId('account-pending');
const discard = byId('account-discard');
const workspace = byId('account-workspace');
const supporterRoster = byId('supporter-roster');
const manageMode = byId('supporter-manage-mode');
const addMode = byId('supporter-add-mode');
const management = byId('supporter-management');
const drafts = new Map();
let user = null;
let mode = 'login';
let adminMode = 'manage';
let pendingSave;
let saving = false;
let loggingOut = false;

async function request(path, data, { signal } = {}) {
  const response = await fetch(path, data ? {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal,
  } : { signal });
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.error), { status: response.status });
  return result;
}

const publish = content => document.dispatchEvent(new CustomEvent('supporters-updated', { detail: content }));
const manager = createSupporterManager({ request, drafts, changed: updateFooter, formatError });
const currentRoster = () => new URLSearchParams(location.search).get('list') === 'camp' ? 'camp' : 'regular';

function announce(message) {
  (user?.isAdmin ? saveStatus : feedback).textContent = message;
}

function hasAddition() {
  return !supporterForm.hidden && (newSupporterName.value !== '' ||
    newSupporterAmount.value !== '' || newSupporterAmount.validity.badInput);
}

function pendingCount() {
  return user?.isAdmin ? drafts.size + manager.unstaged + Number(hasAddition()) : 0;
}

function updateFooter() {
  const count = pendingCount();
  const blocked = saving || loggingOut || manager.busy;
  pendingLabel.hidden = !count;
  const text = count ? `저장 대기 ${count.toLocaleString('ko')}건` : '';
  if (pendingLabel.textContent !== text) pendingLabel.textContent = text;
  save.hidden = !user?.isAdmin;
  save.disabled = !count || blocked;
  logout.disabled = blocked;
}

function captureAddition(report = true) {
  if (!hasAddition()) return true;
  const value = newSupporterName.value.trim().normalize('NFC');
  newSupporterName.setCustomValidity(value ? '' : '후원자 이름을 입력해 주세요.');
  if (!(report ? supporterForm.reportValidity() : supporterForm.checkValidity())) return false;
  const draft = Object.fromEntries(new FormData(supporterForm));
  drafts.set(`add:${crypto.randomUUID()}`, { ...draft, action: 'add', name: value, amount: Number(draft.amount) });
  newSupporterName.value = '';
  newSupporterAmount.value = '';
  return true;
}

function setMode(next) {
  mode = next;
  const signup = mode === 'signup';
  const setup = mode === 'setup';
  title.textContent = setup ? '관리자 초기 설정' : signup ? '회원가입' : '로그인';
  credentialSubmit.textContent = setup ? '관리자 설정 완료' : title.textContent;
  loginMode.setAttribute('aria-pressed', String(!signup));
  signupMode.setAttribute('aria-pressed', String(signup));
  setupFields.hidden = !setup;
  for (const input of setupFields.querySelectorAll('input')) {
    input.disabled = !setup;
    input.required = setup;
    if (!setup) input.value = '';
  }
  password.autocomplete = signup ? 'new-password' : 'current-password';
  password.minLength = signup ? 12 : 1;
  byId('account-password-hint').hidden = !signup;
  feedback.textContent = '';
}

function renderAccount() {
  const isAdmin = !!user?.isAdmin;
  const managing = adminMode === 'manage';
  byId('account-guest').hidden = !!user;
  byId('account-member').hidden = !user;
  byId('supporter-modes').hidden = !isAdmin;
  supporterForm.hidden = !isAdmin || managing;
  management.hidden = !isAdmin || !managing;
  dialog.classList.toggle('admin-account', isAdmin);
  manageMode.setAttribute('aria-pressed', String(managing));
  addMode.setAttribute('aria-pressed', String(!managing));
  opener.textContent = user ? '내 계정' : '로그인';
  if (user) {
    title.textContent = isAdmin ? '후원자 관리' : '내 계정';
    byId('account-identity').textContent = `${user.username} 님`;
  } else {
    setMode('login');
  }
  updateFooter();
}

function formatError(error) {
  return error instanceof SyntaxError || error instanceof TypeError || error.name === 'TimeoutError' || !error.message
    ? '서비스에 연결할 수 없습니다. 잠시 뒤 다시 시도해 주세요.'
    : error.message;
}

function focusPanel() {
  if (!dialog.open) return;
  if (!user) byId('account-username').focus();
  else if (user.isAdmin) {
    if (adminMode === 'manage') manager.focus();
    else byId('supporter-name').focus();
  } else logout.focus();
}

function openAccountPanel({ openDialog = false } = {}) {
  adminMode = 'manage';
  supporterRoster.value = currentRoster();
  renderAccount();
  if (openDialog) dialog.showModal();
  if (dialog.open && user?.isAdmin) manager.open(supporterRoster.value);
  focusPanel();
}

async function loadSession() {
  try {
    const session = (await request('./api/account')).user;
    if (session && !user && !credentialSubmit.disabled) {
      user = session;
      openAccountPanel();
    }
  } catch {
    // The directory remains available during an account service outage.
  }
}

loadSession();
opener.addEventListener('click', () => {
  feedback.textContent = '';
  if (!saving) saveStatus.textContent = '';
  openAccountPanel({ openDialog: true });
});
dialog.addEventListener('close', () => {
  credentials.reset();
  if (user?.isAdmin && !saving) {
    manager.capture(false);
    captureAddition(false);
  }
  discard.hidden = true;
  manager.close();
  if (!user) setMode('login');
  opener.focus({ preventScroll: true });
});
window.addEventListener('popstate', () => {
  if (dialog.open) dialog.close();
});
window.addEventListener('beforeunload', event => {
  if (!pendingCount()) return;
  event.preventDefault();
  event.returnValue = '';
});

for (const [button, next] of [[loginMode, 'login'], [signupMode, 'signup']]) {
  button.addEventListener('click', () => {
    if (credentialSubmit.disabled) return;
    if (next !== mode) credentials.reset();
    setMode(next);
    focusPanel();
  });
}

for (const [button, next] of [[manageMode, 'manage'], [addMode, 'add']]) {
  button.addEventListener('click', () => {
    if (!user?.isAdmin || manager.busy || saving || next === adminMode) return;
    if (!manager.capture() || !captureAddition()) return;
    adminMode = next;
    announce('');
    renderAccount();
    if (next === 'manage') manager.open(supporterRoster.value);
    else {
      supporterRoster.value = manager.roster;
      manager.close();
    }
    focusPanel();
  });
}

credentials.addEventListener('submit', async event => {
  event.preventDefault();
  if (credentialSubmit.disabled) return;
  credentialSubmit.disabled = true;
  feedback.textContent = '확인하고 있습니다…';
  try {
    const result = await request('./api/account', {
      ...Object.fromEntries(new FormData(credentials)),
      action: mode,
    });
    if (result.setupRequired) {
      setMode('setup');
      feedback.textContent = '일회용 설정 코드와 새 비밀번호를 입력해 주세요.';
      if (dialog.open) byId('account-code').focus();
      return;
    }
    const completedMode = mode;
    user = result.user;
    credentials.reset();
    openAccountPanel();
    announce(completedMode === 'signup' ? '회원가입이 완료되었습니다.'
      : completedMode === 'setup' ? '관리자 계정 설정을 완료했습니다.' : '로그인했습니다.');
  } catch (error) {
    feedback.textContent = formatError(error);
  } finally {
    credentialSubmit.disabled = false;
  }
});

async function logOut() {
  if (saving || loggingOut || manager.busy) return;
  loggingOut = true;
  updateFooter();
  try {
    user = (await request('./api/account', { action: 'logout' })).user;
    drafts.clear();
    pendingSave = undefined;
    manager.close();
    supporterForm.reset();
    newSupporterName.setCustomValidity('');
    saveStatus.textContent = '';
    discard.hidden = true;
    renderAccount();
    announce('로그아웃했습니다.');
    focusPanel();
  } catch (error) {
    announce(formatError(error));
  } finally {
    loggingOut = false;
    updateFooter();
  }
}

logout.addEventListener('click', () => {
  if (pendingCount()) {
    discard.hidden = false;
    byId('account-stay').focus();
  } else logOut();
});
byId('account-stay').addEventListener('click', () => {
  discard.hidden = true;
  logout.focus();
});
byId('account-discard-logout').addEventListener('click', logOut);

supporterForm.addEventListener('input', () => {
  newSupporterName.setCustomValidity('');
  updateFooter();
});
supporterForm.addEventListener('submit', event => {
  event.preventDefault();
  if (saving || loggingOut || !user?.isAdmin || !captureAddition()) return;
  announce('후원자를 저장 대기 목록에 담았습니다.');
  updateFooter();
  focusPanel();
});

save.addEventListener('click', async () => {
  if (save.disabled || !user?.isAdmin || !manager.capture() || !captureAddition()) return;
  if (!drafts.size) {
    updateFooter();
    return;
  }
  const changes = [...drafts.values()];
  const fields = JSON.stringify(changes);
  if (pendingSave?.fields !== fields) pendingSave = { fields, requestId: crypto.randomUUID() };
  saving = true;
  discard.hidden = true;
  workspace.inert = true;
  updateFooter();
  announce('변경 사항을 저장하고 있습니다…');
  try {
    const { content, savedCount } = await request('./api/supporters', {
      action: 'batch', changes, requestId: pendingSave.requestId,
    }, { signal: AbortSignal.timeout(30_000) });
    drafts.clear();
    pendingSave = undefined;
    publish(content);
    manager.refresh();
    announce(`${savedCount.toLocaleString('ko')}건을 저장했습니다.`);
  } catch (error) {
    if (error.status === 409) manager.refresh();
    announce(formatError(error));
  } finally {
    saving = false;
    workspace.inert = false;
    updateFooter();
    if (dialog.open) saveStatus.focus({ preventScroll: true });
  }
});
