import { useState } from 'react'
import { Download, Share2, LoaderCircle, FileCheck2, Copy } from 'lucide-react'
import { PDFDocument, PageSizes } from 'pdf-lib'
import { type Scan, type Settings } from './store'
import { render } from './render'
import { Sheet, paperLabels, qualityLabels, switcher } from './ui'
const qualities = { high: [3600, 0.965], normal: [2400, 0.905], small: [1440, 0.77] }
function clean(title: string) {
  return title.trim().replace(/[<>:"/\\|?*\x00-\x1f]/g, '_') || '扫描文档'
}
export async function download(blob: Blob, name: string) {
  name = clean(name)
  const api = window.MiaoAndroid
  if (api) {
    if (!api.begin(name, blob.type)) throw new Error('保存失败，请检查存储空间')
    try {
      for (let i = 0; i < blob.size; i += 32768) {
        const chunk = new Uint8Array(await blob.slice(i, i + 32768).arrayBuffer())
        if (!api.append(btoa(String.fromCharCode(...chunk)))) throw new Error('文件写入失败')
      }
      if (!api.finish()) throw new Error('文件写入失败')
    } catch (e) {
      api.abort?.()
      throw e
    }
    return
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(a.href), 120000)
}
async function buildPdf(
  doc: Scan,
  title: string,
  paper: Settings['paper'],
  quality: Settings['quality'],
  status: (s: string) => void,
) {
  const pdf = await PDFDocument.create()
  pdf.setTitle(title)
  pdf.setCreator('喵扫')
  pdf.setProducer('Miaosao')
  const [edge, factor] = qualities[quality]
  for (const [i, p] of doc.pages.entries()) {
    status('正在生成 ' + (i + 1) + ' / ' + doc.pages.length)
    const { preview } = await render(p.source, p, edge, factor)
    const image = await pdf.embedJpg(await preview.arrayBuffer())
    const { width: w, height: h } = image
    const [a, b] = paper === 'letter' ? PageSizes.Letter : PageSizes.A4
    const scale = b / Math.max(w, h)
    const [pw, ph] =
      paper === 'auto' ? [Math.max(1, w * scale), Math.max(1, h * scale)] : w > h ? [b, a] : [a, b]
    const page = pdf.addPage([pw, ph])
    const fit = Math.min(pw / w, ph / h)
    page.drawImage(image, { x: (pw - w * fit) / 2, y: (ph - h * fit) / 2, width: w * fit, height: h * fit })
  }
  status('正在封装 PDF')
  const bytes = await pdf.save()
  return new File([new Uint8Array(bytes)], clean(title) + '.pdf', { type: 'application/pdf' })
}
export function ExportPanel({ doc, settings, close }: { doc: Scan; settings: Settings; close: () => void }) {
  const [paper, setPaper] = useState(settings.paper),
    [quality, setQuality] = useState(settings.quality)
  const [name, setName] = useState(doc.title)
  const [state, set] = useState(''),
    [file, ready] = useState<File>(),
    [error, fail] = useState('')
  const [nativeSaved, markSaved] = useState(false)
  const canShare = !!(
    file &&
    (window.MiaoAndroid ? nativeSaved && window.MiaoAndroid.shareLast : navigator.canShare?.({ files: [file] }))
  )
  async function save() {
    fail('')
    try {
      const pdf =
        file || (await buildPdf(doc, name.trim().replace(/\.pdf$/i, '') || '扫描文档', paper, quality, set))
      ready(pdf)
      set('正在保存')
      await download(pdf, pdf.name)
      if (window.MiaoAndroid) markSaved(true)
    } catch {
      fail('保存失败，请检查可用空间或选择压缩后重试')
    } finally {
      set('')
    }
  }
  async function share() {
    if (window.MiaoAndroid) {
      if (!window.MiaoAndroid.shareLast?.()) fail('无法打开分享菜单，请在文件管理中分享。')
      return
    }
    try {
      if (file) await navigator.share({ files: [file], title: file.name })
    } catch (e) {
      if ((e as Error).name !== 'AbortError') fail('当前浏览器无法分享此文件，请先保存。')
    }
  }
  return (
    <Sheet title={file ? 'PDF 已生成' : '导出 PDF'} close={state ? undefined : close}>
      {file ? (
        <div className="result">
          <FileCheck2 size={46} />
          <strong>{file.name}</strong>
          <p>
            {doc.pages.length} 页 ·{' '}
            {file.size > 1048576
              ? (file.size / 1048576).toFixed(2) + ' MB'
              : Math.ceil(file.size / 1024) + ' KB'}
          </p>
          <p className="note">
            {window.MiaoAndroid
              ? nativeSaved
                ? '已保存到下载目录的「喵扫」文件夹。'
                : '请点下方按钮保存文件。'
              : '如果没有自动下载，请点下方按钮保存。'}
          </p>
        </div>
      ) : (
        <>
          <label className="field">
            <strong>文件名</strong>
            <input
              className="input"
              aria-label="文件名"
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={!!state}
            />
          </label>
          <fieldset className="export-options" disabled={!!state}>
            {switcher('纸张大小', paperLabels, paper, setPaper)}
            {switcher('导出清晰度', qualityLabels, quality, setQuality)}
          </fieldset>
          <p className="note small">
            共 {doc.pages.length} 页 · {paper === 'auto' ? '保留每一页的宽高比' : '按比例居中，自动适配横竖页'}{' '}
            · 无水印
          </p>
        </>
      )}
      {error && <p className="danger">{error}</p>}
      <div className="actions">
        {canShare && (
          <button className="soft" onClick={share}>
            <Share2 size={18} />
            分享
          </button>
        )}
        {nativeSaved ? (
          <button className="primary" onClick={close}>
            完成
          </button>
        ) : (
          <button className="primary" onClick={save} disabled={!!state || !name.trim()}>
            {state ? (
              <>
                <LoaderCircle className="spin" size={20} />
                {state}
              </>
            ) : (
              <>
                <Download size={19} />
                {file ? '再次保存' : '保存 PDF'}
              </>
            )}
          </button>
        )}
      </div>
      {file && !nativeSaved && (
        <button className="done" onClick={close}>
          完成
        </button>
      )}
    </Sheet>
  )
}
export function OcrPanel({ close, text }: { close: () => void; text: string }) {
  const [value, set] = useState(text),
    [status, notice] = useState('')
  async function copy() {
    try {
      if (!navigator.clipboard) throw new Error()
      await navigator.clipboard.writeText(value)
      notice('文字已复制')
    } catch {
      const area = document.querySelector<HTMLTextAreaElement>('#ocr')!
      area.select()
      notice(document.execCommand('copy') ? '文字已复制' : '请长按选中的文字复制')
    }
  }
  return (
    <Sheet title="提取文字" close={close}>
      <textarea
        id="ocr"
        className="input"
        rows={9}
        value={value}
        onChange={(e) => {
          notice('')
          set(e.target.value)
        }}
        aria-label="识别结果"
      />
      <p className="note small" role="status">
        {status || '识别结果可以编辑，请核对数字和专有名词。'}
      </p>
      <div className="actions">
        <button
          className="soft"
          disabled={!value}
          onClick={() =>
            download(new Blob([value], { type: 'text/plain' }), '提取文字.txt').catch(() =>
              notice('无法保存，请复制文字'),
            )
          }
        >
          <Download size={19} />
          保存 TXT
        </button>
        <button className="primary" disabled={!value} onClick={copy}>
          <Copy size={19} />
          复制文字
        </button>
      </div>
    </Sheet>
  )
}
