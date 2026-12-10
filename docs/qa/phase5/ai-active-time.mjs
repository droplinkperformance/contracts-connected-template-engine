#!/usr/bin/env node
// AI active time from Claude Code session files (JSONL), for the time accounting in PRODUCT.md.
//
// Usage: node docs/qa/phase5/ai-active-time.mjs <dir-or-file.jsonl> [more dirs or files...]
//
// Read-only. Prints timestamps, counts and totals only; never message content.
//
// Method
// - Every line with a `timestamp` is an event. Files are processed one by one (one file = one session).
// - A turn starts at a prompt written by the person: a `user` event that is not meta, not a sidechain
//   (subagent) event and not a tool result.
// - Active time = the sum of the gaps between consecutive events inside a turn. The gap that ends at a
//   prompt (the time the person took to read and write) is left out.
// - The logs cannot tell a long build from waiting for an approval, so a single gap is capped, and the
//   total is given with two caps: 2 minutes and 10 minutes.
// - Elapsed = last event minus first event of the session. Gaps of 30 minutes or more are listed as
//   candidate pauses so they can be checked by hand.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';

const CAPS_MIN = [2, 10];
const PAUSE_MIN = 30;

export function isPersonPrompt(event) {
  if (event.type !== 'user' || event.isMeta || event.isSidechain) return false;
  const content = event.message?.content;
  if (typeof content === 'string') return true;
  if (!Array.isArray(content)) return false;
  return !content.some((part) => part?.type === 'tool_result');
}

export function analyse(events) {
  const sorted = events
    .filter((e) => typeof e.timestamp === 'string' && !Number.isNaN(Date.parse(e.timestamp)))
    .map((e) => ({ at: Date.parse(e.timestamp), prompt: isPersonPrompt(e), type: e.type ?? 'unknown' }))
    .sort((a, b) => a.at - b.at);
  const active = Object.fromEntries(CAPS_MIN.map((cap) => [cap, 0]));
  const pauses = [];
  const types = {};
  let prompts = 0;
  let inTurn = false;
  for (let i = 0; i < sorted.length; i += 1) {
    const event = sorted[i];
    types[event.type] = (types[event.type] ?? 0) + 1;
    if (event.prompt) prompts += 1;
    if (i > 0) {
      const gap = event.at - sorted[i - 1].at;
      if (gap >= PAUSE_MIN * 60_000) pauses.push({ from: sorted[i - 1].at, to: event.at, beforePrompt: event.prompt });
      // The gap before a prompt is the person's time; gaps before the first prompt belong to no turn.
      if (inTurn && !event.prompt) for (const cap of CAPS_MIN) active[cap] += Math.min(gap, cap * 60_000);
    }
    if (event.prompt) inTurn = true;
  }
  return {
    events: sorted.length,
    prompts,
    types,
    first: sorted[0]?.at ?? null,
    last: sorted.at(-1)?.at ?? null,
    active,
    pauses,
  };
}

const hm = (ms) => {
  const minutes = Math.round(ms / 60_000);
  return `${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, '0')}`;
};
const iso = (ms) => (ms === null ? '-' : new Date(ms).toISOString());

function listFiles(target) {
  if (statSync(target).isFile()) return target.endsWith('.jsonl') ? [target] : [];
  return readdirSync(target, { withFileTypes: true })
    .flatMap((entry) => (entry.isDirectory() ? listFiles(join(target, entry.name)) : [join(target, entry.name)]))
    .filter((file) => file.endsWith('.jsonl'));
}

function readEvents(file) {
  const events = [];
  let unreadable = 0;
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    try {
      events.push(JSON.parse(line));
    } catch {
      unreadable += 1;
    }
  }
  return { events, unreadable };
}

function main(targets) {
  if (targets.length === 0) {
    console.error('Usage: node ai-active-time.mjs <dir-or-file.jsonl> [...]');
    process.exit(2);
  }
  const files = targets.flatMap(listFiles).sort();
  if (files.length === 0) {
    console.error('No .jsonl session files found.');
    process.exit(1);
  }
  const sessions = files
    .map((file) => {
      const { events, unreadable } = readEvents(file);
      return { file: basename(file), unreadable, ...analyse(events) };
    })
    .filter((s) => s.first !== null)
    .sort((a, b) => a.first - b.first);

  const total = Object.fromEntries(CAPS_MIN.map((cap) => [cap, 0]));
  let elapsed = 0;
  for (const s of sessions) {
    console.log(`\n${s.file}`);
    console.log(`  first ${iso(s.first)}  last ${iso(s.last)}  elapsed ${hm(s.last - s.first)}`);
    console.log(`  events ${s.events}  prompts ${s.prompts}  unreadable lines ${s.unreadable}`);
    console.log(`  event types ${JSON.stringify(s.types)}`);
    for (const cap of CAPS_MIN) console.log(`  AI active, ${cap}-minute cap: ${hm(s.active[cap])}`);
    for (const p of s.pauses)
      console.log(
        `  gap >= ${PAUSE_MIN} min: ${iso(p.from)} -> ${iso(p.to)} (${hm(p.to - p.from)})` +
          (p.beforePrompt ? ' before a prompt' : ' inside a turn'),
      );
    for (const cap of CAPS_MIN) total[cap] += s.active[cap];
    elapsed += s.last - s.first;
  }
  const first = Math.min(...sessions.map((s) => s.first));
  const last = Math.max(...sessions.map((s) => s.last));
  console.log(`\nSessions: ${sessions.length}`);
  console.log(`First event ${iso(first)}  last event ${iso(last)}  wall clock ${hm(last - first)}`);
  console.log(`Sum of session elapsed times: ${hm(elapsed)} (sessions may overlap or leave gaps)`);
  for (const cap of CAPS_MIN) console.log(`AI active time, ${cap}-minute cap: ${hm(total[cap])}`);
}

if (process.argv[1] && import.meta.url.endsWith(basename(process.argv[1]))) main(process.argv.slice(2));
