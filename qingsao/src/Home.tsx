import { useEffect, useRef, useState } from 'react'
import {
  Camera,
  Image,
  ChevronDown,
  ShieldCheck,
  CircleHelp,
  Settings as Gear,
  Search,
  ArrowDown,
  LayoutGrid,
  Menu,
  Ellipsis,
  Check,
  X,
  FileDown,
  PenLine,
  Trash2,
  FolderOpen,
  Download,
  Smartphone,
  Package,
  ScanLine,
} from 'lucide-react'
import { asset, preference, remember, isFile, type Settings, type Summary } from './store'
import { Sheet, Rename, Confirm, paperLabels, qualityLabels, switcher } from './ui'
type Props = {
  records: Summary[]
  ready: boolean
  camera: () => void
  album: () => void
  open: (record: Summary, exportNow?: boolean) => void
  rename: (item: Summary, title: string) => void
  remove: (item: Summary) => void
  settings: Settings
  setSettings: (v: Settings) => void
}
function Info({ close }: { close: () => void }) {
  return (
    <Sheet title="使用帮助" close={close}>
      <div className="help">
        <h3>怎样拍得更清楚？</h3>
        <p>
          把纸张放在颜色有反差的平面上，避开反光和手影。尽量正对纸张，留出四周边缘，等文字对焦清楚再按快门。
        </p>
        <h3>怎样调整扫描效果？</h3>
        <p>
          点「裁剪」拖动四角，确认后自动拉正。文字偏灰可用「智能增强」或「黑白」，照片和插画建议选「原图」。
        </p>
        <h3>怎样合成多页 PDF？</h3>
        <p>
          从相册一次选多张，或在编辑页点「添加页」。在「更多」里调整顺序，最后点「导出 PDF」选择纸张和清晰度。
        </p>
        {!isFile && (
          <>
            <h3>如何提取文字？</h3>
            <p>
              在「更多」中选择「提取文字」。支持简体中文和英文印刷体，可复制识别结果。请核对数字和专有名词。
            </p>
          </>
        )}
        {window.MiaoAndroid && (
          <>
            <h3>导出的 PDF 在哪里？</h3>
            <p>打开系统文件管理器，进入下载目录中的「喵扫」文件夹。也可以在导出成功后直接点「分享」。</p>
          </>
        )}
        {!window.MiaoAndroid && !isFile && (
          <>
            <h3>如何添加到手机桌面？</h3>
            <p>
              用 Safari 打开后点分享，或在安卓 Chrome
              菜单里选择「添加到主屏幕」。首次打开请保持联网，等待应用资源缓存完成。
            </p>
          </>
        )}
        <h3>扫描件保存在什么地方？</h3>
        <p>
          原图和编辑结果仅保存在本机的应用数据中。清理数据、卸载或退出无痕浏览可能导致丢失，请将重要文件导出备份。
        </p>
      </div>
    </Sheet>
  )
}
function SettingsPanel({
  settings: s,
  setSettings: set,
  close,
}: {
  settings: Settings
  setSettings: Props['setSettings']
  close: () => void
}) {
  const releases = window.releases
  return (
    <Sheet title="设置" close={close}>
      <div className="rows">
        {(
          [
            ['detect', '自动裁边'],
            ['enhance', '默认智能增强'],
            ['examples', '显示样例文档'],
          ] as const
        ).map(([key, label]) => (
          <button
            className="row"
            key={key}
            role="switch"
            aria-checked={s[key]}
            onClick={() => set({ ...s, [key]: !s[key] })}
          >
            {label}
            <span className="toggle" />
          </button>
        ))}
      </div>
      {switcher('默认纸张', paperLabels, s.paper, (paper) => set({ ...s, paper }))}
      {switcher('默认清晰度', qualityLabels, s.quality, (quality) => set({ ...s, quality }))}
      {!window.MiaoAndroid && !isFile && releases && (
        <div className="rows downloads">
          {releases.android && (
            <a className="row" href={releases.android} download>
              <Smartphone />
              下载安卓安装包
              <Download />
            </a>
          )}
          {releases.offline && (
            <a className="row" href={releases.offline} download="喵扫离线版.html">
              <Download />
              下载单文件离线版（不含文字识别）
            </a>
          )}
          {releases.source && (
            <a className="row" href={releases.source} download>
              <Package />
              下载应用源码
              <Download />
            </a>
          )}
        </div>
      )}
      <p className="note small">图片只在本机处理。请及时导出重要文件，清除应用数据将同时删除扫描件。</p>
    </Sheet>
  )
}
function Banner({ camera, album }: Pick<Props, 'camera' | 'album'>) {
  return (
    <section className="banner">
      <div className="ribbon"></div>
      <div className="art" aria-hidden="true">
        <div className="brackets">
          {[0, 1, 2, 3].map((n) => (
            <i key={n} />
          ))}
        </div>
        {[0, 1].map((i) => (
          <svg key={i} viewBox="0 0 36 36" className={'star star' + i}>
            <path d="M16.4 2Q18-2 19.6 2C22.6 12 24 13.4 34 16.4Q38 18 34 19.6C24 22.6 22.6 24 19.6 34Q18 38 16.4 34C13.4 24 12 22.6 2 19.6Q-2 18 2 16.4C12 13.4 13.4 12 16.4 2" />
          </svg>
        ))}
        <img src={asset('camera.webp')} alt="" fetchPriority="high" />
      </div>
      <div className="banner-text">
        <h1>扫描转 PDF</h1>
        <p>
          自动裁边 <b>·</b> 智能增强 <b>·</b> 高清导出
        </p>
        <div className="scan-actions">
          <button className="dark" onClick={camera}>
            <Camera />
            拍照扫描
          </button>
          <button className="white" onClick={album}>
            <Image />
            相册导入
          </button>
        </div>
      </div>
    </section>
  )
}
const orders = ['最近编辑', '名称排序', '页数最多']
function displayDate(n: number) {
  const d = new Date(n)
  const pad = (n: number) => String(n).padStart(2, '0')
  return (
    d.getFullYear() +
    '.' +
    pad(d.getMonth() + 1) +
    '.' +
    pad(d.getDate()) +
    '  ' +
    pad(d.getHours()) +
    ':' +
    pad(d.getMinutes())
  )
}
export default function Home(props: Props) {
  const { settings: s, setSettings: set, records, open, ready } = props
  const [q, query] = useState(''),
    [sort, order] = useState(() => preference('sort', 0))
  const [dropdown, drop] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const [panel, show] = useState<'settings' | 'help' | 'item' | 'rename' | 'remove' | null>(null)
  const [item, select] = useState<Summary>()
  const close = () => show(null)
  useEffect(() => {
    const outside = (e: Event) => {
      if (!wrap.current?.contains(e.target as Node)) drop(false)
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') drop(false)
    }
    if (dropdown) {
      document.addEventListener('pointerdown', outside)
      document.addEventListener('keydown', key)
    }
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', key)
    }
  }, [dropdown])
  const display = records
    .filter((r) => r.title.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) =>
      sort === 1
        ? a.title.localeCompare(b.title, 'zh')
        : (sort === 2 ? b.count - a.count : 0) || b.updated - a.updated,
    )
  return (
    <>
      <header className="top">
        <div className="shell">
          <div className="brand">
            <img src={asset('icon.svg')} alt="" />
            喵扫
          </div>
          <div className="tools">
            <span className="privacy">
              <ShieldCheck />
              仅本机存储
            </span>
            <span className="divider" />
            <button className="icon" title="使用帮助" aria-label="使用帮助" onClick={() => show('help')}>
              <CircleHelp />
            </button>
            <button className="icon" title="设置" aria-label="设置" onClick={() => show('settings')}>
              <Gear />
            </button>
          </div>
        </div>
      </header>
      <main className="shell library">
        <Banner camera={props.camera} album={props.album} />
        <div className="library-head">
          <h2>我的文档</h2>
          <div className="library-tools">
            <label className="search">
              <Search />
              <input
                placeholder="搜索文档"
                aria-label="搜索文档"
                value={q}
                onChange={(e) => query(e.target.value)}
              />
              {q && (
                <button aria-label="清空搜索" onClick={() => query('')}>
                  <X />
                </button>
              )}
            </label>
            <div className="sort" ref={wrap}>
              <button
                className="sort-value"
                aria-expanded={dropdown}
                aria-label={'排序，' + orders[sort]}
                onClick={() => drop(!dropdown)}
              >
                <ArrowDown />
                {orders[sort]}
                <ChevronDown />
              </button>
              {dropdown && (
                <div className="menu">
                  {orders.map((label, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        order(i)
                        remember('sort', i)
                        drop(false)
                      }}
                    >
                      {label}
                      {i === sort && <Check />}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="view">
              {(['grid', 'list'] as const).map((layout, i) => (
                <button
                  key={layout}
                  aria-label={i ? '列表视图' : '网格视图'}
                  aria-pressed={s.layout === layout}
                  onClick={() => set({ ...s, layout })}
                >
                  {i ? <Menu /> : <LayoutGrid />}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className={'records ' + s.layout}>
          {display.map((r) => (
            <article key={r.id} className="record">
              <button className="record-main" aria-label={'打开' + r.title} onClick={() => open(r)}>
                <div className={'well ' + (r.sample || 'user')}>
                  <img alt="" draggable="false" src={r.cover} />
                  <span className="badge">{r.count} 页</span>
                </div>
                <div className="caption">
                  <strong>{r.title}</strong>
                  <span>{r.sample ? '样例文档' : displayDate(r.updated)}</span>
                </div>
              </button>
              <button
                aria-label={r.title + '的更多操作'}
                className="icon overflow"
                onClick={() => {
                  select(r)
                  show('item')
                }}
              >
                <Ellipsis />
              </button>
            </article>
          ))}
        </div>
        {ready && !display.length && (
          <div className="empty">
            {q ? (
              <>
                <FolderOpen />
                没有匹配的文档
                <button className="soft" onClick={() => query('')}>
                  清空搜索
                </button>
              </>
            ) : (
              <>
                <ScanLine />
                拍照或导入图片，开始第一次扫描
              </>
            )}
          </div>
        )}
      </main>
      {panel === 'help' && <Info close={close} />}
      {panel === 'settings' && <SettingsPanel settings={s} setSettings={set} close={close} />}
      {item && panel === 'item' && (
        <Sheet title={item.title} close={close}>
          <div className="rows">
            <button
              className="row"
              onClick={() => {
                close()
                open(item, true)
              }}
            >
              <FileDown />
              导出 PDF
            </button>
            <button className="row" onClick={() => show('rename')}>
              <PenLine />
              重命名
            </button>
            <button className="row danger" onClick={() => show('remove')}>
              <Trash2 />
              删除文档
            </button>
          </div>
        </Sheet>
      )}
      {item && panel === 'rename' && (
        <Rename
          close={close}
          name={item.title}
          save={(name) => {
            close()
            props.rename(item, name)
          }}
        />
      )}
      {item && panel === 'remove' && (
        <Confirm
          close={close}
          title="删除文档？"
          info={'将从本机移除「' + item.title + '」，此操作无法撤销。'}
          yes={() => {
            close()
            props.remove(item)
          }}
        />
      )}
    </>
  )
}
