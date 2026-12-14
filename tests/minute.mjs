import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  appType: 'custom',
})
try {
  const { gameForDay, games, wordRound, oddRound, pairRound } = await server.ssrLoadModule('/src/minute.ts')
  const calendar = Array.from({ length: 730 }, (_, i) =>
    new Date(Date.UTC(2027, 0, i + 1)).toISOString().slice(0, 10),
  )
  const days = calendar.map(gameForDay)
  for (let i = 0; i + 3 < days.length; i++) {
    assert.equal(gameForDay(calendar[i]), days[i])
    assert.equal(new Set(days.slice(i, i + 3)).size, 3)
    assert.equal(days[i], days[i + 3])
    assert.ok(games[days[i]].title)
  }
  for (const level of [0, 1, 2]) {
    for (let run = 0; run < 100; run++) {
      const { options, targets } = wordRound(level)
      assert.equal(options.length, [6, 10, 12][level])
      assert.equal(targets.length, 2 + level)
      assert.equal(new Set(options).size, options.length)
      assert.equal(new Set(targets).size, targets.length)
      assert(targets.every((t) => options.includes(t)))
      const cards = pairRound(level)
      assert.equal(cards.length, [4, 8, 12][level])
      for (const plant of cards) {
        assert(plant >= 0 && plant < 6)
        assert.equal(cards.filter((id) => id === plant).length, 2)
      }
      const { common, other, side, target } = oddRound(level, 8)
      assert.notEqual(common, other)
      assert.equal(side, level + 3)
      assert(target >= 0 && target < side * side)
    }
  }
  console.log('Проверены смена игры по календарю и все девять вариантов заданий')
} finally {
  await server.close()
}
