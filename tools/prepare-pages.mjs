import { copyFile, mkdir, writeFile } from 'node:fs/promises'

const docs = new URL('../docs/', import.meta.url)
await mkdir(docs, { recursive: true })
await copyFile(new URL('../dist/index.html', import.meta.url), new URL('index.html', docs))
await writeFile(new URL('.nojekyll', docs), '')
console.log('Готовая версия для GitHub Pages сохранена в docs/index.html')
