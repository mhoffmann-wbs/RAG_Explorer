import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Relative asset paths, so the build works under GitHub Pages' /RAG_Explorer/ subpath.
  base: './',
  plugins: [react()],
})
