import * as hmUI from '@zos/ui'
import { push } from '@zos/router'
import { localStorage } from '@zos/storage'
import { CACHE_KEY, COLOR, parseCache, stateRanges, toRows } from '../utils/view.js'

const TYPE_ID = { waiting: 1, running: 2, done: 3 }
const ROW = { w: 340, h: 84 }

const rowType = (state, color) => ({
  type_id: TYPE_ID[state],
  item_height: ROW.h,
  item_bg_color: COLOR.row,
  item_bg_radius: 20,
  text_view: [
    { x: 18, y: 8, w: ROW.w - 36, h: 40, key: 'project', color: COLOR.main, text_size: 25, text_style: hmUI.text_style.ELLIPSIS },
    { x: 18, y: 46, w: ROW.w - 36, h: 30, key: 'status', color, text_size: 20, text_style: hmUI.text_style.ELLIPSIS },
  ],
  text_view_count: 2,
})

Page({
  build() {
    hmUI.setStatusBarVisible(false)
    const { sessions } = parseCache(localStorage.getItem(CACHE_KEY, '')) || { sessions: [] }
    const ranges = stateRanges(sessions, TYPE_ID)
    hmUI.createWidget(hmUI.widget.SCROLL_LIST, {
      x: (390 - ROW.w) / 2, y: 40, w: ROW.w, h: 370, item_space: 10,
      item_config: [
        rowType('waiting', COLOR.waiting), rowType('running', COLOR.running), rowType('done', COLOR.dim),
      ],
      item_config_count: 3,
      data_array: toRows(sessions),
      data_count: sessions.length,
      data_type_config: ranges,
      data_type_config_count: ranges.length,
      item_click_func: (list, index) => push({ url: 'page/session', params: sessions[index].id }),
    })
  },
})
