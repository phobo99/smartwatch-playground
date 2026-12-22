// The fixed list of things the watch may do on the Mac. Each one is a set of fixed
// argument lists run without a shell; nothing from the request goes into them.
import { execFile } from 'node:child_process'
import { CONTROLS } from '../utils/shared.js'

const as = (...lines) => ['osascript', ...lines.flatMap((l) => ['-e', l])]
const jxa = (source) => ['osascript', '-l', 'JavaScript', '-e', source]
const STEP = 6 // about one volume key press

const volume = (delta) => as(
  `set v to (output volume of (get volume settings)) + (${delta})`,
  'if v > 100 then set v to 100',
  'if v < 0 then set v to 0',
  'set volume output volume v',
)

// Posting a key press needs Accessibility; without it macOS drops it silently, so check first.
const MEDIA_KEY = `ObjC.import('Cocoa'); ObjC.import('ApplicationServices')
if (!$.AXIsProcessTrusted()) throw new Error('not allowed: Accessibility')
for (const down of [true, false]) {
  const e = $.NSEvent.otherEventWithTypeLocationModifierFlagsTimestampWindowNumberContextSubtypeData1Data2(
    14, $.NSMakePoint(0, 0), down ? 0xa00 : 0xb00, 0, 0, null, 8, (16 << 16) | ((down ? 0xa : 0xb) << 8), -1)
  $.CGEventPost(0, e.CGEvent)
}`

// macOS's own lock (login.framework); the fallback is the Ctrl+Cmd+Q shortcut.
const LOCK = `ObjC.import('Foundation')
if (!$.NSBundle.bundleWithPath('/System/Library/PrivateFrameworks/login.framework').load) throw new Error('no login.framework')
ObjC.bindFunction('SACLockScreenImmediate', ['int', []])
$.SACLockScreenImmediate()`
const LOCK_KEYS = as('tell application "System Events" to keystroke "q" using {control down, command down}')

// Each action: argument lists tried in order until one works.
export const ACTIONS = {
  lock: [jxa(LOCK), LOCK_KEYS],
  display_sleep: [['pmset', 'displaysleepnow']],
  mute: [as('set volume output muted true')],
  unmute: [as('set volume output muted false')],
  play_pause: [jxa(MEDIA_KEY)],
  volume_down: [volume(-STEP)],
  volume_up: [volume(STEP)],
}
const AUDIO = as('set s to get volume settings', 'return (output volume of s as text) & "," & (output muted of s as text)')

export function runFile([file, ...args]) {
  return new Promise((resolve, reject) => {
    execFile(file, args, { timeout: 10000 }, (err, stdout, stderr) => {
      if (err) reject(Object.assign(err, { stderr: String(stderr) }))
      else resolve(String(stdout))
    })
  })
}

const isPermission = (err) => /not allowed|1002|-1743|-1719|-25211|Accessibility/i.test(`${err.message} ${err.stderr || ''}`)

// "45,false" -> { volume: 45, muted: false }. Some outputs (HDMI) have no volume.
export function parseAudio(text) {
  const [v, m] = String(text).trim().split(',')
  const volume = /^\d+$/.test(v) ? Number(v) : null
  return { volume, muted: m === 'true' }
}

export function makeControl(run = runFile) {
  const audio = () => run(AUDIO).then(parseAudio, () => null)
  return {
    audio,
    // -> { result: 'done' | 'permission' | 'failed', audio }
    async perform(action) {
      if (!CONTROLS.includes(action) || !Object.hasOwn(ACTIONS, action)) return { result: 'unknown' }
      let result = 'failed'
      for (const argv of ACTIONS[action]) {
        try {
          await run(argv)
          result = 'done'
          break
        } catch (err) {
          if (isPermission(err)) result = 'permission'
        }
      }
      return { result, audio: await audio() }
    },
  }
}
