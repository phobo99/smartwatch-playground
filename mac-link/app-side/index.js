import { BaseSideService, settingsLib } from '@zeppos/zml/base-side'
import { fetchState, sendAction } from '../utils/client.js'

AppSideService(
  BaseSideService({
    onRequest(req, reply) {
      const config = { url: settingsLib.getItem('url'), token: settingsLib.getItem('token') }
      const fetchFn = (options) => fetch(options)
      const answer = req.method === 'STATE' ? fetchState(config, fetchFn) : sendAction(config, req, fetchFn)
      answer.then((result) => reply(null, result))
    },
  }),
)
