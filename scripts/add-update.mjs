#!/usr/bin/env node
/* Record one release and rebuild the page, in one step.
 *
 *   node scripts/add-update.mjs --ar "نص عربي" --en "English text" [--date YYYY-MM-DD]
 *
 * Run this in the same step that ships a change, then commit both files. The
 * date defaults to today in Cairo time, which is the timezone the page states. */
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { DATA_PATH } from './build-updates.mjs';

const args = process.argv.slice(2);
function opt(name) {
  const i = args.indexOf('--' + name);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : '';
}
const ar = opt('ar');
const en = opt('en');
if (!ar || !en) {
  console.error('usage: node scripts/add-update.mjs --ar "..." --en "..." [--date YYYY-MM-DD]');
  process.exit(2);
}
function cairoToday() {
  const now = new Date();
  const tz = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' });
  return tz.format(now);
}
const date = opt('date') || cairoToday();
if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
  console.error('date must be YYYY-MM-DD');
  process.exit(2);
}

const data = JSON.parse(readFileSync(DATA_PATH, 'utf8'));
if (data.entries.some((e) => e.ar === ar && e.en === en)) {
  console.log('that entry is already recorded; nothing added');
} else {
  data.entries.push({ date, ar, en });
  data.entries.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  writeFileSync(DATA_PATH, JSON.stringify(data, null, 2) + '\n');
  console.log(`recorded ${date}`);
}
execFileSync(process.execPath, ['scripts/build-updates.mjs'], { stdio: 'inherit' });
