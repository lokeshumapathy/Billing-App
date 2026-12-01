import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // Relative base so the build works when loaded from Electron's file:// protocol later
  base: './',
  server: {
    port: 3000
  }
})
