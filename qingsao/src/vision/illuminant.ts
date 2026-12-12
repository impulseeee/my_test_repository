// Estimate illumination using the dominant near-neutral color in the center
// of the frame. Relative channel differences stay stable across soft shadows.
// If colors vary too much (e.g. a landscape), don't assume a tinted page.
export function illuminant({ data, width, height }: ImageData) {
  const dx = Math.max(1, Math.floor(width / 96)),
    dy = Math.max(1, Math.floor(height / 96))
  const x0 = Math.floor(width * 0.12),
    y0 = Math.floor(height * 0.12)
  let red = 0,
    blue = 0
  for (let pass = 0; pass < 2; ++pass) {
    let cr = 0,
      cb = 0,
      count = 0,
      total = 0
    for (let y = y0; y < height - y0; y += dy) {
      for (let x = x0; x < width - x0; x += dx) {
        const i = (y * width + x) * 4
        const r = data[i],
          g = data[i + 1],
          b = data[i + 2]
        ++total
        if (g < 66 || Math.min(r, g, b) < Math.max(r, g, b) * 0.58 || data[i + 3] < 200) continue
        const dr = r / g - 1,
          db = b / g - 1
        if (pass && (Math.abs(dr - red) > 0.085 || Math.abs(db - blue) > 0.085)) continue
        cr += dr
        cb += db
        ++count
      }
    }
    if (count < 0.38 * total) return { red: 0, blue: 0 }
    red = cr / count
    blue = cb / count
  }
  return { red, blue }
}
