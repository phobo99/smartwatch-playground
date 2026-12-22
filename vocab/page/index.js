import { setStatusBarVisible } from '@zos/ui'
import { SCROLL_ANIMATION_NONE, SCROLL_MODE_SWIPER, setScrollMode, swipeToIndex } from '@zos/page'
import { stepPerDay, toggleDeck } from '../utils/srs.js'
import { act, refreshReminder } from '../utils/store.js'
import { copyDecks, storedCard } from '../utils/card-text.js'
import { deckText, getCard } from '../utils/cards.js'
import { createStudy } from '../utils/study.js'
import { buildMain, SCREEN_H, SCREENS } from '../utils/view.js'

let screen

Page({
  build() {
    setStatusBarVisible(false)
    // Opening another page may rebuild this one: come back to the same screen.
    const { globalData } = getApp()._options
    setScrollMode({
      mode: SCROLL_MODE_SWIPER,
      options: {
        height: SCREEN_H,
        count: SCREENS,
        modeParams: { crown_enable: true, on_page: (index) => { globalData.screen = index } },
      },
    })
    refreshReminder()
    copyDecks(deckText) // the swipe widget reads cards from storage, not from files
    screen = createStudy(buildMain, (action) => {
      if (action.deck) act((s) => toggleDeck(s, action.deck))
      else if (action.step) act((s) => stepPerDay(s, action.step.by))
      else return false
      return true
    }, (key) => storedCard(key) || getCard(key))
    if (globalData.screen) swipeToIndex({ index: globalData.screen, animation: SCROLL_ANIMATION_NONE })
  },
  // The widget or the reminder page may have changed the state.
  onResume() {
    if (screen) screen.reload()
  },
})
