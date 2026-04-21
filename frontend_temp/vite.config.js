import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      // Proxy all /upload, /report, /detail, /history, / API calls to FastAPI
      '/upload':  'http://localhost:8000',
      '/report':  'http://localhost:8000',
      '/detail':  'http://localhost:8000',
      '/history': 'http://localhost:8000',
    },
  },
})
