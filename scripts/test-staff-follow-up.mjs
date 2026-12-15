import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { createElement } from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';

function load(path, modules = {}) {
  const source = ts.transpileModule(readFileSync(path, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const context = { exports: {}, Date, require: key => { if (!(key in modules)) throw Error(`Unexpected dependency: ${key}`); return modules[key]; } };
  vm.runInNewContext(source, context);
  return context.exports;
}
const helpers = load('src/lib/followUp.ts');
let rows, audits, paths, calls, authorized, auditFails, conflicts, race, refreshFails;
const id = 'cmstafftest0001';
const staff = 'staff@example.test';
function reset(status = 'NEW') {
  rows = Object.fromEntries(['lead', 'applicant'].map(kind => [kind, { id, status, firstContactAt: null, firstContactAttemptAt: null }]));
  audits = []; paths = []; calls = []; authorized = true; auditFails = false; conflicts = 0; race = null; refreshFails = false;
}
function matches(row, where) {
  return row && Object.entries(where).every(([key, value]) => value && typeof value === 'object' && 'not' in value ? row[key] !== value.not : row[key] === value);
}
const prisma = {
  async $transaction(fn, options) {
    calls.push('transaction');
    assert.equal(options.isolationLevel, 'Serializable');
    if (conflicts-- > 0) throw Object.assign(Error('conflict'), { code: 'P2034' });
    const before = structuredClone(rows), auditBefore = structuredClone(audits);
    const tx = Object.fromEntries(['lead', 'applicant'].map(kind => [kind, {
      async findUnique({ where, select }) {
        calls.push(`read:${kind}`);
        assert.deepEqual(Object.keys(select), ['status'], 'Do not read customer data');
        return rows[kind]?.id === where.id ? { status: rows[kind].status } : null;
      },
      async updateMany({ where, data }) {
        calls.push(`write:${kind}`);
        for (const field of ['firstContactAt', 'firstContactAttemptAt']) {
          if (field in data) assert.equal(where[field], null, 'First-set timestamps must use a database null predicate');
        }
        if (race) { Object.assign(rows[kind], race); race = null; }
        if (!matches(rows[kind], where)) return { count: 0 };
        Object.assign(rows[kind], data);
        return { count: 1 };
      },
    }]));
    tx.staffAudit = { async create({ data }) { if (auditFails) throw Error('private database detail'); audits.push(data); } };
    try { return await fn(tx); } catch (error) { rows = before; audits = auditBefore; throw error; }
  },
};
const { saveFollowUp } = load('src/app/staff/actions.ts', {
  '@/lib/followUp': helpers,
  '@/lib/prisma': { prisma },
  '@/lib/staff': { async requireStaff() { calls.push('auth'); if (!authorized) throw Error('LOGIN_REDIRECT'); return staff; } },
  'next/cache': { revalidatePath(path) { if (refreshFails) throw Error('cache unavailable'); paths.push(path); } },
});
function form(kind = 'lead', action = 'attempted', recordId = id) {
  const data = new FormData(); data.set('kind', kind); data.set('action', action); data.set('id', recordId); return data;
}
const run = (kind, action, recordId) => saveFollowUp({ outcome: 'idle', message: '' }, form(kind, action, recordId));

reset(); authorized = false;
await assert.rejects(run('lead', 'contacted'), /LOGIN_REDIRECT/);
assert.deepEqual(calls, ['auth']); assert.equal(audits.length, 0);
for (const data of [form('other'), form('lead', 'approved'), form('lead', 'attempted', ''), form('lead', 'attempted', '../x'), form('lead', 'attempted', 'x'.repeat(101))]) {
  reset(); const result = await saveFollowUp({}, data); assert.equal(result.outcome, 'error'); assert.deepEqual(calls, ['auth']);
}
for (const field of ['id', 'kind', 'action']) {
  reset(); const data = form(); data.append(field, data.get(field));
  assert.equal((await saveFollowUp({}, data)).outcome, 'error'); assert.deepEqual(calls, ['auth']);
  reset(); data.delete(field); assert.equal((await saveFollowUp({}, data)).outcome, 'error'); assert.deepEqual(calls, ['auth']);
}
reset(); const fileData = form(); fileData.set('id', new Blob(['invalid']), 'id.txt');
assert.equal((await saveFollowUp({}, fileData)).outcome, 'error'); assert.deepEqual(calls, ['auth']);

for (const kind of ['lead', 'applicant']) {
  reset(); rows[kind] = null;
  assert.equal((await run(kind, 'attempted')).outcome, 'error'); assert.equal(audits.length, 0); assert.equal(paths.length, 0);
  reset(kind === 'applicant' ? 'REVIEWED' : 'NEW');
  const previousStatus = rows[kind].status;
  const result = await run(kind, 'attempted');
  assert.equal(result.outcome, 'success'); assert.equal(rows[kind].status, previousStatus); assert.equal(rows[kind].firstContactAt, null);
  const firstAttempt = rows[kind].firstContactAttemptAt;
  assert(firstAttempt instanceof Date); assert.equal(calls[0], 'auth');
  assert.deepEqual(paths, [`/staff/${kind}/${id}`, '/staff']);
  assert.deepEqual(Object.keys(result).sort(), ['message', 'outcome', 'recordStatus']);
  assert.equal(audits[0].email, staff); assert.equal(audits[0].recordId, id);
  assert.equal(audits[0].action, `FOLLOW_UP_${kind.toUpperCase()}_ATTEMPTED`);
  await run(kind, 'attempted'); assert.equal(rows[kind].firstContactAttemptAt, firstAttempt); assert.equal(audits.length, 1);
  await run(kind, 'contacted'); const firstContact = rows[kind].firstContactAt;
  assert(firstContact instanceof Date); assert.equal(rows[kind].status, 'CONTACTED');
  await run(kind, 'contacted'); assert.equal(rows[kind].firstContactAt, firstContact); assert.equal(audits.length, 2);
  await run(kind, 'closed'); assert.equal(rows[kind].status, 'CLOSED');
  await run(kind, 'closed'); assert.equal(audits.length, 3);
  assert.equal((await run(kind, 'attempted')).outcome, 'error');
  assert.equal((await run(kind, 'contacted')).outcome, 'error');
  await run(kind, 'reopen'); assert.equal(rows[kind].status, 'NEW');
  assert.equal(rows[kind].firstContactAt, firstContact); assert.equal(rows[kind].firstContactAttemptAt, firstAttempt);
  await run(kind, 'reopen'); assert.equal(audits.length, 4);

  reset('CONTACTED'); await run(kind, 'closed'); await run(kind, 'reopen');
  assert.equal(rows[kind].firstContactAt, null); assert.equal(rows[kind].firstContactAttemptAt, null, 'No inferred historical timestamps');
  reset(); await run(kind, 'contacted'); assert.equal(rows[kind].firstContactAttemptAt, null, 'Contact and attempt are distinct events');
  reset(); auditFails = true; assert.equal((await run(kind, 'contacted')).outcome, 'error');
  assert.equal(rows[kind].status, 'NEW'); assert.equal(rows[kind].firstContactAt, null); assert.equal(paths.length, 0);
  reset(); const competingDate = new Date('2026-01-01T00:00:00Z'); race = { firstContactAttemptAt: competingDate };
  await run(kind, 'attempted'); assert.equal(rows[kind].firstContactAttemptAt, competingDate, 'Conditional write preserves competing first attempt');
  reset(); race = { firstContactAt: competingDate }; await run(kind, 'contacted'); assert.equal(rows[kind].firstContactAt, competingDate);
  reset(); conflicts = 2; assert.equal((await run(kind, 'contacted')).outcome, 'success'); assert.equal(audits.length, 1);
  reset(); conflicts = 3; assert.equal((await run(kind, 'contacted')).outcome, 'error'); assert.equal(audits.length, 0);
  reset(); refreshFails = true; const saved = await run(kind, 'contacted'); assert.equal(saved.outcome, 'success'); assert.match(saved.message, /Refresh/); assert.equal(audits.length, 1);
}
let uiState = { outcome: 'idle', message: '' }, pending = false;
const { default: FollowUpForm } = load('src/app/staff/FollowUpForm.tsx', {
  react: { useActionState: () => [uiState, '/mock-action', pending] },
  'react/jsx-runtime': jsxRuntime,
  './actions': { saveFollowUp },
  './module.css': {},
});
const render = (status = 'NEW') => renderToStaticMarkup(createElement(FollowUpForm, { id, kind: 'lead', status }));
let html = render();
for (const value of ['attempted', 'contacted', 'closed']) assert(html.includes(`value="${value}"`));
assert(!html.includes('value="reopen"'));
pending = true; html = render(); assert.equal((html.match(/disabled=""/g) ?? []).length, 3); assert(html.includes('Saving follow-up')); assert(html.includes('aria-busy="true"'));
pending = false; uiState = { outcome: 'error', message: 'Follow-up could not be saved. Please try again.' };
html = render(); assert(html.includes('role="status"')); assert(html.includes('Please try again.')); assert(html.includes('data-error="true"'));
uiState = { outcome: 'success', message: 'Follow-up saved.', recordStatus: 'CLOSED' };
html = render(); assert(html.includes('value="reopen"')); assert(!html.includes('value="contacted"'));
uiState = { outcome: 'idle', message: '' }; html = render('CLOSED'); assert(html.includes('value="reopen"'));
console.log('PASS: auth ordering, validation, missing records, both models, distinct first-set timestamps, repeat/racing writes, close/reopen, atomic audit rollback, conflict retry, safe results, revalidation and form pending/error/closed states.');
