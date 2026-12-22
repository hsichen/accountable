// Stop hook: when Claude finishes a turn, run npm run check:quick and send any failure back
// to fix. It blocks once: on the turn that follows a block, Claude may stop whatever happens.
import { execSync, spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const input = JSON.parse(readFileSync(0, 'utf8') || '{}')
if (input.stop_hook_active) process.exit(0)

// Nothing has changed since the last commit, so there's nothing new to check.
if (!execSync('git status --porcelain', { encoding: 'utf8' }).trim()) process.exit(0)

const run = spawnSync('npm', ['run', '--silent', 'check:quick'], {
  encoding: 'utf8',
  shell: process.platform === 'win32',
  env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' },
})
if (run.status === 0) process.exit(0)

// The end of the output is where the failures are, and it keeps what Claude reads short.
const lines = `${run.stdout}${run.stderr}`.trimEnd().split('\n')
const tail = lines.slice(-120).join('\n')
const reason = `npm run check:quick failed. Find the root cause and fix it, without weakening a rule or a test. The end of its output:\n\n${tail}`
console.log(JSON.stringify({ decision: 'block', reason }))
