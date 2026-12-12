import type { Point, Quad } from '../vision'
import { illuminant } from './illuminant'

const radian = Math.PI / 180
const angles = Array.from({ length: 180 }, (_, i) => ({
  x: Math.cos(i * radian),
  y: Math.sin(i * radian),
}))
type Line = { x: number; y: number; r: number; score: number; profile?: Profile }
type Profile = { votes: Float32Array; signs: Float32Array; step: number; center: number }
type Pair = { a: Line; b: Line; alignment: number }
type Field = { w: number; h: number; values: Float32Array; raw: Uint8Array }

// Chroma suppresses colorful backgrounds (especially wood) of similar luminance.
function field(image: ImageData): Field {
  const { width: w, height: h, data } = image
  const raw = new Uint8Array(w * h)
  const { red, blue } = illuminant(image)
  const tmp = new Float32Array(w * h),
    values = new Float32Array(w * h)
  for (let i = 0, k = 0; i < raw.length; ++i, k += 4) {
    const r = data[k],
      g = data[k + 1],
      b = data[k + 2]
    // Partial compensation still separates wood in very bright scenes.
    const cr = r - g * red * 0.7,
      cb = b - g * blue * 0.7
    const value = 0.3 * r + 0.586 * g + 0.114 * b - 0.85 * (Math.max(cr, g, cb) - Math.min(cr, g, cb))
    raw[i] = 255 - ((255 - Math.max(0, value)) * data[k + 3]) / 255
    values[i] = raw[i]
  }
  // Two separable box passes smooth out surface texture and sensor noise.
  for (let pass = 0; pass < 2; ++pass) {
    for (let i = 1; i < raw.length - 1; ++i) tmp[i] = (values[i - 1] + values[i] + values[i + 1]) / 3
    for (let i = w; i < raw.length - w; ++i) values[i] = (tmp[i - w] + tmp[i] + tmp[i + w]) / 3
  }
  return { w, h, raw, values }
}

// Accumulate gradient-directed votes in (angle, signed distance to center)
// space. Only vote at an edge's local maximum, so text and soft shadows
// cannot swamp a faint but long paper edge.
function candidateLines({ w, h, values }: Field) {
  const radius = Math.ceil(Math.hypot(w, h) / 2) + 2,
    stride = 2 * radius + 1
  const count = new Float32Array(180 * stride)
  const strength = new Float32Array(w * h)
  for (let i = 3 * w; i < values.length - 3 * w; ++i) {
    const x = values[i + 2] - values[i - 2],
      y = values[i + 2 * w] - values[i - 2 * w]
    strength[i] = x * x + y * y
  }
  for (let row = 5; row < h - 5; ++row) {
    const cy = row + 0.5 - h / 2
    for (let col = 5; col < w - 5; ++col) {
      const i = row * w + col,
        mag = strength[i]
      if (mag < 64) continue
      const dx = values[i + 2] - values[i - 2],
        dy = values[i + 2 * w] - values[i - 2 * w]
      const step = Math.abs(dx) > Math.abs(dy) ? 1 : w
      if (mag <= strength[i - step] || mag < strength[i + step]) continue
      const cx = col + 0.5 - w / 2
      const angle = Math.round(Math.atan2(dy, dx) / radian) + 360
      const weight = Math.min(1, 0.36 + Math.sqrt(mag) / 100)
      for (let offset = -9; offset <= 9; ++offset) {
        const t = (angle + offset) % 180
        const rho = Math.round(cx * angles[t].x + cy * angles[t].y)
        count[t * stride + radius + rho] += weight * (1 - 0.045 * Math.abs(offset))
      }
    }
  }

  const peaks: Line[] = []
  const threshold = Math.min(w, h) * 0.054
  for (let t = 0; t < 180; ++t) {
    for (let r = -radius + 1; r < radius; ++r) {
      const p = t * stride + radius + r
      const score = count[p - 1] + count[p] + count[p + 1]
      if (score < threshold || count[p] < count[p - 1] || count[p] < count[p + 1]) continue
      const sign = r < 0 ? -1 : 1
      peaks.push({ x: sign * angles[t].x, y: sign * angles[t].y, r: Math.abs(r), score })
    }
  }
  peaks.sort((a, b) => b.score - a.score)
  const result: Line[] = []
  for (const line of peaks) {
    if (result.some((other) => Math.abs(line.r - other.r) < 6 && other.x * line.x + other.y * line.y > 0.997))
      continue
    result.push(line)
    if (result.length >= 100) break
  }
  // A page near one side of the frame need not cover its center. Permit
  // weakly displaced boundaries to face the opposite way as well.
  for (const n of result.slice()) {
    if (n.r < Math.min(w, h) * 0.22) result.push({ x: -n.x, y: -n.y, r: -n.r, score: 0.9 * n.score })
  }
  return result.sort((a, b) => b.score - a.score)
}

function intersect(a: Line, b: Line): Point {
  const det = a.x * b.y - a.y * b.x
  return { x: (a.r * b.y - b.r * a.y) / det, y: (a.x * b.r - b.x * a.r) / det }
}

function pairs(first: Line[], second: Line[], minLength: number) {
  const result: Pair[] = []
  for (const a of first)
    for (const b of second) {
      const alignment = -a.x * b.x - a.y * b.y
      if (alignment > 0.6 && a.r + b.r > minLength) result.push({ a, b, alignment })
    }
  return result
}

function sample(f: Field, x: number, y: number) {
  const i = Math.max(0, Math.min(f.w - 1, Math.floor(x + f.w / 2)))
  const j = Math.max(0, Math.min(f.h - 1, Math.floor(y + f.h / 2)))
  return f.raw[j * f.w + i]
}

// Measure the step on both sides of the border, at two scales. Printed frames
// can have a sharp local gradient but nearly identical paper on either side.
// Integrate once per candidate, then query any segment in constant time.
// This also keeps the live camera preview responsive on a busy background.
function integrate(f: Field, n: Line): Profile {
  const radius = Math.hypot(f.w, f.h) / 2
  const step = Math.max(1.5, radius / 155),
    center = Math.ceil(radius / step) + 1
  const votes = new Float32Array(2 * center + 1),
    signs = new Float32Array(votes.length)
  const far = Math.max(5, Math.min(f.w, f.h) * 0.017)
  for (let i = 0; i < 2 * center; ++i) {
    const t = step * (i - center + 0.5)
    const x = n.x * n.r - t * n.y,
      y = n.y * n.r + t * n.x
    const inside = sample(f, x - n.x * 3, y - n.y * 3),
      outside = sample(f, x + n.x * 3, y + n.y * 3)
    const local = inside - outside
    const spread = sample(f, x - n.x * far, y - n.y * far) - sample(f, x + n.x * far, y + n.y * far)
    const valid = Math.min(Math.abs(local), Math.max(0, spread * Math.sign(local)))
    // Penalize gradual gradients and the texture of the desk.
    const abrupt = Math.min(1, (Math.abs(local) / (Math.abs(spread) + 1)) * 1.33)
    const strength = Math.min(1, Math.max(0, (valid - 3) / 21)) * (0.25 + 0.75 * abrupt)
    votes[i + 1] = votes[i] + strength * (0.77 + (0.23 * inside) / 255)
    signs[i + 1] = signs[i] + Math.sign(local) * strength
  }
  return { votes, signs, step, center }
}

function support(f: Field, n: Line, a: Point, b: Point) {
  const { votes, signs, step, center } = (n.profile ??= integrate(f, n))
  const start = (a.y * n.x - a.x * n.y) / step,
    end = (b.y * n.x - b.x * n.y) / step
  const margin = (end - start) * 0.03
  const i = Math.max(0, center + Math.round(start + margin))
  const j = Math.min(2 * center, center + Math.round(end - margin))
  if (j <= i) return 0
  const total = votes[j] - votes[i],
    polarity = signs[j] - signs[i]
  return (total * 0.65 + Math.abs(polarity) * 0.25 + polarity * 0.1) / (j - i)
}

// Refine each accepted Hough peak via a least-squares fit to subpixel edges.
function refine(f: Field, n: Line, a: Point, b: Point) {
  const { values, w, h } = f
  let weight = 0,
    sx = 0,
    sy = 0,
    sxx = 0,
    sxy = 0
  const vertical = Math.abs(n.x) > Math.abs(n.y)
  const len = Math.hypot(a.x - b.x, a.y - b.y)
  for (let i = 0; i < 80; ++i) {
    const t = 0.04 + (0.92 * (i + 0.5)) / 80
    const x = a.x + t * (b.x - a.x),
      y = a.y + t * (b.y - a.y)
    const col = Math.floor(x + w / 2),
      row = Math.floor(y + h / 2)
    if (col < 9 || row < 9 || col >= w - 9 || row >= h - 9) continue
    const center = row * w + col,
      axis = vertical ? 1 : w
    let norm = 0,
      residual = 0
    for (let offset = -6; offset <= 6; ++offset) {
      const j = center + axis * offset
      const delta = values[j + axis] - values[j - axis]
      const value = delta * delta * (1 - 0.11 * Math.abs(offset))
      residual += value * offset
      norm += value
    }
    if (norm < 42) continue
    const dx = col + 0.5 - w / 2 - x + (vertical ? residual / norm : 0)
    const dy = row + 0.5 - h / 2 - y + (vertical ? 0 : residual / norm)
    const u = -x * n.y + y * n.x,
      v = dx * n.x + dy * n.y
    const amount = Math.min(norm, 1800)
    weight += amount
    sx += amount * u
    sy += amount * v
    sxx += amount * u * u
    sxy += amount * u * v
  }
  const den = weight * sxx - sx * sx
  if (den <= 0) return n
  const slope = (weight * sxy - sx * sy) / den
  if (Math.abs(slope) * len > 9) return n
  const offset = (sy - slope * sx) / weight
  // Leave the antialiased transition between paper and desk just outside.
  return { x: n.x + slope * n.y, y: n.y - slope * n.x, r: n.r + offset - 0.9, score: n.score }
}

export function findPage(image: ImageData): Quad | null {
  const w = image.width,
    h = image.height
  if (Math.min(w, h) < 48) return null
  const f = field(image)
  const lines = candidateLines(f)
  const top = lines.filter((l) => l.y < -0.5).slice(0, 10)
  const right = lines.filter((l) => l.x > 0.5).slice(0, 10)
  const bottom = lines.filter((l) => l.y > 0.5).slice(0, 10)
  const left = lines.filter((l) => l.x < -0.5).slice(0, 10)
  const minSide = Math.min(w, h) * 0.16
  const rows = pairs(top, bottom, minSide),
    columns = pairs(right, left, minSide)
  let best: Line[] | undefined,
    bestScore = 0.47
  for (const row of rows)
    for (const col of columns) {
      const edges = [row.a, col.a, row.b, col.b]
      if (
        edges.some((n, i) => {
          const next = edges[(i + 1) % 4]
          return n.x * next.y - n.y * next.x < 0.65
        })
      )
        continue
      const corners = edges.map((n, i) => intersect(edges[(i + 3) % 4], n))
      if (corners.some((p) => Math.abs(p.x) > w * 0.51 || Math.abs(p.y) > h * 0.51)) continue
      const [a, b, c, d] = corners
      const area = ((a.x - c.x) * (b.y - d.y) - (a.y - c.y) * (b.x - d.x)) / (2 * w * h)
      if (area < 0.1) continue
      let sum = 0,
        worst = 1
      for (let i = 0; i < 4; ++i) {
        const s = support(f, edges[i], corners[i], corners[(i + 1) % 4])
        worst = Math.min(worst, s)
        if (worst < 0.2) break
        sum += s
      }
      if (worst < 0.2) continue
      const alignment = (row.alignment + col.alignment) / 2
      const upright = (Math.abs(row.a.y) + Math.abs(col.a.x) + Math.abs(row.b.y) + Math.abs(col.b.x)) / 4
      const score =
        (0.19 * sum + 0.24 * worst) *
        (0.78 + 0.22 * Math.sqrt(area)) *
        (0.55 + 0.45 * alignment) *
        (0.9 + 0.1 * upright)
      if (score > bestScore) {
        best = edges
        bestScore = score
      }
    }
  if (!best) return null
  const edges = best,
    corners = edges.map((n, i) => intersect(edges[(i + 3) % 4], n))
  const refined = edges.map((n, i) => refine(f, n, corners[i], corners[(i + 1) % 4]))
  return refined.map((n, i) => {
    const point = intersect(refined[(i + 3) % 4], n)
    return {
      x: Math.min(1, Math.max(0, 0.5 + point.x / w)),
      y: Math.min(1, Math.max(0, 0.5 + point.y / h)),
    }
  }) as Quad
}
