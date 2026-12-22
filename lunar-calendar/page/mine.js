import { setStatusBarVisible } from '@zos/ui'
import { push } from '@zos/router'
import { createCanvas } from '../utils/draw.js'
import { loadMine, loadSettings, todayJd } from '../utils/store.js'
import { buildMine } from '../utils/view.js'

Page({
  build() {
    setStatusBarVisible(false)
    createCanvas(({ edit }) => push({ url: 'page/edit', params: `${edit}` }))(
      buildMine(loadMine(), todayJd(), loadSettings().mine),
    )
  },
})
