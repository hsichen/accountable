// PreToolUse hook: refuses any change to .env, where the person's own keys go. They edit it
// themselves. .env.example holds no secrets, so it's left alone.
import { readFileSync } from 'node:fs'
import { basename } from 'node:path'

const input = JSON.parse(readFileSync(0, 'utf8') || '{}')
const tool = input.tool_input ?? {}

const isEnvFile = (path) =>
  /^\.env(\..+)?$/.test(basename(path)) && basename(path) !== '.env.example'
// A shell command can change a file in too many ways to tell apart, so any mention is refused.
const namesEnvFile = (command) =>
  /(^|[\s'"=<>|;&(/])\.env(?!\.example\b)(\.[\w.-]+)?(?=$|[\s'"<>|;&)])/.test(command)

const path = tool.file_path ?? tool.notebook_path
const refused =
  (typeof path === 'string' && isEnvFile(path)) ||
  (typeof tool.command === 'string' && namesEnvFile(tool.command))

if (refused) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason:
          ".env holds the person's own keys, and only they change it. Ask them to make the change themselves, and don't ask them to paste its values.",
      },
    }),
  )
}
