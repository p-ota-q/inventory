import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const inFigma = !!process.env.FIGMA
export default defineConfig({
  plugins: [react()],
  base: process.env.FIGMA_PUBLIC_URL || '/',
  server: inFigma ? { allowedHosts: true } : {},
})
