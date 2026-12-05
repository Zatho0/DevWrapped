import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { createHandler } from './server/github.mjs'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'GITHUB_TOKEN')
  const handler = createHandler({ getToken: () => env.GITHUB_TOKEN })
  function addLocalApi(server) {
    server.middlewares.use(async (req, res, next) => {
      const url = new URL(req.url, 'http://localhost')
      if (url.pathname !== '/api/recap') return next()
      const response = await handler(new Request(url, { method: req.method }))
      res.writeHead(response.status, Object.fromEntries(response.headers))
      res.end(await response.text())
    })
  }
  return {
    plugins: [
      react(),
      tailwindcss(),
      { name: 'local-recap-api', configureServer: addLocalApi, configurePreviewServer: addLocalApi },
    ],
  }
})
