import WorkerURL from './render.worker?worker&inline'
import { detectDocument, processScan, type Quad } from './vision'
import { full, uid, type Look, type Page, type Settings } from './store'
export const neutral: Look = { quad: full, turns: 0, filter: 'original', brightness: 0, contrast: 0 }
function compute<T>(image: ImageData, look?: Look, limit = 0): Promise<T> {
  return new Promise((resolve, reject) => {
    let worker: Worker | undefined
    const fallback = () => {
      worker?.terminate()
      try {
        resolve(
          (look
            ? processScan(image, look.quad, look.filter, look.turns, look.brightness, look.contrast, limit)
            : detectDocument(image)) as T,
        )
      } catch (err) {
        reject(err)
      }
    }
    try {
      worker = new WorkerURL()
      worker.onmessage = ({ data }) => {
        worker?.terminate()
        if (data.error) reject(new Error('图像处理失败，请改用较小的图片'))
        else resolve(data.output)
      }
      worker.onerror = (e) => {
        e.preventDefault()
        fallback()
      }
      // Keep the original buffer attached for engines blocking Blob workers.
      worker.postMessage({ image, look, limit })
    } catch {
      fallback()
    }
  })
}
async function pixels(blob: Blob, max: number) {
  const img = new Image(),
    canvas = document.createElement('canvas')
  const url = URL.createObjectURL(blob)
  try {
    img.src = url
    await img.decode()
    const scale = Math.min(
      1,
      max / Math.max(img.naturalWidth, img.naturalHeight),
      Math.sqrt(10500000 / (img.naturalWidth * img.naturalHeight)),
    )
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    return ctx.getImageData(0, 0, canvas.width, canvas.height)
  } finally {
    canvas.width = canvas.height = 0
    URL.revokeObjectURL(url)
    img.removeAttribute('src')
  }
}
function jpeg(canvas: HTMLCanvasElement, q: number) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('无法保存图片'))), 'image/jpeg', q),
  )
}
export async function render(source: Blob, look: Look, limit = 1280, quality = 0.93, thumb = false) {
  const input = await pixels(source, Math.min(4000, Math.round(limit * 1.33)))
  const out = await compute<ImageData>(input, look, limit)
  const canvas = document.createElement('canvas')
  canvas.width = out.width
  canvas.height = out.height
  const ctx = canvas.getContext('2d')!
  ctx.putImageData(out, 0, 0)
  const preview = await jpeg(canvas, quality)
  let thumbnail = ''
  if (thumb) {
    const small = document.createElement('canvas')
    const scale = Math.min(1, 450 / Math.max(out.width, out.height))
    small.width = Math.max(1, Math.round(out.width * scale))
    small.height = Math.max(1, Math.round(out.height * scale))
    const sctx = small.getContext('2d')!
    sctx.imageSmoothingQuality = 'high'
    sctx.drawImage(canvas, 0, 0, small.width, small.height)
    thumbnail = small.toDataURL('image/jpeg', 0.89)
    small.width = small.height = 0
  }
  canvas.width = canvas.height = 0
  return { preview, thumbnail }
}
export async function edited(page: Page, look: Look): Promise<Page> {
  return { ...page, ...look, ...(await render(page.source, look, 1320, 0.93, true)) }
}
export async function importPage(source: Blob, options: Settings, sample = false): Promise<Page> {
  if (source.type === 'image/svg+xml' || (source.type && !source.type.startsWith('image/')))
    throw new Error('图片格式不支持')
  // Detach from temporary file picker handles before writing into IndexedDB.
  if (source instanceof File) source = new Blob([await source.arrayBuffer()], { type: source.type })
  const auto = sample ? full : await compute<Quad>(await pixels(source, 820))
  const look: Look = {
    ...neutral,
    filter: options.enhance && !sample ? 'enhance' : 'original',
    quad: options.detect ? auto : full,
  }
  return { ...look, auto, id: uid(), source, ...(await render(source, look, 1320, 0.93, true)) }
}
