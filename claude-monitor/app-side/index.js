import { BaseSideService, settingsLib } from '@zeppos/zml/base-side'
import { fetchSessions } from '../utils/client.js'

AppSideService(
  BaseSideService({
    onRequest(req, reply) {
      if (req.method !== 'SESSIONS') return
      const config = { url: settingsLib.getItem('url'), token: settingsLib.getItem('token') }
      // Sent as one JSON string so nothing nested can get lost on the way to the watch.
      fetchSessions(config, (options) => fetch(options)).then((result) => reply(null, JSON.stringify(result)))
    },
  }),
)
