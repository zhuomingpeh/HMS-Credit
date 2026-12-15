import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const records = new Map();
const tx = { intakeMetric: { upsert: async ({where, create, update}) => {
  if (records.has(where.key)) records.get(where.key).count += update.count.increment;
  else records.set(where.key, {...create, count: 1});
} } };
const context = { exports: {}, Date, process: {env:{VERCEL_ENV:'production',SINGPASS_ENV:'production'}}, console,
  require: key => key === 'server-only' ? {} : {prisma:tx} };
vm.runInNewContext(ts.transpileModule(readFileSync('src/lib/intakeMetrics.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText, context);
const api = context.exports;
assert.equal(api.intakeEnvironment('manual'),'production');
context.process.env.SINGPASS_ENV='staging'; assert.equal(api.intakeEnvironment('myinfo'),'staging');
context.process.env.VERCEL_ENV='preview'; assert.equal(api.intakeEnvironment('manual'),'preview');
context.process.env.VERCEL_ENV='production'; context.process.env.SINGPASS_ENV='production';
const metric = {channel:'myinfo',event:'submitted_new',placement:'calculator'};
await api.incrementIntakeMetric(tx,metric,new Date('2026-12-15T15:59:59Z'));
await api.incrementIntakeMetric(tx,metric,new Date('2026-12-15T15:59:59Z'));
await api.incrementIntakeMetric(tx,{...metric,event:'submitted_repeat'},new Date('2026-12-15T16:00:00Z'));
assert.equal(records.get('2026-12-15:myinfo:submitted_new:production:calculator').count,2);
assert.equal(records.get('2026-12-16:myinfo:submitted_repeat:production:calculator').count,1);
assert.equal(api.intakePlacement('https://example.test/?email=secret'),'application');
for (const row of records.values()) assert.deepEqual(Object.keys(row).sort(),['channel','count','day','environment','event','key','placement']);
await api.incrementIntakeMetric(tx,{channel:'manual',event:'submitted_new',placement:'home',environment:'development'});
assert.ok([...records.values()].some(row=>row.environment==='development'));
console.log('PASS: Singapore day boundaries, atomic increments, new/repeat separation, environment isolation and fixed non-PII dimensions.');
