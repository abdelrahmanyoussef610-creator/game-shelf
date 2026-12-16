#!/usr/bin/env node
/* Fail when updates.html is not what updates.json says.
 * This is the guard against a change that ships with no entry: run it before a
 * push (and in CI). Exit 1 means the page on disk is stale or hand-edited. */
import { readFileSync, existsSync } from 'node:fs';
import { render, DATA_PATH, PAGE_PATH } from './build-updates.mjs';

const data = JSON.parse(readFileSync(DATA_PATH, 'utf8'));
const { html } = render(data);
if (!existsSync(PAGE_PATH)) {
  console.error('updates.html is missing; run: node scripts/build-updates.mjs');
  process.exit(1);
}
const onDisk = readFileSync(PAGE_PATH, 'utf8');
if (onDisk !== html) {
  console.error('updates.html does not match updates.json.');
  console.error('Either the page was edited by hand, or an entry is missing from updates.json.');
  console.error('Fix it with: node scripts/build-updates.mjs');
  process.exit(1);
}
const newest = data.entries.map((e) => e.date).sort().pop();
console.log(`updates page matches updates.json (${data.entries.length} entries, newest ${newest})`);
