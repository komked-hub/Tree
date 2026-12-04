import assert from 'node:assert/strict';
import test from 'node:test';
import { makeRosterCsv, readRosterCsv } from '../roster-csv.js';

const version = 'a'.repeat(64);

test('CSV reimports changed fields and leaves unchanged rows out of the batch', async () => {
  const file = await makeRosterCsv('camp', [
    { id: 20, name: '한글, "기관"', amount: 50000, version },
    { id: 29, name: '미등록', amount: null, version },
  ]);
  assert(file.startsWith('\uFEFF'));
  assert.deepEqual(await readRosterCsv(file), []);
  const edited = file.replace('"한글, ""기관"""', '"변경, ""기관"""').replace('"50000"', '"₩120,000"');
  assert.deepEqual(await readRosterCsv(edited), [
    { roster: 'camp', id: 20, name: '변경, "기관"', amount: 120000, version, line: 2 },
  ]);
});

test('CSV protects spreadsheet text cells and rejects ambiguous input', async () => {
  const file = await makeRosterCsv('regular', [
    { id: 1, name: '=1+1', amount: null, version },
    { id: 2, name: "'작은나무", amount: 0, version },
  ]);
  assert(file.includes('"\'=1+1"'));
  assert(file.includes('"\'\'작은나무"'));
  assert.deepEqual(await readRosterCsv(file), []);
  await assert.rejects(readRosterCsv(file.replace('"0"', '"5,00"')), /금액/);
  await assert.rejects(readRosterCsv(file.replace('"후원 금액(원)"', '"금액"')), /열 제목/);
  await assert.rejects(readRosterCsv(file + file.split('\r\n')[1] + '\r\n'), /같은 후원자/);
});
