// Tesseract.js 6 worker jobs. Owning the Worker from the start lets Cancel
// release WASM memory even while the language files are still loading.
const phases: Record<string, [number, number]> = {
  'loading tesseract core': [0.01, 0.07],
  'initializing tesseract': [0.07, 0.1],
  'loading language traineddata': [0.1, 0.23],
  'initializing api': [0.23, 0.3],
  'recognizing text': [0.3, 0.99],
}

export async function recognize(
  image: Blob,
  onProgress: (value: number) => void,
  signal: AbortSignal,
): Promise<string> {
  const aborted = () => new DOMException('已取消文字识别', 'AbortError')
  if (signal.aborted) throw aborted()
  if (typeof WebAssembly === 'undefined' || typeof Worker === 'undefined') {
    throw new Error('当前浏览器不支持本地文字识别')
  }
  const base = new URL('./ocr/', document.baseURI)
  if (base.origin !== location.origin || base.protocol === 'file:') {
    throw new Error('请在应用网页版使用文字识别')
  }

  const bytes = await image.arrayBuffer()
  if (signal.aborted) throw aborted()
  const worker = new Worker(new URL('worker.min.js', base).href)
  let progress = 0
  function job<T = void>(action: string, payload: object, transfer: Transferable[] = []) {
    if (signal.aborted) throw aborted()
    const failed =
      action === 'recognize'
        ? new Error('无法识别此页，请尝试裁剪或重新拍摄')
        : new Error('识别组件加载失败，请联网后重试')
    let clean = () => {}
    return new Promise<T>((resolve, reject) => {
      const cancel = () => reject(aborted())
      const fail = () => reject(failed)
      let idle = setTimeout(fail, 90000)
      clean = () => {
        clearTimeout(idle)
        signal.removeEventListener('abort', cancel)
      }
      signal.addEventListener('abort', cancel, { once: true })
      worker.onerror = worker.onmessageerror = fail
      worker.onmessage = ({ data: message }) => {
        if (message.action !== action) return
        if (message.status === 'progress') {
          clearTimeout(idle)
          idle = setTimeout(fail, 90000)
          const range = phases[message.data.status]
          if (range) {
            const next = range[0] + (range[1] - range[0]) * message.data.progress
            if (next > progress) {
              progress = Math.min(0.99, next)
              onProgress(progress)
            }
          }
          return
        }
        if (message.status === 'resolve') resolve(message.data)
        else fail()
      }
      worker.postMessage({ workerId: 'ocr', jobId: action, action, payload }, transfer)
    }).finally(() => clean())
  }

  try {
    onProgress(0)
    const langs = 'chi_sim+eng'
    await job('load', { options: { lstmOnly: true, corePath: base.href } })
    // The app's service worker caches these static files, not the user's scan.
    await job('loadLanguage', {
      langs,
      options: {
        langPath: base.href,
        cacheMethod: 'none',
        gzip: true,
        lstmOnly: true,
      },
    })
    await job('initialize', { langs, oem: 1 })
    const result = await job<{ text: string }>(
      'recognize',
      {
        image: new Uint8Array(bytes),
        options: { tessedit_pageseg_mode: '4', user_defined_dpi: '250', rotateAuto: true },
        output: { text: true },
      },
      [bytes],
    )
    onProgress(1)
    // Suppress artificial spaces within Chinese words, keeping English spacing.
    return result.text
      .replace(/([\u3400-\u9fff，。、！？：；「『（])[ \t]+(?=[\u3400-\u9fff，。、！？：；」』）:])/g, '$1')
      .trim()
  } finally {
    worker.terminate()
  }
}
