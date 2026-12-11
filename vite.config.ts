import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * Runs the Vercel serverless functions in /api during `vite dev`, so the whole
 * app (UI + API + Supabase) works locally with a single command.
 * Production builds are unaffected — `vercel dev` / the Vercel platform serves
 * the same functions natively.
 */
function localApiServer() {
  const routedEndpoints = new Set(['activity', 'auth-me', 'auth-password', 'users'])
  return {
    name: 'fried-chicks-local-api',
    apply: 'serve' as const,
    configureServer(server: any) {
      server.middlewares.use(async (req: any, res: any, next: any) => {
        const url = req.url || ''
        if (!url.startsWith('/api/')) return next()

        const name = url.split('?')[0].replace('/api/', '').replace(/\.js$/, '')
        if (!/^[A-Za-z0-9_-]+$/.test(name)) return next()

        try {
          const modulePath = routedEndpoints.has(name) ? '/api/[...path].js' : `/api/${name}.js`
          const mod = await server.ssrLoadModule(modulePath)
          const handler = mod.default
          if (typeof handler !== 'function') throw new Error(`No handler exported by api/${name}.js`)

          const chunks: Buffer[] = []
          for await (const chunk of req) chunks.push(chunk as Buffer)
          const raw = Buffer.concat(chunks).toString('utf8')
          let body: any = {}
          try {
            body = raw ? JSON.parse(raw) : {}
          } catch {
            body = {}
          }

          const query = Object.fromEntries(new URL(url, 'http://localhost').searchParams)

          res.setHeader('Access-Control-Allow-Origin', '*')
          res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
          res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
          res.status = (code: number) => {
            res.statusCode = code
            return res
          }
          res.json = (payload: unknown) => {
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify(payload))
            return res
          }

          await handler({ method: req.method, url, query, body, headers: req.headers }, res)
        } catch (err) {
          console.error('[local-api]', err)
          if (!res.headersSent) {
            res.statusCode = 500
            res.setHeader('Content-Type', 'application/json')
          }
          res.end(JSON.stringify({ error: (err as Error).message }))
        }
      })
    },
  }
}

export default defineConfig(async ({ mode }) => {
  const plugins = [react(), tailwindcss()]
  try {
    // @ts-ignore
    const m = await import('./.vite-source-tags.js')
    plugins.push(m.sourceTags())
  } catch {}

  // Server-side env (API routes need the Supabase keys). Never exposed to the browser.
  // Values already present in the shell win over the .env file.
  const serverEnv = loadEnv(mode, process.cwd(), '')
  for (const [key, value] of Object.entries(serverEnv)) {
    if (process.env[key] === undefined) process.env[key] = value
  }

  const env = loadEnv(mode, process.cwd(), ['VITE_', 'NEXT_PUBLIC_'])
  const processEnvDefines: Record<string, string> = {}
  for (const [key, value] of Object.entries(env)) {
    processEnvDefines[`process.env.${key}`] = JSON.stringify(value)
  }

  return {
    plugins: [...plugins, localApiServer()],
    envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
    define: processEnvDefines,
    server: {
      port: 5173,
      strictPort: false,
    },
  }
})
