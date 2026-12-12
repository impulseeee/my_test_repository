import { useState, useEffect, useRef } from 'react'
import {
  Camera,
  Image,
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
  PenLine,
  Upload,
  Crop as CropIcon,
  RotateCw,
  Blend,
  SlidersHorizontal,
  Ellipsis,
  Trash2,
  ScanText,
  ArrowLeft,
  ArrowRight,
  Scan,
  Maximize,
  Download,
  Undo2,
  X,
  LoaderCircle,
  RefreshCcw,
} from 'lucide-react'
import { Sheet, Rename, Confirm, useUrl } from './ui'
import { full, isFile, type Look, type Page, type Scan as Document } from './store'
import { edited, render, neutral } from './render'
import { download, OcrPanel } from './Export'
import { recognize } from './ocr'
import Crop from './Crop'
type Props = {
  doc: Document
  index: number
  select: (index: number) => void
  change: (doc: Document, index?: number) => void
  close: () => void
  album: () => void
  camera: () => void
  exportPDF: () => void
  toast: (s: string) => void
  working: (s: string) => void
}
type Tool = 'crop' | 'filter' | 'adjust'
type Panel = 'more' | 'delete' | 'add' | 'rename' | 'ocr' | 'read' | 'zoom'
const filters = { original: '原图', enhance: '智能增强', gray: '灰度', bw: '黑白' }
const params = (page: Page): Look => ({
  quad: page.quad,
  turns: page.turns,
  filter: page.filter,
  brightness: page.brightness,
  contrast: page.contrast,
})
function View({ page, look, zoom }: { page: Page; look?: Look; zoom?: () => void }) {
  const [preview, set] = useState<Blob>()
  const [err, fail] = useState(false)
  const url = useUrl(preview || page.preview)
  useEffect(() => {
    if (!look) {
      set(undefined)
      return
    }
    let canceled = false
    const interval = window.setTimeout(() => {
      void render(page.source, look, 1024)
        .then((result) => {
          if (!canceled) set(result.preview)
        })
        .catch(() => {
          if (!canceled) fail(true)
        })
    }, 110)
    return () => {
      canceled = true
      clearTimeout(interval)
    }
  }, [look, page])
  return (
    <>
      {err && <span role="alert">无法预览</span>}
      <img
        className="scan-img"
        alt="扫描预览"
        src={url}
        draggable="false"
        onClick={zoom}
        style={{ cursor: zoom ? 'zoom-in' : 'auto' }}
      />
    </>
  )
}
function Zoom({ page, close }: { page: Page; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [fullSize, set] = useState<Blob>()
  const url = useUrl(fullSize || page.preview)
  useEffect(() => {
    const modal = ref.current!
    modal.showModal()
    let closed = false
    void render(page.source, page, 3000, 0.965)
      .then((x) => {
        if (!closed) set(x.preview)
      })
      .catch(() => {})
    return () => {
      closed = true
      modal.close()
    }
  }, [page])
  const [large, enlarge] = useState(false)
  return (
    <dialog className="zoom" ref={ref} onCancel={close}>
      <button className="icon" aria-label="关闭预览" onClick={close}>
        <X />
      </button>
      <img src={url} alt="高清预览" onClick={() => enlarge(!large)} className={large ? 'big' : ''} />
    </dialog>
  )
}
export default function Editor(props: Props) {
  const { doc, index, select, change, close, album, camera, exportPDF, toast, working } = props
  const page = doc.pages[index],
    total = doc.pages.length
  const [tool, show] = useState<Tool>()
  const [draft, update] = useState<Look>(params(page))
  const [panel, popup] = useState<Panel>()
  const [applyAll, setAll] = useState(false)
  const [progress, report] = useState(0)
  const [text, result] = useState('')
  const [past, stash] = useState<{ doc: Document; index: number }[]>([])
  const cancel = useRef<AbortController | undefined>(undefined)
  const dismiss = () => popup(undefined)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const current = useRef<HTMLButtonElement>(null)
  const leave = () => {
    if (panel) {
      cancel.current?.abort()
      dismiss()
    } else if (tool) show(undefined)
    else close()
  }
  useEffect(() => {
    current.current?.scrollIntoView({ inline: 'nearest', block: 'nearest' })
  }, [index, tool, total])
  useEffect(() => {
    const back = (e: Event) => {
      e.preventDefault()
      leave()
    }
    const key = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open],.busy')) return
      if (e.key === 'Escape') leave()
      if (!tool && e.key === 'ArrowLeft' && index > 0) select(index - 1)
      if (!tool && e.key === 'ArrowRight' && index < total - 1) select(index + 1)
    }
    window.addEventListener('miaoback', back)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('miaoback', back)
      window.removeEventListener('keydown', key)
    }
  })
  function save(pages: Page[], at = index) {
    stash((old) => [...old.slice(-7), { doc, index }])
    change({ ...doc, pages }, at)
  }
  function edit(t: Tool) {
    update(params(page))
    setAll(false)
    show(t)
  }
  async function commit(look: Look, all = false) {
    working('正在处理')
    try {
      const pages = [...doc.pages]
      for (let i = 0; i < total; i++) {
        if (i !== index && !all) continue
        if (all) working('正在处理 ' + (i + 1) + ' / ' + total)
        const next =
          i === index
            ? look
            : {
                ...params(pages[i]),
                ...(tool === 'filter'
                  ? { filter: look.filter }
                  : { contrast: look.contrast, brightness: look.brightness }),
              }
        pages[i] = await edited(pages[i], next)
      }
      save(pages)
      show(undefined)
    } catch {
      toast('处理失败，请用较小的图片重试')
    } finally {
      working('')
    }
  }
  function move(dir: number) {
    const to = index + dir
    if (to < 0 || to >= total) return
    const pages = doc.pages.slice()
    pages.splice(index, 1)
    pages.splice(to, 0, page)
    save(pages, to)
    dismiss()
  }
  async function saveImage() {
    dismiss()
    working('正在导出图片')
    try {
      const { preview } = await render(page.source, page, 3600, 0.96)
      await download(preview, doc.title + '-' + (index + 1) + '.jpg')
      toast('已导出第 ' + (index + 1) + ' 页')
    } catch {
      toast('保存图片失败，请检查可用空间')
    } finally {
      working('')
    }
  }
  async function ocr() {
    const task = new AbortController()
    cancel.current = task
    report(0)
    popup('ocr')
    try {
      const { preview } = await render(page.source, page, 2400, 0.96)
      if (task.signal.aborted) return
      const s = await recognize(preview, report, task.signal)
      if (task.signal.aborted) return
      if (s.trim()) {
        result(s.trim())
        popup('read')
      } else {
        dismiss()
        toast('未识别到文字，请裁剪后重试')
      }
    } catch (error) {
      if (!task.signal.aborted) {
        dismiss()
        toast((error as Error).message || '识别失败，请重试')
      }
    }
  }
  return (
    <main className="editor">
      <div className="edit-top">
        <button className="icon" aria-label={tool ? '取消编辑' : '返回文档'} onClick={leave}>
          {tool ? <X /> : <ChevronLeft />}
        </button>
        {tool ? (
          <strong>{tool === 'crop' ? '裁剪校正' : tool === 'filter' ? '滤镜' : '调节'}</strong>
        ) : (
          <button className="doc-title" onClick={() => popup('rename')}>
            <strong>{doc.title}</strong>
            <PenLine size={16} />
          </button>
        )}
        {tool ? (
          <button className="primary" onClick={() => commit(draft, applyAll)}>
            <Check />
            完成
          </button>
        ) : (
          <button className="primary" onClick={exportPDF}>
            <Upload />
            导出 PDF
          </button>
        )}
      </div>
      <div
        className="workspace"
        onTouchStart={(e) => {
          if (!tool && e.touches.length === 1)
            touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }
        }}
        onTouchEnd={(e) => {
          const start = touch.current
          touch.current = null
          if (!start) return
          const x = e.changedTouches[0].clientX - start.x,
            y = e.changedTouches[0].clientY - start.y
          if (Math.abs(x) > 55 && Math.abs(x) > Math.abs(y) * 1.5)
            select(Math.max(0, Math.min(total - 1, index + (x < 0 ? 1 : -1))))
        }}
      >
        {tool === 'crop' ? (
          <Crop image={page.source} quad={draft.quad} onChange={(quad) => update({ ...draft, quad })} />
        ) : (
          <View
            key={page.id + String(tool)}
            page={page}
            look={tool ? draft : undefined}
            zoom={tool ? undefined : () => popup('zoom')}
          />
        )}
        {!tool && total > 1 && (
          <>
            <button
              className="step prev"
              aria-label="上一页"
              disabled={!index}
              onClick={() => select(index - 1)}
            >
              <ChevronLeft />
            </button>
            <button
              className="step next"
              aria-label="下一页"
              disabled={index === total - 1}
              onClick={() => select(index + 1)}
            >
              <ChevronRight />
            </button>
          </>
        )}
      </div>
      {!tool ? (
        <div className="film">
          <div className="film-inner">
            {doc.pages.map((p, i) => (
              <button
                key={p.id}
                className="mini"
                ref={index === i ? current : undefined}
                aria-label={'第 ' + (i + 1) + ' 页'}
                aria-current={index === i}
                onClick={() => select(i)}
              >
                <img src={p.thumbnail} alt="" />
                <span>{i + 1}</span>
              </button>
            ))}
            <button className="add" onClick={() => popup('add')}>
              <Plus />
              添加页
            </button>
          </div>
        </div>
      ) : null}
      <div className="dock">
        {!tool ? (
          <div className="commands">
            <button onClick={() => edit('crop')}>
              <CropIcon />
              裁剪
            </button>
            <button onClick={() => commit({ ...params(page), turns: (page.turns + 1) % 4 })}>
              <RotateCw />
              旋转
            </button>
            <button onClick={() => edit('filter')}>
              <Blend />
              滤镜
            </button>
            <button onClick={() => edit('adjust')}>
              <SlidersHorizontal />
              调节
            </button>
            <button onClick={() => popup('more')}>
              <Ellipsis />
              更多
            </button>
          </div>
        ) : (
          <div className="subtools">
            {tool === 'crop' && (
              <>
                <p>拖动四角对齐纸张，完成后自动校正透视</p>
                <div className="crop-controls">
                  <button className="soft" onClick={() => update({ ...draft, quad: page.auto })}>
                    <Scan />
                    自动裁边
                  </button>
                  <button className="soft" onClick={() => update({ ...draft, quad: full })}>
                    <Maximize />
                    全图
                  </button>
                </div>
              </>
            )}
            {tool === 'filter' && (
              <div className="filter-options">
                {(Object.keys(filters) as (keyof typeof filters)[]).map((k) => (
                  <button
                    key={k}
                    aria-pressed={draft.filter === k}
                    onClick={() => update({ ...draft, filter: k })}
                  >
                    {filters[k]}
                  </button>
                ))}
              </div>
            )}
            {tool === 'adjust' && (
              <div className="sliders">
                {(['brightness', 'contrast'] as const).map((key, i) => (
                  <label key={key}>
                    {i ? '对比度' : '亮度'}
                    <input
                      type="range"
                      min="-50"
                      max="50"
                      value={draft[key]}
                      onChange={(e) => update({ ...draft, [key]: Number(e.target.value) })}
                    />
                    <span>{draft[key]}</span>
                  </label>
                ))}
                <button onClick={() => update({ ...draft, brightness: 0, contrast: 0 })}>重置</button>
              </div>
            )}
            {tool !== 'crop' && total > 1 && (
              <label className="apply-all">
                <input type="checkbox" checked={applyAll} onChange={(e) => setAll(e.target.checked)} />
                应用到全部 {total} 页
              </label>
            )}
          </div>
        )}
      </div>
      {panel === 'zoom' && <Zoom page={page} close={dismiss} />}
      {panel === 'add' && (
        <Sheet title="添加页" close={dismiss}>
          <div className="rows">
            <button
              className="row"
              onClick={() => {
                dismiss()
                camera()
              }}
            >
              <Camera />
              拍照扫描
            </button>
            <button
              className="row"
              onClick={() => {
                dismiss()
                album()
              }}
            >
              <Image />
              相册导入
            </button>
          </div>
        </Sheet>
      )}
      {panel === 'rename' && (
        <Rename
          name={doc.title}
          close={dismiss}
          save={(title) => {
            dismiss()
            change({ ...doc, title })
          }}
        />
      )}
      {panel === 'more' && (
        <Sheet title={'第 ' + (index + 1) + ' 页 / 共 ' + total + ' 页'} close={dismiss}>
          {total > 1 && (
            <div className="actions move">
              <button className="soft" disabled={index === 0} onClick={() => move(-1)}>
                <ArrowLeft />
                前移一页
              </button>
              <button className="soft" disabled={index === total - 1} onClick={() => move(1)}>
                后移一页
                <ArrowRight />
              </button>
            </div>
          )}
          <div className="rows">
            {!isFile && (
              <button className="row" onClick={ocr}>
                <ScanText />
                提取文字
              </button>
            )}
            <button className="row" onClick={saveImage}>
              <Download />
              保存本页为图片
            </button>
            {past.length > 0 && (
              <button
                className="row"
                onClick={() => {
                  const prev = past[past.length - 1]
                  stash(past.slice(0, -1))
                  change({ ...doc, pages: prev.doc.pages }, prev.index)
                  dismiss()
                }}
              >
                <Undo2 />
                撤销上一步
              </button>
            )}
            <button
              className="row"
              onClick={() => {
                dismiss()
                void commit(neutral)
              }}
            >
              <RefreshCcw />
              恢复原图
            </button>
            {total > 1 && (
              <button className="row danger" onClick={() => popup('delete')}>
                <Trash2 />
                删除本页
              </button>
            )}
          </div>
        </Sheet>
      )}
      {panel === 'delete' && (
        <Confirm
          title={'删除第 ' + (index + 1) + ' 页？'}
          info="其余页面将自动重新编号。"
          close={dismiss}
          yes={() => {
            save(
              doc.pages.filter((p) => p.id !== page.id),
              Math.min(total - 2, index),
            )
            dismiss()
          }}
        />
      )}
      {panel === 'ocr' && (
        <Sheet title="正在提取文字" close={leave}>
          <div className="result">
            <LoaderCircle className="spin" />
            <span>{Math.round(progress * 100)}%</span>
          </div>
          <p className="note">
            {window.MiaoAndroid
              ? '正在本机识别中英文印刷体。'
              : '首次识别需要下载约 9 MB 的语言和识别组件。图片留在本机。'}
          </p>
          <div className="actions">
            <button className="soft" onClick={leave}>
              取消
            </button>
          </div>
        </Sheet>
      )}
      {panel === 'read' && <OcrPanel close={dismiss} text={text} />}
    </main>
  )
}
