import * as hmUI from '@zos/ui'
import { launchApp } from '@zos/router'
import { Time } from '@zos/sensor'
import { px } from '@zos/utils'
import { solarToLunar } from '../utils/lunar'
import {
  BAR_LEVELS, DATE, EDIT_ROW, EDIT_THEME, LUNAR, LUNAR_APP, PROMPT_DATE, PROMPT_STATUS, ROWS,
  SHORTCUTS, SMALL, STAT, STATS, STATUS_ICONS, THEMES, TIME, TIP,
} from '../utils/layout'

const range = (n, path) => Array.from({ length: n }, (_, i) => path(i))
const perLanguage = (key, value) => ({ [`${key}_en`]: value, [`${key}_sc`]: value, [`${key}_tc`]: value })

let theme = THEMES[0].name
const img = (name) => `${theme}/${name}.png`
const digits = (set) => range(10, (i) => img(`${set}/${i}`))

function image(x, y, src, show_level) {
  return hmUI.createWidget(hmUI.widget.IMG, { x: px(x), y: px(y), src, show_level })
}

// An extra that fails on some firmware must never take the clock down with it.
function optional(draw) {
  try {
    return draw()
  } catch (e) {
    console.log('skipped', e && e.message)
  }
}

// One choice on the long-press edit screen. Returns the chosen entry.
function choice({ editId, x, y, w, h, first }, options, preview, frame) {
  const fallback = options.find((o) => o.id === first) || options[0]
  const id = optional(() => {
    const group = hmUI.createWidget(hmUI.widget.WATCHFACE_EDIT_GROUP, {
      edit_id: editId,
      x: px(x),
      y: px(y),
      w: px(w),
      h: px(h),
      select_image: `edit/${frame}_on.png`,
      un_select_image: `edit/${frame}_off.png`,
      default_type: fallback.id,
      optional_types: options.map((o) => ({ type: o.id, preview: preview(o), ...perLanguage('title', o.title) })),
      count: options.length,
      tips_BG: 'edit/tip.png',
      tips_x: px((w - TIP.w) / 2),
      tips_y: px(-TIP.h - 2),
      tips_width: px(TIP.w),
      tips_margin: px(6),
    })
    return group.getProperty(hmUI.prop.CURRENT_TYPE)
  })
  return options.find((o) => o.id === id) || fallback
}

// Time and date use system-driven widgets, so they stay correct in
// Always On Display without any JS running.
function drawClock(set, show_level) {
  const time = digits(set)
  hmUI.createWidget(hmUI.widget.IMG_TIME, {
    hour_zero: 1,
    hour_startX: px(TIME.hourX),
    hour_startY: px(TIME.y),
    hour_array: time,
    hour_space: 0,
    minute_zero: 1,
    minute_startX: px(TIME.minuteX),
    minute_startY: px(TIME.y),
    minute_array: time,
    minute_space: 0,
    show_level,
  })
  image(TIME.colonX, TIME.y, img(`${set}/colon`), show_level)
}

function drawDate(show_level) {
  const font = digits('small')
  hmUI.createWidget(hmUI.widget.IMG_WEEK, {
    x: px(DATE.weekX),
    y: px(DATE.y),
    ...perLanguage('week', range(7, (i) => img(`week/${i + 1}`))),
    show_level,
  })
  const part = (name, x) => ({
    [`${name}_startX`]: px(x),
    [`${name}_startY`]: px(DATE.y),
    [`${name}_align`]: hmUI.align.LEFT,
    [`${name}_space`]: 0,
    [`${name}_zero`]: 1,
    [`${name}_follow`]: 0,
    [`${name}_en_array`]: font,
    [`${name}_sc_array`]: font,
    [`${name}_tc_array`]: font,
  })
  hmUI.createWidget(hmUI.widget.IMG_DATE, {
    ...part('day', DATE.dayX),
    ...part('month', DATE.monthX),
    show_level,
  })
  image(DATE.slashX, DATE.y, img('small/slash'), show_level)
}

function drawStat({ data, label, unit, bar }, y, show_level) {
  const type = hmUI.data_type[data]
  image(STAT.labelX, y, img(`label/${label}`), show_level)
  hmUI.createWidget(hmUI.widget.TEXT_IMG, {
    x: px(STAT.valueX),
    y: px(y),
    type,
    font_array: digits('small'),
    h_space: 0,
    align_h: hmUI.align.LEFT,
    invalid_image: img('small/none'),
    dot_image: img('small/dot'),
    negative_image: img('small/minus'),
    ...(unit && perLanguage('unit', img(`unit/${label}`))),
    show_level,
  })
  if (bar) {
    hmUI.createWidget(hmUI.widget.IMG_LEVEL, {
      x: px(STAT.barX),
      y: px(y),
      image_array: range(BAR_LEVELS, (i) => img(`bar/${i}`)),
      image_length: BAR_LEVELS,
      type,
      show_level,
    })
  }
  // Tapping the row opens the matching system app.
  hmUI.createWidget(hmUI.widget.IMG_CLICK, {
    x: px(EDIT_ROW.x), y: px(y), w: px(EDIT_ROW.w), h: px(EDIT_ROW.h), src: 'tap/row.png', type,
  })
}

function drawTap({ appId, url, x, y, w, h }, src, show_level) {
  hmUI.createWidget(hmUI.widget.BUTTON, {
    x: px(x), y: px(y), w: px(w), h: px(h),
    normal_src: src,
    press_src: src,
    click_func: () => launchApp({ appId, url }),
    show_level,
  })
}

// Returns a function that redraws the lunar date for the current day.
function drawLunar(show_level) {
  const digit = (x) => image(x, LUNAR.y, img('small/0'), show_level)
  image(LUNAR.labelX, LUNAR.y, img('label/lunar'), show_level)
  image(LUNAR.slashX, LUNAR.y, img('small/slash'), show_level)
  const cells = [LUNAR.dayX, LUNAR.dayX + SMALL.w, LUNAR.monthX, LUNAR.monthX + SMALL.w].map(digit)
  const leapMark = image(LUNAR.leapX, LUNAR.y, img('label/leap'), show_level)

  return (time) => {
    const { day, month, leap } = solarToLunar(time.getDate(), time.getMonth(), time.getFullYear())
    const text = String(day).padStart(2, '0') + String(month).padStart(2, '0')
    cells.forEach((cell, i) => cell.setProperty(hmUI.prop.SRC, img(`small/${text[i]}`)))
    leapMark.setProperty(hmUI.prop.VISIBLE, leap)
  }
}

WatchFace({
  build() {
    const { ONLY_NORMAL, ONAL_AOD } = hmUI.show_level

    theme = choice(EDIT_THEME, THEMES, (t) => `edit/theme_${t.name}.png`, 'theme').name
    const rows = ROWS.map((row) => ({
      y: row.y,
      stat: choice({ ...EDIT_ROW, ...row }, STATS, (s) => `edit/stat_${s.label}.png`, 'row'),
    }))

    drawClock('big', ONLY_NORMAL)
    drawDate(ONLY_NORMAL)
    drawClock('aod', ONAL_AOD)
    drawDate(ONAL_AOD)

    image(PROMPT_DATE.x, PROMPT_DATE.y, img('label/prompt_date'), ONLY_NORMAL)
    image(PROMPT_STATUS.x, PROMPT_STATUS.y, img('label/prompt_status'), ONLY_NORMAL)

    const updateLunar = drawLunar(ONLY_NORMAL)
    const time = new Time()
    updateLunar(time)
    time.onPerDay(() => updateLunar(time))
    hmUI.createWidget(hmUI.widget.WIDGET_DELEGATE, {
      resume_call: () => updateLunar(time),
    })

    rows.forEach(({ stat, y }) => optional(() => drawStat(stat, y, ONLY_NORMAL)))
    STATUS_ICONS.forEach(({ type, text, x, y }) => optional(() =>
      hmUI.createWidget(hmUI.widget.IMG_STATUS, {
        x: px(x), y: px(y), type: hmUI.system_status[type], src: img(`status/${text.replace('!', '')}`), show_level: ONLY_NORMAL,
      })))
    optional(() => drawTap(LUNAR_APP, 'tap/lunar.png', ONLY_NORMAL))
    SHORTCUTS.forEach((s) => optional(() => {
      image(s.x, s.textY, img(`shortcut/${s.appId}`), ONLY_NORMAL)
      drawTap(s, `tap/${s.appId}.png`, ONLY_NORMAL)
    }))
  },
})
