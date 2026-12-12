import { useEffect, useRef, useState, type ReactNode } from 'react'
import { LoaderCircle, X } from 'lucide-react'
export function Sheet({ title, close, children }: { title: string; close?: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    const old = document.activeElement
    d.showModal()
    d.querySelector<HTMLInputElement>('[data-focus]')?.select()
    return () => {
      d.close()
      if (old instanceof HTMLElement) old.focus({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      className="sheet"
      aria-label={title}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        close?.()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close?.()
      }}
    >
      <div className="sheet-inner">
        <div className="sheet-title">
          <h2>{title}</h2>
          {close && (
            <button aria-label="关闭" className="icon" onClick={close}>
              <X />
            </button>
          )}
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function Rename({ name, save, close }: { name: string; save: (s: string) => void; close: () => void }) {
  const [title, set] = useState(name)
  return (
    <Sheet title="重命名" close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (title.trim()) save(title.trim())
        }}
      >
        <input
          className="input"
          data-focus
          aria-label="文档名称"
          value={title}
          onChange={(e) => set(e.target.value)}
          maxLength={80}
        />
        <div className="actions">
          <button type="button" className="soft" onClick={close}>
            取消
          </button>
          <button className="primary" disabled={!title.trim()}>
            保存
          </button>
        </div>
      </form>
    </Sheet>
  )
}
export function Confirm({
  title,
  info,
  action = '删除',
  close,
  yes,
}: {
  title: string
  info: string
  action?: string
  close: () => void
  yes: () => void
}) {
  return (
    <Sheet title={title} close={close}>
      <p className="note">{info}</p>
      <div className="actions">
        <button className="soft" onClick={close}>
          取消
        </button>
        <button className="red" onClick={yes}>
          {action}
        </button>
      </div>
    </Sheet>
  )
}
export function Busy({ label }: { label: string }) {
  return (
    <div role="status" className="busy">
      <div>
        <LoaderCircle className="spin" />
        {label}
      </div>
    </div>
  )
}
export function useUrl(source: Blob) {
  const [url, set] = useState<string>()
  useEffect(() => {
    const next = URL.createObjectURL(source)
    set(next)
    return () => URL.revokeObjectURL(next)
  }, [source])
  return url
}
export function switcher<T extends string>(
  label: string,
  choices: Record<T, string>,
  value: T,
  set: (v: T) => void,
) {
  return (
    <div className="field">
      <strong>{label}</strong>
      <div className="choices">
        {(Object.keys(choices) as T[]).map((k) => (
          <button type="button" key={k} aria-pressed={value === k} onClick={() => set(k)}>
            {choices[k]}
          </button>
        ))}
      </div>
    </div>
  )
}
export const paperLabels = { auto: '原图比例', a4: 'A4', letter: 'Letter' }
export const qualityLabels = { high: '高清', normal: '标准', small: '压缩' }
