import assert from 'node:assert/strict'
import { createServer } from 'vite'

const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  appType: 'custom',
})
try {
  const { tourStages } = await vite.ssrLoadModule('/src/tourSteps.ts')
  const { methods } = await vite.ssrLoadModule('/src/methods.ts')
  for (const [mode, count] of [
    ['guide', 4],
    ['standard', 5],
    ['advanced', 7],
  ]) {
    for (const surveyed of [false, true]) {
      const stages = tourStages(mode, surveyed)
      const stops = stages.flatMap((stage) => stage.stops)
      const targets = stops.map((s) => s.target)
      assert.equal(stages.length, count)
      assert.equal(targets[0], 'memory')
      assert(methods.some((m) => 'info-' + m.id === targets[1]))
      assert.equal(new Set(targets).size, targets.length)
      assert(stages.every((stage) => stage.title && stage.stops.length))
      assert(stops.every((stop) => stop.action && stop.hint))
      assert(!stops.some((s) => ['risk', 'prepare', 'add'].includes(s.page)))
      for (const key of ['risk', 'results', 'help', 'settings']) assert(targets.includes(key))
      for (const key of ['pick', 'eye']) {
        assert.equal(stops.find((s) => s.target === key)?.kind, 'practice')
      }
      assert.equal(targets.includes('recommendations'), !surveyed && mode === 'guide')
      assert.equal(targets.includes('after-risk'), !surveyed && mode !== 'guide')
      assert.equal(targets.includes('previous'), mode === 'guide')
      for (const key of ['add-step', 'walk', 'menu', 'theme', 'mode']) {
        assert.equal(targets.includes(key), mode !== 'guide')
      }
      for (const key of ['diary', 'diary-note', 'chart', 'report', 'import']) {
        assert.equal(targets.includes(key), mode === 'advanced')
      }
    }
  }
  console.log('Проверены маршруты обучения в трёх режимах до и после опроса')
} finally {
  await vite.close()
}
