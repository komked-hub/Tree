import { createSupporterManager } from './manage-supporters.js';

const byId = id => document.getElementById(id);
const opener = byId('account-open');
const dialog = byId('account-dialog');
const title = byId('account-title');
const credentials = byId('credentials-form');
const supporterForm = byId('supporter-form');
const feedback = byId('account-feedback');
const password = byId('account-password');
const setupFields = byId('account-setup-fields');
const loginMode = byId('account-login-mode');
const signupMode = byId('account-signup-mode');
const credentialSubmit = byId('credentials-submit');
const supporterSubmit = byId('supporter-submit');
const logout = byId('account-logout');
const supporterRoster = byId('supporter-roster');
const manageMode = byId('supporter-manage-mode');
const addMode = byId('supporter-add-mode');
const management = byId('supporter-management');
let user = null;
let mode = 'login';
let adminMode = 'manage';
let pendingDonation;

async function request(path, data, { signal } = {}) {
  const response = await fetch(path, data ? {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal,
  } : { signal });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

const publish = content => document.dispatchEvent(new CustomEvent('supporters-updated', { detail: content }));
const manager = createSupporterManager({ request, publish, formatError });
const currentRoster = () => new URLSearchParams(location.search).get('list') === 'camp' ? 'camp' : 'regular';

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
}

function formatError(error) {
  return error instanceof SyntaxError || error instanceof TypeError || !error.message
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
  openAccountPanel({ openDialog: true });
});
dialog.addEventListener('close', () => {
  credentials.reset();
  manager.close();
  if (!user) setMode('login');
  opener.focus({ preventScroll: true });
});
window.addEventListener('popstate', () => {
  if (dialog.open) dialog.close();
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
    if (!user?.isAdmin || manager.busy || supporterSubmit.disabled || next === adminMode) return;
    adminMode = next;
    feedback.textContent = '';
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
    feedback.textContent = completedMode === 'signup' ? '회원가입이 완료되었습니다.'
      : completedMode === 'setup' ? '관리자 계정 설정을 완료했습니다.' : '로그인했습니다.';
  } catch (error) {
    feedback.textContent = formatError(error);
  } finally {
    credentialSubmit.disabled = false;
  }
});

logout.addEventListener('click', async () => {
  if (logout.disabled || supporterSubmit.disabled || manager.busy) return;
  logout.disabled = true;
  try {
    user = (await request('./api/account', { action: 'logout' })).user;
    manager.close();
    supporterForm.reset();
    pendingDonation = undefined;
    renderAccount();
    feedback.textContent = '로그아웃했습니다.';
    focusPanel();
  } catch (error) {
    feedback.textContent = formatError(error);
  } finally {
    logout.disabled = false;
  }
});

supporterForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (supporterSubmit.disabled || logout.disabled || !user?.isAdmin) return;
  const entry = Object.fromEntries(new FormData(supporterForm));
  entry.amount = Number(entry.amount);
  const fields = JSON.stringify(entry);
  if (!pendingDonation || pendingDonation.fields !== fields) {
    pendingDonation = { fields, requestId: crypto.randomUUID() };
  }
  supporterSubmit.disabled = true;
  feedback.textContent = '저장 중입니다…';
  try {
    const { content } = await request('./api/supporters', { ...entry, requestId: pendingDonation.requestId });
    publish(content);
    supporterForm.elements.namedItem('name').value = '';
    supporterForm.elements.namedItem('amount').value = '';
    pendingDonation = undefined;
    feedback.textContent = `${entry.name} 님을 명단에 저장했습니다.`;
    focusPanel();
  } catch (error) {
    feedback.textContent = formatError(error);
  } finally {
    supporterSubmit.disabled = false;
  }
});
