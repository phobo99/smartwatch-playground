import { BaseSideService, settingsLib } from '@zeppos/zml/base-side'
import { loadDetail, loadPrs } from '../utils/github.js'

AppSideService(
  BaseSideService({
    onInit() {},
    onRequest(req, res) {
      const token = settingsLib.getItem('githubToken')
      const call = (options) => fetch(options)
      if (req.method === 'GET_PRS') {
        loadPrs({ token, filter: settingsLib.getItem('filter'), options: req.params, fetch: call })
          .then((result) => res(null, result))
      } else if (req.method === 'GET_PR') {
        loadDetail({ token, repo: req.params.repo, number: req.params.number, fetch: call })
          .then((result) => res(null, result))
      }
    },
    onRun() {},
    onDestroy() {},
  }),
)
