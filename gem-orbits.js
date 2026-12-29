// Small cut stones drawn on a 9 × 13 pixel grid, from rim to white facets.
(() => {
  const cut = [
    '....0....',
    '...050...',
    '..05430..',
    '.0544320.',
    '.0544320.',
    '054443210',
    '044555330',
    '034432210',
    '.0333210.',
    '.0233210.',
    '..02210..',
    '...010...',
    '....0....'
  ]
  const palettes = [
    ['shop', [347, 40, 181, 318, 48]],
    ['lore', [159, 198, 76, 175, 49]],
    ['music', [270, 320, 187, 225, 299]]
  ]
  function jewel(hue) {
    const colors = [
      'hsl(' + (hue + 23) + ' 85% 20%)',
      'hsl(' + (hue + 18) + ' 96% 37%)',
      'hsl(' + (hue + 8) + ' 100% 51%)',
      'hsl(' + hue + ' 100% 64%)',
      'hsl(' + hue + ' 100% 85%)',
      '#fff'
    ]
    const canvas = document.createElement('canvas')
    canvas.width = 9
    canvas.height = 13
    const ctx = canvas.getContext('2d')
    cut.forEach((row, y) => [...row].forEach((facet, x) => {
      if (facet === '.') return
      ctx.fillStyle = colors[Number(facet)]
      ctx.fillRect(x, y, 1, 1)
    }))
    return canvas
  }
  palettes.forEach(([name, hues], group) => {
    const label = document.querySelector('.label-' + name)
    if (!label) return
    const ring = document.createElement('span')
    ring.className = 'gem-orbit'
    ring.setAttribute('aria-hidden', 'true')
    hues.forEach((hue, i) => {
      const gem = document.createElement('span')
      gem.className = 'orbit-stone'
      gem.style.setProperty('--hue', hue)
      gem.style.setProperty('--phase', (i * 20 + group * 7) + '%')
      gem.style.setProperty('--delay', -(i * .71 + group * .39) + 's')
      gem.style.setProperty('--size', [1, .59, .83, .52, .72][i])
      gem.append(jewel(hue))
      ring.append(gem)
    })
    label.append(ring)
  })
})()
