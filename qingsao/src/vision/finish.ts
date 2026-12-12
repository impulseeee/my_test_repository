import type { Filter } from '../vision'
import { illuminant } from './illuminant'

// An upper percentile is robust to ink, halftones, hot pixels and sensor noise.
// Estimate the local paper color on a coarse grid to keep memory bounded on phones.
function paperGrid(image: ImageData, gray: Uint8Array, nx: number, ny: number) {
  const { data, width: w, height: h } = image
  const stride = nx + 2,
    grid = new Float32Array(stride * (ny + 2) * 3)
  const histogram = new Uint32Array(256)
  const { red, blue } = illuminant(image)
  const confidence = new Float32Array(stride * (ny + 2))
  let neutralCount = 0
  for (let y = 0; y < ny; ++y) {
    const y0 = Math.floor((y * h) / ny),
      y1 = Math.floor(((y + 1) * h) / ny)
    for (let x = 0; x < nx; ++x) {
      const x0 = Math.floor((x * w) / nx),
        x1 = Math.floor(((x + 1) * w) / nx)
      histogram.fill(0)
      for (let j = y0; j < y1; ++j) {
        for (let i = j * w + x0; i < j * w + x1; ++i) ++histogram[gray[i]]
      }
      let value = 255,
        n = (x1 - x0) * (y1 - y0) * 0.21
      while (value > 0 && (n -= histogram[value]) > 0) --value

      let r = 0,
        g = 0,
        b = 0,
        total = 0
      for (let j = y0; j < y1; ++j) {
        for (let i = j * w + x0; i < j * w + x1; ++i) {
          if (Math.abs(gray[i] - value) <= 5) {
            r += data[i * 4]
            g += data[i * 4 + 1]
            b += data[i * 4 + 2]
            ++total
          }
        }
      }
      const start = ((y + 1) * stride + x + 1) * 3
      // Limit gain on photographs and saturated areas. A red stamp covering
      // an entire cell should never be classified as tinted white paper.
      const cr = r - red * g,
        cb = b - blue * g
      const tint = (Math.max(cr, g, cb) - Math.min(cr, g, cb)) / total
      if (tint < value * 0.24 && value > 85) {
        let highlights = 0
        for (let tone = value + 24; tone < 256; ++tone) highlights += histogram[tone]
        if (highlights < (x1 - x0) * (y1 - y0) * 0.05) ++neutralCount
      }
      const paper = Math.min(1, Math.max(0, (94 - tint) / 50), Math.max(0, (value - 38) / 44))
      confidence[start / 3] = paper
      const base = 239 + paper * (value - 239)
      grid[start] = base + paper * (r / total - value) * 0.96
      grid[start + 1] = base + paper * (g / total - value) * 0.96
      grid[start + 2] = base + paper * (b / total - value) * 0.96
    }
  }

  // Carry illumination across saturated seals and dark graphics. This prevents
  // halos around a red stamp on shadowed paper.
  for (let pass = 0; pass < 4; ++pass) {
    for (let j = 1; j <= ny; ++j) {
      for (let i = 1; i <= nx; ++i) {
        const p = j * stride + i
        if (confidence[p] >= 1) continue
        const adjacent = [p - stride, p + stride, p - 1, p + 1]
        let weight = 0
        for (const q of adjacent) weight += confidence[q]
        if (weight <= 0) continue
        for (let c = 0; c < 3; ++c) {
          let sum = 0
          for (const q of adjacent) sum += confidence[q] * grid[3 * q + c]
          grid[p * 3 + c] = sum / weight
        }
        confidence[p] = Math.min(1, weight / 2)
      }
    }
  }

  // Fill small dark islands (headings and diagrams), then soften transitions.
  const temp = grid.slice()
  for (let pass = 0; pass < 2; ++pass) {
    const input = pass === 0 ? grid : temp,
      output = pass === 0 ? temp : grid
    for (let y = 0; y < ny + 2; ++y) {
      for (let x = 0; x < nx + 2; ++x) {
        const i = (y * stride + x) * 3
        const a = Math.max(1, Math.min(nx, x)),
          b = Math.max(1, Math.min(ny, y))
        const k = (b * stride + a) * 3
        const left = a > 1 ? k - 3 : k,
          right = a < nx ? k + 3 : k
        const above = b > 1 ? k - stride * 3 : k,
          below = b < ny ? k + stride * 3 : k
        for (let ch = 0; ch < 3; ++ch) {
          const v = input[k + ch]
          const mean = (input[left + ch] + input[right + ch] + input[above + ch] + input[below + ch]) / 4
          output[i + ch] = pass === 0 ? Math.max(v, mean - 10) : v * 0.5 + mean * 0.5
        }
      }
    }
  }
  // A full-bleed photo has little neutral, uniformly lit paper. Favor the
  // original tones there instead of treating mist and clouds as blank areas.
  const documentWeight = Math.min(1, Math.max(0, (neutralCount / (nx * ny) - 0.31) / 0.35))
  return { grid, documentWeight }
}

export function finish(image: ImageData, filter: Filter, brightness: number, contrast: number) {
  const { width: w, height: h, data } = image
  const gain = (100 + contrast) / (100 - contrast)
  const shift = (1 - gain) * 127.5 + brightness * 1.8
  if (filter === 'original') {
    if (brightness || contrast) {
      for (let i = 0; i < data.length; i += 4) {
        data[i] = data[i] * gain + shift
        data[i + 1] = data[i + 1] * gain + shift
        data[i + 2] = data[i + 2] * gain + shift
      }
    }
    return
  }

  const gray = new Uint8Array(w * h)
  for (let p = 0, i = 0; p < gray.length; ++p, i += 4) {
    gray[p] = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29 + 128) >> 8
  }
  const cell = Math.max(12, Math.round(Math.max(w, h) / 52))
  const nx = Math.max(1, Math.round(w / cell)),
    ny = Math.max(1, Math.round(h / cell))
  const stride = (nx + 2) * 3
  const { grid: paper, documentWeight } = paperGrid(image, gray, nx, ny)
  const restore = filter === 'bw' ? 1 : documentWeight
  const boost = 1.055 + restore * 0.32
  const black = 7 + restore * 78
  const white = 255 * (1 - restore)
  const row = new Float32Array(stride)
  const radius = Math.min(3, Math.max(1, Math.round(Math.max(w, h) / 1550)))
  for (let y = 0; y < h; ++y) {
    // Bilinear interpolation avoids tile boundaries even under uneven illumination.
    const gy = ((y + 0.5) * ny) / h + 0.5,
      fy = gy - Math.floor(gy)
    const first = Math.floor(gy) * stride
    for (let n = 0; n < stride; ++n) {
      row[n] = paper[first + n] * (1 - fy) + paper[first + n + stride] * fy
    }
    for (let x = 0; x < w; ++x) {
      const p = y * w + x,
        i = p * 4
      const gx = ((x + 0.5) * nx) / w + 0.5,
        fx = gx - Math.floor(gx),
        start = Math.floor(gx) * 3
      const r = row[start] * (1 - fx) + row[start + 3] * fx
      const g = row[start + 1] * (1 - fx) + row[start + 4] * fx
      const b = row[start + 2] * (1 - fx) + row[start + 5] * fx
      const bg = (r * 0.3 + g * 0.586 + b * 0.114) * restore + white
      // A limited high-pass restores thin strokes without amplifying grain.
      let detail = 0
      if (x >= radius && y >= radius && x < w - radius && y < h - radius) {
        const delta =
          gray[p] - (gray[p - radius] + gray[p + radius] + gray[p - radius * w] + gray[p + radius * w]) * 0.25
        detail = Math.sign(delta) * Math.min(18, Math.max(0, Math.abs(delta) - 3) * 0.38)
      }
      if (filter === 'bw') {
        // A short soft shoulder retains antialiasing. Brightness moves the
        // threshold and contrast sets the transition width, even on pure B&W.
        const density = (gray[p] + detail) / bg - 0.756 + brightness * 0.0045
        const ink = 127.5 + density * 1275 * gain
        data[i] = data[i + 1] = data[i + 2] = ink
      } else if (filter === 'gray') {
        const value = ((gray[p] + detail) * (boost * 255)) / bg - black
        data[i] = data[i + 1] = data[i + 2] = value * gain + shift
      } else {
        // Reduce the tonal stretch on colorful pixels to protect highlighters,
        // stamps and other annotations when darkening faint gray writing.
        const chroma = Math.max(data[i], data[i + 1], data[i + 2]) - Math.min(data[i], data[i + 1], data[i + 2])
        const color = Math.min(1, chroma / Math.max(50, bg * 0.38)) * restore
        const stretch = (boost - 0.26 * color) * 255 * gain
        const offset = (detail - black + 66 * color) * gain + shift
        data[i] = (data[i] * stretch) / (white + restore * r) + offset
        data[i + 1] = (data[i + 1] * stretch) / (white + restore * g) + offset
        data[i + 2] = (data[i + 2] * stretch) / (white + restore * b) + offset
      }
    }
  }
}
