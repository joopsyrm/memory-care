import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
export default defineConfig({
  base: './',
  plugins: [tailwindcss(), viteSingleFile()],
  esbuild: { jsx: 'automatic' },
  build: { target: 'es2020' },
})
