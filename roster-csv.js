const header = ['명단', '기록 번호', '이름', '후원 금액(원)', '원본 코드'];
const rosterLabels = { camp: '캠프', regular: '정기' };
const rosterCodes = { 캠프: 'camp', 정기: 'regular' };
const utf8 = new TextEncoder();

async function fingerprint(name, amount) {
  const bytes = await crypto.subtle.digest('SHA-256', utf8.encode(JSON.stringify([name, amount])));
  return [...new Uint8Array(bytes)].map(value => value.toString(16).padStart(2, '0')).join('');
}

function spreadsheetName(value) {
  return /^(?:'|\s*[=+@＝＋－＠-])/u.test(value) ? "'" + value : value;
}

function csvLine(fields) {
  return fields.map(value => '"' + String(value).replaceAll('"', '""') + '"').join(',');
}

export async function makeRosterCsv(roster, records) {
  const rows = await Promise.all(records.map(async ({ id, name, amount, version }) =>
    csvLine([rosterLabels[roster], id, spreadsheetName(name), amount ?? '', `${version}.${await fingerprint(name, amount)}`])));
  return '\uFEFF' + [csvLine(header), ...rows].join('\r\n') + '\r\n';
}

function csvRows(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  let closed = false;
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (quoted) {
      if (char !== '"') {
        field += char;
      } else if (text[index + 1] === '"') {
        field += '"';
        index++;
      } else {
        quoted = false;
        closed = true;
      }
      continue;
    }
    if (char === ',' || char === '\n' || char === '\r') {
      row.push(field);
      field = '';
      closed = false;
      if (char !== ',') {
        rows.push(row);
        row = [];
        if (char === '\r' && text[index + 1] === '\n') index++;
      }
    } else if (char === '"' && !field && !closed) {
      quoted = true;
    } else if (char === '"' || closed) {
      throw new Error(`CSV ${rows.length + 1}행의 따옴표를 확인해 주세요.`);
    } else {
      field += char;
    }
  }
  if (quoted) throw new Error(`CSV ${rows.length + 1}행의 따옴표가 닫히지 않았습니다.`);
  if (row.length || field || closed) rows.push([...row, field]);
  return rows;
}

export async function readRosterCsv(text) {
  const [columns, ...rows] = csvRows(text.replace(/^\uFEFF/u, ''));
  if (columns?.length !== header.length || !header.every((label, index) => label === columns[index])) {
    throw new Error('명단 관리에서 내려받은 CSV의 열 제목을 유지해 주세요.');
  }
  const seen = new Set();
  const changes = await Promise.all(rows.map(async (fields, index) => {
    if (fields.every(value => !value.trim())) return null;
    const line = index + 2;
    const [rosterLabel, rawId, rawName, rawAmount = '', code = ''] = fields.map(value => value.trim());
    const roster = rosterCodes[rosterLabel];
    const id = /^\d{1,6}$/u.test(rawId) ? Number(rawId) : 0;
    const name = (rawName?.startsWith("'") && spreadsheetName(rawName.slice(1)) === rawName
      ? rawName.slice(1) : rawName ?? '').trim().normalize('NFC');
    const numeric = rawAmount.replace(/^₩\s*/u, '');
    const amount = rawAmount === '' ? null : Number(numeric.replaceAll(',', ''));
    const token = /^([a-f0-9]{64})\.([a-f0-9]{64})$/u.exec(code);
    if (fields.length !== header.length || !Object.hasOwn(rosterCodes, rosterLabel) || !id || !token) {
      throw new Error(`CSV ${line}행의 명단, 기록 번호와 원본 코드를 확인해 주세요.`);
    }
    if (!name || name.length > 60 || /[\x00-\x1f\x7f]/u.test(name)) {
      throw new Error(`CSV ${line}행의 이름을 확인해 주세요.`);
    }
    if (amount !== null && (!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/u.test(numeric) ||
      !Number.isSafeInteger(amount) || amount > 1000000000000)) {
      throw new Error(`CSV ${line}행의 금액을 확인해 주세요.`);
    }
    const key = `${roster}:${id}`;
    if (seen.has(key)) throw new Error(`같은 후원자가 CSV ${line}행에 다시 나옵니다.`);
    seen.add(key);
    if (await fingerprint(name, amount) === token[2]) return null;
    return { roster, id, name, amount, version: token[1], line };
  }));
  return changes.filter(Boolean);
}
