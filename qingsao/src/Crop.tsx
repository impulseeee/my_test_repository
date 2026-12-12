import { useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { useUrl } from './ui'
import type { Quad } from './vision'
const clamp = (n: number) => Math.min(1, Math.max(0, n))
const names = ['左上', '右上', '右下', '左下']
export default function Crop({
  image,
  quad,
  onChange,
}: {
  image: Blob
  quad: Quad
  onChange: (q: Quad) => void
}) {
  const url = useUrl(image)
  const surface = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; y: number; start: Quad; index: number } | null>(null)
  function update(index: number, x: number, y: number, start: Quad) {
    const next = start.map((p, i) => (i === index ? { x: clamp(x), y: clamp(y) } : p)) as Quad
    const valid = next.every((a, i) => {
      const b = next[(i + 1) % 4],
        c = next[(i + 2) % 4]
      return (
        (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) > 0.002 &&
        Math.hypot(b.x - a.x, b.y - a.y) > 0.032
      )
    })
    if (valid) onChange(next)
  }
  function move(e: PointerEvent) {
    const d = drag.current
    if (!d) return
    const rect = surface.current!.getBoundingClientRect()
    update(
      d.index,
      d.start[d.index].x + (e.clientX - d.x) / rect.width,
      d.start[d.index].y + (e.clientY - d.y) / rect.height,
      d.start,
    )
  }
  function key(e: KeyboardEvent, index: number) {
    const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft')
    const dy = Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp')
    if (!dx && !dy) return
    e.preventDefault()
    const step = e.shiftKey ? 0.02 : 0.003
    update(index, quad[index].x + step * dx, quad[index].y + step * dy, quad)
  }
  const path = quad.map((p) => p.x * 100 + ',' + p.y * 100).join(' ')
  return (
    <div className="crop-image" ref={surface}>
      <img src={url} alt="待裁剪的原图" draggable="false" />
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        <path d={'M0 0H100V100H0Z M' + path + 'Z'} fillRule="evenodd" fill="#10101488" />
        <polygon
          points={path}
          fill="#ffdd2210"
          stroke="#ffda22"
          strokeWidth="2.5"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {quad.map((p, i) => (
        <button
          key={i}
          aria-label={'调整' + names[i] + '角'}
          style={{ left: p.x * 100 + '%', top: p.y * 100 + '%' }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            drag.current = { index: i, start: quad, x: e.clientX, y: e.clientY }
          }}
          onPointerMove={move}
          onLostPointerCapture={() => {
            drag.current = null
          }}
          onKeyDown={(e) => key(e, i)}
        />
      ))}
    </div>
  )
}
