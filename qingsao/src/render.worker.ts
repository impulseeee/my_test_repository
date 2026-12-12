import { detectDocument, processScan } from './vision'
import type { Look } from './store'
self.onmessage = ({
  data: { image, look, limit },
}: MessageEvent<{ image: ImageData; look?: Look; limit: number }>) => {
  try {
    if (!look) {
      self.postMessage({ output: detectDocument(image) })
      return
    }
    const { quad, turns, filter, brightness, contrast } = look
    const output = processScan(image, quad, filter, turns, brightness, contrast, limit)
    self.postMessage({ output }, { transfer: [output.data.buffer] })
  } catch {
    self.postMessage({ error: true })
  }
}
