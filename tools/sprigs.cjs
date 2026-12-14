// Build individual transparent botanical sprites from the two-row illustration sheet.
const sharp = require('sharp')
async function run() {
  const names = ['eucalyptus', 'oats', 'pine', 'lavender', 'autumn', 'mint']
  for (const [i, name] of names.entries()) {
    const tile = await sharp('tools/botanicals.png')
      .extract({ left: (i % 3) * 512, top: Math.floor(i / 3) * 512, width: 512, height: 512 })
      .png()
      .toBuffer()
    const plant = await sharp(tile).trim({ background: '#00000000', threshold: 8 }).png().toBuffer()
    await sharp(plant)
      .resize(288, 418, { fit: 'fill' })
      .webp({ quality: 91, alphaQuality: 94 })
      .toFile('src/art/' + name + '.webp')
  }
}
run().catch((e) => {
  console.error(e)
  process.exit(1)
})
