import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
// In development the page asks for `/api/...` and Vite passes it on to the backend (port 5000).
// TODO(kanzul): in production, serve the API from the same domain or set a base URL.
const api = { '/api': 'http://localhost:5000' }

export default defineConfig({
  plugins: [react()],
  server: { proxy: api },
  preview: { proxy: api },
})
