import 'dotenv/config';
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { databaseConfig } from './database-config.mjs';

const db = new pg.Client(databaseConfig);
try {
  await db.connect();
  if (process.argv.includes('--apply')) {
    await db.query(readFileSync(new URL('./week-one-schema.sql', import.meta.url), 'utf8'));
    console.log('Additive week-one schema applied. Existing records preserved.');
  }
  const result = await db.query(`SELECT table_name, column_name FROM information_schema.columns WHERE table_schema='public'
    AND ((table_name IN ('Lead','Applicant') AND column_name IN ('sourceEnvironment','firstContactAttemptAt','firstContactAt','lastSubmittedAt')) OR table_name='IntakeMetric') ORDER BY table_name,column_name`);
  console.log(JSON.stringify(result.rows));
  const rls = await db.query(`SELECT relrowsecurity FROM pg_class WHERE oid='public."IntakeMetric"'::regclass`);
  if (!rls.rows[0]?.relrowsecurity) throw new Error('Aggregate table RLS must be enabled');
  console.log('Verified aggregate-table RLS.');
} catch {
  console.error('Schema operation failed; inspect configuration and database availability without logging credentials.');
  process.exitCode = 1;
} finally { await db.end(); }
