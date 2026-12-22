// Adds this project's hooks and status line to Claude Code's settings.json, or removes them.
//   node mac/setup.mjs                 dry run: prints what would be added, writes nothing
//   node mac/setup.mjs --apply         backs up the file, then adds what is missing
//   node mac/setup.mjs --remove        dry run of the removal; add --apply to do it
//   --file=PATH            another settings file (or env CLAUDE_SETTINGS_FILE)
//   --replace-statusline   replace a different status line that is already there
//   --keep-statusline      keep it and add only the hooks (the watch then gets no usage)
// Never prints anything else that is in the file.
import {
  chmodSync, closeSync, copyFileSync, constants, fsyncSync, mkdirSync, openSync, readFileSync,
  realpathSync, renameSync, rmSync, statSync, writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const script = (name) => fileURLToPath(new URL(name, import.meta.url))
// The status line runs in a shell, so a path with special characters needs quotes.
const quote = (text) => (/^[\w./-]+$/.test(text) ? text : `'${text.replaceAll("'", "'\\''")}'`)

const HOOK = { type: 'command', command: 'node', args: [script('hook.mjs')], timeout: 5 }
const STATUS = { type: 'command', command: `node ${quote(script('statusline.mjs'))}` }
const EVENTS = {
  UserPromptSubmit: undefined,
  PreToolUse: 'AskUserQuestion',
  PostToolBatch: undefined,
  Notification: undefined,
  Stop: undefined,
  StopFailure: undefined,
  Interrupt: undefined,
  SessionEnd: undefined,
}

const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value)
const isOurHook = (h) => isObject(h) && h.type === 'command' &&
  (h.command === HOOK.command && Array.isArray(h.args) && h.args.length === 1 && h.args[0] === HOOK.args[0])
const isOurStatus = (s) => isObject(s) && s.type === 'command' && s.command === STATUS.command
const sameMatcher = (a, b) => (a === '*' ? '' : a ?? '') === (b ?? '')

function check(settings) {
  if (!isObject(settings)) throw new Error('File không phải một object JSON. Không sửa gì.')
  if (settings.hooks === undefined) return
  const ok = isObject(settings.hooks) && Object.values(settings.hooks).every((groups) =>
    Array.isArray(groups) && groups.every((g) => isObject(g) && Array.isArray(g.hooks)))
  if (!ok) throw new Error('Phần "hooks" có cấu trúc lạ. Không sửa gì.')
}

// Both change `settings` in place and return only this project's part, for printing.
export function add(settings, { replace = false, keep = false } = {}) {
  check(settings)
  const changes = {}
  if (!isOurStatus(settings.statusLine)) {
    if (settings.statusLine === undefined || replace) changes.statusLine = settings.statusLine = { ...STATUS }
    else if (!keep) {
      throw new Error('Đã có status line khác. Chọn --replace-statusline (thay) hoặc --keep-statusline (chỉ thêm hook).')
    }
  }
  for (const [event, matcher] of Object.entries(EVENTS)) {
    const groups = settings.hooks?.[event] ?? []
    if (groups.some((g) => sameMatcher(g.matcher, matcher) && g.hooks.some(isOurHook))) continue
    const group = { ...(matcher && { matcher }), hooks: [{ ...HOOK }] }
    settings.hooks ??= {}
    settings.hooks[event] = [...groups, group]
    changes.hooks ??= {}
    changes.hooks[event] = [group]
  }
  return changes
}

export function remove(settings) {
  check(settings)
  const changes = {}
  if (isOurStatus(settings.statusLine)) {
    changes.statusLine = settings.statusLine
    delete settings.statusLine
  }
  for (const [event, groups] of Object.entries(settings.hooks ?? {})) {
    const ours = groups.filter((g) => g.hooks.some(isOurHook))
    if (!ours.length) continue
    changes.hooks ??= {}
    changes.hooks[event] = ours.map((g) => ({ ...(g.matcher !== undefined && { matcher: g.matcher }), hooks: g.hooks.filter(isOurHook) }))
    for (const g of ours) g.hooks = g.hooks.filter((h) => !isOurHook(h))
    // Drop only what became empty because of us.
    settings.hooks[event] = groups.filter((g) => !ours.includes(g) || g.hooks.length)
    if (!settings.hooks[event].length) delete settings.hooks[event]
  }
  if (changes.hooks && !Object.keys(settings.hooks).length) delete settings.hooks
  return changes
}

function readText(file) {
  try {
    return readFileSync(file, 'utf8')
  } catch (err) {
    if (err.code === 'ENOENT') return null
    throw err
  }
}

function writeAtomic(target, text, before) {
  mkdirSync(path.dirname(target), { recursive: true, mode: 0o700 })
  const mode = before === null ? 0o600 : statSync(target).mode & 0o7777
  const tmp = `${target}.${process.pid}.tmp`
  try {
    const fd = openSync(tmp, 'wx', 0o600)
    try {
      writeFileSync(fd, text)
      fsyncSync(fd)
    } finally {
      closeSync(fd)
    }
    chmodSync(tmp, mode)
    if (readText(target) !== before) throw new Error('File vừa bị chương trình khác sửa. Hãy chạy lại.')
    renameSync(tmp, target)
  } finally {
    rmSync(tmp, { force: true })
  }
}

function main() {
  const flag = { type: 'boolean', default: false }
  const { values } = parseArgs({
    options: {
      apply: flag, remove: flag, 'replace-statusline': flag, 'keep-statusline': flag, file: { type: 'string' },
    },
  })
  const file = path.resolve(values.file || process.env.CLAUDE_SETTINGS_FILE ||
    path.join(process.env.CLAUDE_CONFIG_DIR || path.join(homedir(), '.claude'), 'settings.json'))
  const before = readText(file)
  let settings
  try {
    settings = before === null ? {} : JSON.parse(before)
  } catch {
    // The parser's own message can quote the file, so it is not shown.
    throw new Error('File không phải JSON hợp lệ. Không sửa gì.')
  }
  const changes = values.remove
    ? remove(settings)
    : add(settings, { replace: values['replace-statusline'], keep: values['keep-statusline'] })

  console.log(`File: ${file}`)
  if (!Object.keys(changes).length) return console.log('Không có gì để thay đổi.')
  console.log(`${values.remove ? 'Gỡ' : 'Thêm'}:\n${JSON.stringify(changes, null, 2)}`)
  if (!values.apply) return console.log('Chạy thử, chưa ghi gì. Thêm --apply để ghi.')

  if (before !== null) {
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').replace('Z', '')
    const backup = `${file}.backup-${stamp}`
    copyFileSync(file, backup, constants.COPYFILE_EXCL)
    chmodSync(backup, statSync(file).mode & 0o7777)
    console.log(`Bản sao lưu: ${backup}`)
  }
  const indent = before?.match(/^\{\r?\n([ \t]+)"/)?.[1] ?? 2
  const text = JSON.stringify(settings, null, indent) + (before === null || before.endsWith('\n') ? '\n' : '')
  // Write through a symlink (dotfiles) instead of replacing it.
  writeAtomic(before === null ? file : realpathSync(file), text, before)
  console.log('Đã ghi. Mở phiên Claude Code mới để áp dụng.')
}

if (import.meta.main) {
  try {
    main()
  } catch (err) {
    console.error(err.message)
    process.exitCode = 1
  }
}
