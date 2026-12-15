import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { databaseConfig } from './database-config.mjs';

// Exercise the deployed role, not the privileged migration owner. All writes roll back.
const db = new pg.Client(databaseConfig);
try {
  await db.connect();
  const { rows } = await db.query(`SELECT relrowsecurity FROM pg_class WHERE oid='public."IntakeMetric"'::regclass`);
  assert.equal(rows[0].relrowsecurity, true);
  for (const role of ['anon', 'authenticated']) {
    const result = await db.query(`SELECT has_table_privilege($1, 'public."IntakeMetric"', 'SELECT,INSERT,UPDATE,DELETE') AS allowed`, [role]);
    assert.equal(result.rows[0].allowed, false, `${role} must not access private metrics`);
  }
  await db.query('BEGIN');
  // Supabase's migration role is not a superuser. Temporary membership allows
  // the owner to test the real restricted role; ROLLBACK removes membership too.
  const membership = await db.query(`SELECT pg_has_role(current_user, 'hms_app', 'SET') AS allowed`);
  if (!membership.rows[0].allowed) await db.query('GRANT hms_app TO CURRENT_USER WITH SET TRUE');
  await db.query('SET LOCAL ROLE hms_app');
  await db.query(`SELECT "key" FROM "IntakeMetric" WHERE environment='production' LIMIT 1`);
  const key = `permission-check:${randomUUID()}`;
  const query = `INSERT INTO "IntakeMetric" ("key",day,channel,event,environment,placement,count)
    VALUES ($1,CURRENT_TIMESTAMP,'manual','submitted_new','development','application',1)
    ON CONFLICT ("key") DO UPDATE SET count="IntakeMetric".count+1 RETURNING count`;
  assert.equal((await db.query(query, [key])).rows[0].count, 1);
  assert.equal((await db.query(query, [key])).rows[0].count, 2);
  // Verify the new dashboard columns can also be read by the runtime role.
  await db.query(`SELECT "sourceEnvironment","firstContactAttemptAt","firstContactAt" FROM "Lead" LIMIT 0`);
  await db.query(`SELECT "lastSubmittedAt","firstContactAttemptAt","firstContactAt" FROM "Applicant" LIMIT 0`);
  await db.query('ROLLBACK');
  assert.equal((await db.query(`SELECT count(*)::int AS count FROM "IntakeMetric" WHERE "key"=$1`, [key])).rows[0].count, 0);
  console.log('PASS: runtime-role metric read/insert/upsert; dashboard columns; RLS enabled; public access denied; test writes rolled back.');
} catch (error) {
  await db.query('ROLLBACK').catch(() => {});
  console.error('Runtime database permission check failed:', error.code ?? error.name);
  process.exitCode = 1;
} finally { await db.end(); }
