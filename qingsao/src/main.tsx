import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './base.css'
import './home.css'
import './editor.css'
import Home from './Home'
import Editor from './Editor'
import Camera from './Camera'
import { Busy } from './ui'
import {
  examples,
  defaults,
  read,
  write,
  erase,
  library,
  summary,
  preference,
  remember,
  newTitle,
  uid,
  isFile,
  type Scan,
  type Settings,
  type Summary,
  type Page,
} from './store'
import { importPage } from './render'
import { ExportPanel } from './Export'

function App() {
  const [records, list] = useState<Summary[]>([])
  const [settings, setSettings] = useState<Settings>(() => ({ ...defaults, ...preference('settings', {}) }))
  const [hidden, hide] = useState<string[]>(() => preference('hidden', []))
  const [ready, setReady] = useState(false)
  const [doc, setDoc] = useState<Scan>()
  const [selected, select] = useState(0)
  const [revision, revise] = useState(0)
  const [camera, setCamera] = useState(false)
  const [exportDoc, setExport] = useState<Scan>()
  const [message, setMessage] = useState(''),
    [busy, working] = useState('')
  const [drag, setDrag] = useState(false)
  const album = useRef<HTMLInputElement>(null)
  const timer = useRef<number>(0)
  const toast = (s: string) => {
    window.clearTimeout(timer.current)
    setMessage(s)
    timer.current = window.setTimeout(() => setMessage(''), 3200)
  }
  useEffect(() => {
    library()
      .then(list)
      .catch(() => toast('无法读取本地记录，请检查浏览器存储权限'))
      .finally(() => setReady(true))
  }, [])
  function hideSample(id: string) {
    hide((old) => {
      const items = [...old, id]
      remember('hidden', items)
      return items
    })
  }
  function persist(doc: Scan) {
    const updated = { ...doc, updated: Date.now(), sample: undefined }
    if (doc.sample) hideSample(doc.sample)
    list((old) => [summary(updated), ...old.filter((r) => r.id !== doc.id)])
    void write(updated).then((ok) => {
      if (!ok) toast('本机存储不足，当前修改仅暂存，请及时导出')
    })
    return updated
  }
  function change(next: Scan, index = selected) {
    setDoc(persist(next))
    select(index)
  }
  async function load(r: Summary) {
    if (!r.sample) {
      const record = await read(r.id)
      if (!record) throw new Error('文档不存在')
      return record
    }
    const blob = await (await fetch(r.cover)).blob()
    const page = await importPage(blob, settings, true)
    return { id: uid(), updated: Date.now(), title: r.title, pages: [page], sample: r.sample }
  }
  async function open(r: Summary, exportNow = false) {
    working('正在打开文档')
    try {
      const next = await load(r)
      if (exportNow) setExport(next)
      else {
        select(0)
        setDoc(next)
      }
    } catch {
      toast('暂时无法打开文档，请刷新重试')
    } finally {
      working('')
    }
  }
  async function rename(r: Summary, title: string) {
    working('正在保存')
    try {
      persist({ ...(await load(r)), title })
    } catch {
      toast('重命名失败，请重试')
    } finally {
      working('')
    }
  }
  async function remove(r: Summary) {
    try {
      if (r.sample) hideSample(r.sample)
      else await erase(r.id)
      list((old) => old.filter((d) => d.id !== r.id))
      toast('文档已删除')
    } catch {
      toast('无法删除，请重试')
    }
  }
  async function add(files: File[]) {
    if (!files.length || busy) return
    setCamera(false)
    const imported: Page[] = []
    for (let i = 0; i < files.length; i++) {
      working('正在处理图片 ' + (i + 1) + ' / ' + files.length)
      try {
        imported.push(await importPage(files[i], settings))
      } catch {
        /* Report the batch total, keep good pages. */
      }
    }
    if (imported.length) {
      const previous = doc || { id: uid(), title: newTitle(), updated: Date.now(), pages: [] }
      revise((i) => i + 1)
      change({ ...previous, pages: [...previous.pages, ...imported] }, previous.pages.length)
    }
    working('')
    const errors = files.length - imported.length
    if (errors) toast(errors + ' 张图片未能读取，请尝试 JPG 或 PNG 格式')
  }
  const choose = () => {
    setCamera(false)
    album.current?.click()
  }
  const shoot = () => setCamera(true)
  const shown = settings.examples ? [...records, ...examples.filter((x) => !hidden.includes(x.id))] : records
  const close = () => {
    setDoc(undefined)
    select(0)
  }
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault()
        if (!document.querySelector('dialog[open]') && e.dataTransfer.types.includes('Files')) setDrag(true)
      }}
      onDragLeave={(e) => {
        if (!e.relatedTarget) setDrag(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setDrag(false)
        if (!document.querySelector('dialog[open]')) void add(Array.from(e.dataTransfer.files))
      }}
    >
      <input
        ref={album}
        type="file"
        aria-label="选择图片"
        hidden
        accept="image/*"
        multiple
        onChange={(e) => {
          const files = Array.from(e.target.files || [])
          e.target.value = ''
          void add(files)
        }}
      />
      <div hidden={!!doc}>
        <Home
          ready={ready}
          settings={settings}
          setSettings={(s) => {
            setSettings(s)
            remember('settings', s)
          }}
          camera={shoot}
          album={choose}
          records={shown}
          open={open}
          remove={remove}
          rename={rename}
        />
      </div>
      {doc && (
        <Editor
          key={revision}
          doc={doc}
          index={selected}
          select={select}
          change={change}
          close={close}
          album={choose}
          camera={shoot}
          exportPDF={() => setExport(doc)}
          toast={toast}
          working={working}
        />
      )}
      {camera && (
        <Camera onCapture={(file) => void add([file])} onClose={() => setCamera(false)} onAlbum={choose} />
      )}
      {exportDoc && <ExportPanel doc={exportDoc} settings={settings} close={() => setExport(undefined)} />}
      {(busy || drag) && <Busy label={busy || '松开即可导入图片'} />}
      {message && (
        <div className="toast" role="status">
          <div>{message}</div>
        </div>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
if (import.meta.env.PROD && !isFile && !window.MiaoAndroid && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      /* Offline cache unavailable. */
    })
  })
}
