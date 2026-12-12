import { findPage } from './vision/detect'
import { finish } from './vision/finish'

export type Point = { x: number; y: number }
/** Clockwise, starting at top left. Coordinates refer to image edges, not pixel centers. */
export type Quad = [Point, Point, Point, Point]
export type Filter = 'original' | 'enhance' | 'gray' | 'bw'

const whole = (): Quad => [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
]

export function detectDocument(image: ImageData): Quad {
  return findPage(image) ?? whole()
}

function valid(q: Quad) {
  return q.every((a, i) => {
    const b = q[(i + 1) % 4],
      c = q[(i + 2) % 4]
    return (
      a.x >= 0 &&
      a.x <= 1 &&
      a.y >= 0 &&
      a.y <= 1 &&
      (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) > 1e-6
    )
  })
}

function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

/** Map the unit square to the original photo. Rotation is a corner permutation,
 *  so cropping, lens perspective correction and resizing need only one resample. */
export function processScan(
  image: ImageData,
  quad: Quad,
  filter: Filter,
  turns: number,
  brightness: number,
  contrast: number,
  maxEdge: number,
): ImageData {
  const { width: w, height: h, data: src } = image
  const corners = valid(quad) ? quad : whole()
  const rotation = ((Math.round(turns) % 4) + 4) % 4
  const [a, b, c, d] = corners.map((_, index) => {
    const p = corners[(index + 4 - rotation) % 4]
    return { x: p.x * w, y: p.y * h }
  })
  // Closed-form homography for a convex ordered quadrilateral.
  const xx = b.x - c.x,
    xy = d.x - c.x,
    yx = b.y - c.y,
    yy = d.y - c.y
  const dx = a.x - b.x + c.x - d.x,
    dy = a.y - b.y + c.y - d.y
  const det = xx * yy - xy * yx
  const g = (dx * yy - dy * xy) / det,
    k = (dy * xx - dx * yx) / det
  const ax = (1 + g) * b.x - a.x,
    ay = (1 + g) * b.y - a.y
  const bx = (1 + k) * d.x - a.x,
    by = (1 + k) * d.y - a.y

  // Estimate true page proportions using orthogonal vanishing directions.
  // A near-affine photo doesn't constrain focal length, so use a mobile wide
  // camera prior. Bound the correction for hand-placed, imperfect corners.
  const ux = ax - (g * w) / 2,
    uy = ay - (g * h) / 2
  const vx = bx - (k * w) / 2,
    vy = by - (k * h) / 2
  const f2 = -(ux * vx + uy * vy) / (g * k)
  const frame2 = Math.max(w, h) ** 2
  const lens2 = f2 > 0.38 * frame2 && f2 < 3 * frame2 ? f2 : 0.87 * frame2
  const ratio = Math.sqrt((ux * ux + uy * uy + g * g * lens2) / (vx * vx + vy * vy + k * k * lens2))
  const width = Math.max(distance(a, b), distance(d, c))
  const height = Math.max(distance(a, d), distance(b, c))
  const aspect = Math.max(width / height / 1.28, Math.min((1.28 * width) / height, ratio))
  const longest = Math.min(Math.max(width, height), maxEdge > 0 ? maxEdge : Infinity)
  const dw = Math.max(1, Math.round(longest * Math.min(1, aspect)))
  const dh = Math.max(1, Math.round(longest * Math.min(1, 1 / aspect)))
  const output = new ImageData(dw, dh),
    dst = output.data

  let pos = 0
  for (let j = 0; j < dh; ++j) {
    const v = (j + 0.5) / dh
    const rowX = a.x + bx * v,
      rowY = a.y + by * v,
      rowZ = 1 + k * v
    for (let i = 0; i < dw; ++i) {
      const u = (i + 0.5) / dw
      const scale = 1 / (rowZ + g * u)
      const x = Math.min(w - 1, Math.max(0, (rowX + ax * u) * scale - 0.5))
      const y = Math.min(h - 1, Math.max(0, (rowY + ay * u) * scale - 0.5))
      const ix = x | 0,
        iy = y | 0
      const sx = x - ix,
        sy = y - iy
      const tl = (iy * w + ix) * 4,
        tr = tl + (ix < w - 1 ? 4 : 0)
      const bl = tl + (iy < h - 1 ? w * 4 : 0),
        br = bl + tr - tl
      // Premultiply on white before interpolating transparent PNG pixels.
      const lt = ((1 - sx) * (1 - sy) * src[tl + 3]) / 255,
        rt = (sx * (1 - sy) * src[tr + 3]) / 255
      const lb = ((1 - sx) * sy * src[bl + 3]) / 255,
        rb = (sx * sy * src[br + 3]) / 255
      const white = 255 * (1 - lt - rt - lb - rb)
      for (let ch = 0; ch < 3; ++ch) {
        dst[pos++] = white + lt * src[tl + ch] + rt * src[tr + ch] + lb * src[bl + ch] + rb * src[br + ch]
      }
      dst[pos++] = 255
    }
  }
  finish(output, filter, brightness, contrast)
  return output
}
