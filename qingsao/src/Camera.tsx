import { useEffect, useRef, useState } from 'react'
import {
  Camera as CameraIcon,
  CameraOff,
  Image as Album,
  LoaderCircle,
  RefreshCw,
  SwitchCamera,
  X,
  Zap,
  ZapOff,
} from 'lucide-react'
import { detectDocument, type Quad } from './vision'
import './Camera.css'

type CameraProps = {
  onClose: () => void
  onCapture: (file: File) => void
  onAlbum: () => void
}

const errors = {
  denied: ['无法访问相机', '请在浏览器设置中允许使用相机，然后重试。'],
  unsupported: ['当前浏览器不支持实时取景', '请使用手机浏览器打开安全连接，或从相册导入。'],
  missing: ['未检测到相机', '可以从相册导入照片，或连接相机后重试。'],
  busy: ['暂时无法使用相机', '请关闭其他正在使用相机的应用，然后重试。'],
}
type CameraState = 'starting' | 'ready' | keyof typeof errors
type Source = { facing?: 'environment' | 'user'; device?: string }

// Probe a small copy of the frame a few times a second. The high resolution
// still is detected separately, so the guide can never clip the captured file.
function watchPaper(video: HTMLVideoElement, draw: (q: Quad | null) => void) {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return
  let timer: number
  let previous: Quad | null = null
  const sample = () => {
    const started = performance.now()
    const w = video.videoWidth,
      h = video.videoHeight
    if (w && h && video.readyState >= 2 && !document.hidden) {
      const scale = Math.min(1, 340 / Math.max(w, h))
      const width = Math.round(w * scale),
        height = Math.round(h * scale)
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
      }
      try {
        ctx.drawImage(video, 0, 0, width, height)
        const q = detectDocument(ctx.getImageData(0, 0, width, height))
        if (q.every((p, i) => p.x === Number(i === 1 || i === 2) && p.y === Number(i >= 2))) {
          previous = null
        } else {
          const last = previous
          if (last && q.every((p, i) => Math.hypot(p.x - last[i].x, p.y - last[i].y) < 0.04)) {
            q.forEach((p, i) => {
              p.x = (p.x + last[i].x) / 2
              p.y = (p.y + last[i].y) / 2
            })
          }
          previous = q
        }
        draw(previous)
      } catch {
        // Some browsers block reading preview pixels but allow photography.
        draw(null)
        return
      }
    }
    timer = window.setTimeout(sample, Math.max(240, (performance.now() - started) * 5))
  }
  timer = window.setTimeout(sample, 120)
  return () => window.clearTimeout(timer)
}

async function takePhoto(video: HTMLVideoElement, track: MediaStreamTrack) {
  // Use full sensor resolution where available. Safari and Firefox can
  // encode the original stream frame without resizing it to the screen.
  const { ImageCapture } = window as Window & {
    ImageCapture?: new (track: MediaStreamTrack) => { takePhoto: () => Promise<Blob> }
  }
  if (ImageCapture) {
    try {
      const blob = await new ImageCapture(track).takePhoto()
      if (blob.size && blob.type === 'image/jpeg') return blob
    } catch {
      /* Not every video track supports taking a still. */
    }
  }
  if (track.readyState !== 'live' || video.readyState < 2) return null
  const canvas = document.createElement('canvas')
  canvas.width = video.videoWidth
  canvas.height = video.videoHeight
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.drawImage(video, 0, 0)
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.97))
}

export default function Camera({ onClose, onCapture, onAlbum }: CameraProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const track = useRef<MediaStreamTrack | null>(null)
  const [source, setSource] = useState<Source>({})
  const [alternate, setAlternate] = useState<Source>()
  const [visible, setVisible] = useState(!document.hidden)
  const [state, setState] = useState<CameraState>('starting')
  const [light, setLight] = useState<boolean>()
  const [shooting, setShooting] = useState(false)
  const [notice, setNotice] = useState('')
  const [quad, setQuad] = useState<Quad | null>(null)
  const [ratio, setRatio] = useState(0.75)
  const canUseNative = navigator.maxTouchPoints > 0 || window.matchMedia('(pointer: coarse)').matches

  useEffect(() => {
    const modal = dialog.current!
    if (modal.showModal) modal.showModal()
    else modal.setAttribute('open', '')
    const update = () => setVisible(!document.hidden)
    document.addEventListener('visibilitychange', update)
    return () => {
      document.removeEventListener('visibilitychange', update)
      modal.close?.()
    }
  }, [])

  useEffect(() => {
    const player = video.current!
    setState('starting')
    setLight(undefined)
    setAlternate(undefined)
    setQuad(null)
    setNotice('')
    setShooting(false)
    if (!visible) return
    const media = navigator.mediaDevices
    if (!media?.getUserMedia) {
      setState('unsupported')
      return
    }
    let disposed = false
    let stream: MediaStream | undefined
    const release = () => {
      if (player.srcObject === stream) {
        player.srcObject = null
        track.current = null
      }
      stream?.getTracks().forEach((t) => t.stop())
    }
    const start = async () => {
      if (disposed) return
      try {
        const quality = { width: { ideal: 4096 }, height: { ideal: 3072 } }
        const selection = source.facing
          ? { facingMode: { exact: source.facing } }
          : source.device
            ? { deviceId: { exact: source.device } }
            : { facingMode: { ideal: 'environment' } }
        try {
          stream = await media.getUserMedia({ video: { ...quality, ...selection }, audio: false })
        } catch (error) {
          if (
            disposed ||
            !source.device ||
            !source.facing ||
            !(error instanceof DOMException) ||
            !['OverconstrainedError', 'NotFoundError'].includes(error.name)
          )
            throw error
          stream = await media.getUserMedia({
            video: { ...quality, deviceId: { exact: source.device } },
            audio: false,
          })
        }
        if (disposed) return release()
        const camera = stream.getVideoTracks()[0]
        track.current = camera
        camera.onended = () => {
          if (!disposed) {
            release()
            setState('busy')
          }
        }
        player.srcObject = stream
        await player.play()
        if (disposed || camera.readyState !== 'live') return
        if (player.videoHeight) setRatio(player.videoWidth / player.videoHeight)
        setState('ready')
        const caps = camera.getCapabilities?.() as (MediaTrackCapabilities & { torch?: boolean }) | undefined
        if (caps?.torch) setLight(false)
        const { facingMode, deviceId } = camera.getSettings()
        media
          .enumerateDevices?.()
          .then((devices) => {
            if (disposed) return
            const cameras = devices.filter((d) => d.kind === 'videoinput')
            const next = cameras[(cameras.findIndex((d) => d.deviceId === deviceId) + 1) % cameras.length]
            if (cameras.length > 1 && next) {
              const facing =
                facingMode === 'user' ? 'environment' : facingMode === 'environment' ? 'user' : undefined
              setAlternate({ device: next.deviceId, facing })
            }
          })
          .catch(() => {
            /* The stream is still usable without the device list. */
          })
      } catch (error) {
        release()
        if (disposed) return
        const name = error instanceof Error ? error.name : ''
        setState(
          ['NotAllowedError', 'SecurityError'].includes(name)
            ? 'denied'
            : ['NotFoundError', 'OverconstrainedError'].includes(name)
              ? 'missing'
              : 'busy',
        )
      }
    }
    // Do not request permission twice when React replays effects in development.
    void Promise.resolve().then(start)
    return () => {
      disposed = true
      release()
    }
  }, [source, visible])

  useEffect(() => {
    if (state === 'ready' && !shooting) return watchPaper(video.current!, setQuad)
  }, [state, shooting, source])

  async function toggleLight() {
    const camera = track.current
    if (!camera) return
    setNotice('')
    try {
      await camera.applyConstraints({ advanced: [{ torch: !light } as MediaTrackConstraintSet] })
      if (camera === track.current) setLight(!light)
    } catch {
      if (camera === track.current) setNotice('无法切换补光灯')
    }
  }

  function openAlbum() {
    // Release modal inertness before the parent clicks its own file input.
    // Keep this synchronous so the picker retains the user's activation.
    dialog.current?.close?.()
    onAlbum()
  }

  async function capture() {
    const camera = track.current
    if (!camera || shooting) return
    setShooting(true)
    setNotice('')
    const blob = await takePhoto(video.current!, camera).catch(() => null)
    if (camera !== track.current) return
    if (blob?.size) onCapture(new File([blob], '扫描.jpg', { type: blob.type }))
    else setNotice('拍摄失败，请重试或从相册导入')
    setShooting(false)
  }

  const failure = state === 'starting' || state === 'ready' ? null : errors[state]
  const width = ratio * 1000
  const nativeButton = canUseNative && (
    <button type="button" className="ms-camera-native" onClick={() => fileInput.current?.click()}>
      <CameraIcon size={20} />
      使用系统相机
    </button>
  )
  return (
    <dialog
      ref={dialog}
      className="ms-camera"
      aria-label="拍照扫描"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        aria-label="系统相机拍照"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) onCapture(file)
        }}
      />
      <div className="ms-camera-head">
        <button type="button" aria-label="关闭相机" onClick={onClose}>
          <X />
        </button>
        <strong>拍照扫描</strong>
        {state === 'ready' && light !== undefined && (
          <button
            type="button"
            aria-label="补光灯"
            aria-pressed={light}
            onClick={toggleLight}
            disabled={shooting}
          >
            {light ? <Zap color="#ffdf44" fill="#ffdf44" /> : <ZapOff />}
          </button>
        )}
      </div>
      <div className="ms-camera-view">
        <video
          ref={video}
          muted
          autoPlay
          playsInline
          aria-label="相机取景"
          onResize={(e) => {
            const v = e.currentTarget
            if (v.videoHeight) setRatio(v.videoWidth / v.videoHeight)
          }}
        />
        {state === 'ready' && (
          <>
            <svg
              viewBox={`0 0 ${width} 1000`}
              aria-hidden="true"
              className="ms-camera-edge"
              fill="none"
              strokeLinejoin="round"
              strokeLinecap="round"
            >
              {quad ? (
                <polygon
                  points={quad.map((p) => `${p.x * width},${p.y * 1000}`).join(' ')}
                  fill="#ffdf441a"
                  stroke="#ffdf44"
                  strokeWidth={2.5}
                  vectorEffect="non-scaling-stroke"
                />
              ) : (
                [0, 1, 2, 3].map((n) => (
                  <path
                    key={n}
                    d="M0 55 V0 H55"
                    stroke="white"
                    strokeWidth={3}
                    vectorEffect="non-scaling-stroke"
                    transform={`translate(${width * (n % 2 ? 0.93 : 0.07)} ${n < 2 ? 70 : 930}) scale(${n % 2 ? -1 : 1} ${n < 2 ? 1 : -1})`}
                  />
                ))
              )}
            </svg>
            <div className="ms-camera-tip">
              {notice || (shooting ? '正在拍摄…' : quad ? '已识别纸张边缘' : '请将纸张完整放入画面')}
            </div>
          </>
        )}
        {state === 'starting' && (
          <div className="ms-camera-message" role="status">
            <LoaderCircle className="ms-camera-spinner" aria-hidden="true" />
            <p>正在打开相机，请允许访问</p>
            {nativeButton}
          </div>
        )}
        {failure && (
          <div className="ms-camera-message">
            <CameraOff size={34} color="#ffdf44" aria-hidden="true" />
            <div role="alert">
              <h2>{failure[0]}</h2>
              <p>{failure[1]}</p>
            </div>
            {nativeButton}
            <button type="button" className="ms-camera-album" onClick={openAlbum}>
              <Album size={20} />
              相册导入
            </button>
            {state !== 'unsupported' && (
              <button type="button" onClick={() => setSource({})}>
                <RefreshCw size={17} />
                重新尝试
              </button>
            )}
          </div>
        )}
      </div>
      {!failure && (
        <div className="ms-camera-controls">
          <button type="button" onClick={openAlbum} disabled={shooting}>
            <Album size={25} />
            相册导入
          </button>
          <button
            type="button"
            className="ms-camera-shutter"
            onClick={capture}
            disabled={state !== 'ready' || shooting}
            aria-label="拍照"
          >
            {shooting && <LoaderCircle className="ms-camera-spinner" color="#20201e" />}
          </button>
          {alternate && (
            <button type="button" onClick={() => setSource(alternate)} disabled={shooting}>
              <SwitchCamera size={27} />
              切换镜头
            </button>
          )}
        </div>
      )}
    </dialog>
  )
}
