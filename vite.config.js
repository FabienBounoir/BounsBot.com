import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

const NAMES = ['OAUTH2_LINK', 'CLIENT_ID', 'HOSTNAME_BACKEND', 'REDIRECT_URI']

export default defineConfig(({ mode, command }) => {
  // les .env d'avant Vite utilisent REACT_APP_* : seuls ces 4 noms sont repris, jamais CLIENT_SECRET
  const env = loadEnv(mode, process.cwd(), ['VITE_', 'REACT_APP_'])
  const values = NAMES.map(name => [name, env[`VITE_${name}`] ?? env[`REACT_APP_${name}`]])

  const missing = values.filter(([, value]) => !value).map(([name]) => `VITE_${name}`)
  if (missing.length && command === 'build') throw new Error(`Variables absentes du .env : ${missing.join(', ')}`)

  return {
    plugins: [react()],
    define: Object.fromEntries(values.filter(([, value]) => value).map(([name, value]) => [`import.meta.env.VITE_${name}`, JSON.stringify(value.trim())])),
    build: {
      outDir: 'build',
    },
    server: {
      port: 3000,
    },
  }
})
