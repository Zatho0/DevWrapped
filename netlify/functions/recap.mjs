import { createHandler } from '../../server/github.mjs'

export default createHandler()

export const config = {
  path: '/api/recap',
  rateLimit: {
    action: 'rate_limit',
    windowLimit: 12,
    windowSize: 60,
    aggregateBy: ['ip', 'domain'],
  },
}
