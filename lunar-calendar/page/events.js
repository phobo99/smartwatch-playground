import { createWidget, setStatusBarVisible, text_style, widget } from '@zos/ui'
import { push } from '@zos/router'
import { createCanvas } from '../utils/draw.js'
import { upcoming } from '../utils/events.js'
import { loadMine, todayJd } from '../utils/store.js'
import { COLOR, GLOW, LIST_KINDS, listData } from '../utils/view.js'

const W = 340

const rowType = (kind, i) => {
  const view = (key, x, y, w, h, text_size, color) => ({ key, x, y, w, h, text_size, color, text_style: text_style.ELLIPSIS })
  return {
    type_id: i + 1,
    item_height: 70,
    item_bg_color: COLOR.row,
    item_bg_radius: 20,
    text_view: [
      view('name', 14, 5, W - 28, 34, 21, kind === 'day' ? COLOR.main : kind === 'off' ? COLOR.holiday : COLOR.accent),
      view('date', 14, 39, 210, 26, 17, COLOR.dim),
      view('days', 230, 39, 96, 26, 17, COLOR.accent),
    ],
    text_view_count: 3,
  }
}

Page({
  build() {
    setStatusBarVisible(false)
    const today = todayJd()
    const events = upcoming(today, loadMine())
    const { rows, ranges } = listData(events, today)
    createCanvas(() => {})([GLOW, {
      type: 'text', x: 60, y: 14, w: 270, h: 36, text: 'Một năm tới', size: 24, color: COLOR.main, align: 'center', bold: true,
    }])
    createWidget(widget.SCROLL_LIST, {
      x: 25, y: 54, w: W, h: 366, item_space: 8,
      item_config: LIST_KINDS.map(rowType), item_config_count: LIST_KINDS.length,
      data_array: rows, data_count: rows.length,
      data_type_config: ranges, data_type_config_count: ranges.length,
      item_click_func: (list, index) => push({ url: 'page/day', params: `${events[index].jd}` }),
    })
  },
})
