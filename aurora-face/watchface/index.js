import * as hmUI from '@zos/ui'
import { launchApp } from '@zos/router'
import { Time } from '@zos/sensor'
import { px } from '@zos/utils'
import { solarToLunar } from '../utils/lunar'
import {
  ACCENTS, BIG, CARD, COMPLICATIONS, DATE, EDIT_ACCENT, LUNAR, LUNAR_TAP, RING, RING_ICON, RING_LABEL,
  RING_TAP, RING_VALUE, RING_DIGIT, SLOTS, SMALL, STATUS, TIME, TIP, VALUE, lunarText,
} from '../utils/layout'

const range = (n, path) => Array.from({ length: n }, (_, i) => path(i))
const perLanguage = (key, value) => ({ [`${key}_en`]: value, [`${key}_sc`]: value, [`${key}_tc`]: value })
const digits = (set) => range(10, (i) => `${set}/${i}.png`)

let accent = ACCENTS[0].name
const own = (name) => `${accent}/${name}.png`
const ownSet = (name) => `${accent}/${name}`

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
      tips_y: px(-TIP.h - 4),
      tips_width: px(TIP.w),
      tips_margin: px(6),
    })
    return group.getProperty(hmUI.prop.CURRENT_TYPE)
  })
  return options.find((o) => o.id === id) || fallback
}

// Time and date are system widgets, so Always On Display needs no JS.
function drawClock(hours, minutes, colon, show_level) {
  hmUI.createWidget(hmUI.widget.IMG_TIME, {
    hour_zero: 1,
    hour_startX: px(TIME.hourX),
    hour_startY: px(TIME.y),
    hour_array: digits(hours),
    hour_space: 0,
    minute_zero: 1,
    minute_startX: px(TIME.minuteX),
    minute_startY: px(TIME.y),
    minute_array: digits(minutes),
    minute_space: 0,
    show_level,
  })
  image(TIME.colonX, TIME.y, colon, show_level)
}

function drawDate(week, set, show_level) {
  hmUI.createWidget(hmUI.widget.IMG_WEEK, {
    x: px(DATE.weekX),
    y: px(DATE.y),
    ...perLanguage('week', range(7, (i) => `${week}/${i + 1}.png`)),
    show_level,
  })
  const font = digits(set)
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
  hmUI.createWidget(hmUI.widget.IMG_DATE, { ...part('day', DATE.dayX), ...part('month', DATE.monthX), show_level })
  image(DATE.slashX, DATE.y, `${set}/slash.png`, show_level)
}

function drawCard(c, y, show_level) {
  const type = hmUI.data_type[c.data]
  image(CARD.x, y, 'card.png', show_level)
  image(CARD.x + CARD.iconX, y + (CARD.h - CARD.iconSize) / 2, own(`icon/${c.icon}`), show_level)
  hmUI.createWidget(hmUI.widget.TEXT_IMG, {
    x: px(CARD.x + CARD.valueX),
    y: px(y + CARD.valueY),
    w: px(CARD.w - CARD.valueX - 8),
    h: px(VALUE.h),
    type,
    font_array: digits('value'),
    h_space: 0,
    align_h: hmUI.align.LEFT,
    invalid_image: 'value/none.png',
    dot_image: `value/${c.dot || 'dot'}.png`,
    negative_image: 'value/minus.png',
    ...(c.unit && perLanguage('unit', `unit/${c.icon}.png`)),
    ...(c.unit === 'km' && perLanguage('imperial_unit', 'unit/mi.png')),
    show_level,
  })
  // Tapping the card opens the matching system app.
  hmUI.createWidget(hmUI.widget.IMG_CLICK, {
    x: px(CARD.x), y: px(y), w: px(CARD.w), h: px(CARD.h), src: 'tap/card.png', type,
  })
}

function drawRing(show_level) {
  image(RING.x, RING.y, 'ring/track.png', show_level)
  hmUI.createWidget(hmUI.widget.IMG_LEVEL, {
    x: px(RING.x),
    y: px(RING.y),
    image_array: range(RING.levels, (i) => own(`ring/${i}`)),
    image_length: RING.levels,
    type: hmUI.data_type.STEP,
    show_level,
  })
  image(RING_ICON.x, RING_ICON.y, own('icon/steps'), show_level)
  hmUI.createWidget(hmUI.widget.TEXT_IMG, {
    x: px(RING_VALUE.x),
    y: px(RING_VALUE.y),
    w: px(RING_VALUE.w),
    h: px(RING_DIGIT.h),
    type: hmUI.data_type.STEP,
    font_array: digits('ring'),
    h_space: 0,
    align_h: hmUI.align.CENTER_H,
    invalid_image: 'ring/none.png',
    show_level,
  })
  image(RING_LABEL.x, RING_LABEL.y, 'label/steps.png', show_level)
}

function drawTap({ name, appId, url, x, y, w, h }, show_level) {
  hmUI.createWidget(hmUI.widget.BUTTON, {
    x: px(x), y: px(y), w: px(w), h: px(h),
    normal_src: `tap/${name}.png`,
    press_src: `tap/${name}.png`,
    click_func: () => launchApp({ appId, url }),
    show_level,
  })
}

// Returns a function that redraws the moon and the lunar date for today.
function drawLunar(show_level) {
  const moon = image(LUNAR.moonX, LUNAR.moonY, 'moon/1.png', show_level)
  image(LUNAR.labelX, LUNAR.y, 'label/lunar.png', show_level)
  const text = optional(() => hmUI.createWidget(hmUI.widget.TEXT_IMG, {
    x: px(LUNAR.textX),
    y: px(LUNAR.y),
    w: px(LUNAR.textW),
    h: px(SMALL.h),
    text: '1.1',
    font_array: digits('small'),
    h_space: 0,
    align_h: hmUI.align.LEFT,
    dot_image: 'small/slash.png',
    ...perLanguage('unit', 'label/leap.png'),
    show_level,
  }))

  return (time) => {
    const lunar = solarToLunar(time.getDate(), time.getMonth(), time.getFullYear())
    moon.setProperty(hmUI.prop.SRC, `moon/${lunar.day}.png`)
    if (text) text.setProperty(hmUI.prop.TEXT, lunarText(lunar))
  }
}

WatchFace({
  build() {
    const { ONLY_NORMAL, ONAL_AOD } = hmUI.show_level

    accent = choice(EDIT_ACCENT, ACCENTS, (a) => `${a.name}/edit/time.png`, 'accent').name
    const slots = SLOTS.map((slot) => ({
      y: slot.y,
      item: choice({ ...CARD, ...slot }, COMPLICATIONS, (c) => own(`edit/${c.icon}`), 'card'),
    }))

    image(0, 0, own('glow'), ONLY_NORMAL)
    drawClock('big', ownSet('min'), 'big/colon.png', ONLY_NORMAL)
    drawDate(ownSet('week'), 'small', ONLY_NORMAL)
    drawClock('aod', ownSet('aod_min'), 'aod/colon.png', ONAL_AOD)
    drawDate('aod_week', 'aod_small', ONAL_AOD)

    const updateLunar = drawLunar(ONLY_NORMAL)
    const time = new Time()
    updateLunar(time)
    optional(() => time.onPerDay(() => updateLunar(time)))
    optional(() => hmUI.createWidget(hmUI.widget.WIDGET_DELEGATE, { resume_call: () => updateLunar(time) }))

    optional(() => drawRing(ONLY_NORMAL))
    slots.forEach(({ item, y }) => optional(() => drawCard(item, y, ONLY_NORMAL)))
    STATUS.forEach(({ type, name, x, y }) => optional(() => hmUI.createWidget(hmUI.widget.IMG_STATUS, {
      x: px(x), y: px(y), type: hmUI.system_status[type], src: `status/${name}.png`, show_level: ONLY_NORMAL,
    })))
    optional(() => drawTap(LUNAR_TAP, ONLY_NORMAL))
    optional(() => drawTap(RING_TAP, ONLY_NORMAL))
  },
})
