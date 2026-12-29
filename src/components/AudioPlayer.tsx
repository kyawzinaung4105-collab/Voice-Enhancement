import { useEffect, useRef, useState } from 'react'

interface Props {
  audioBuffer: AudioBuffer
  peaks: Float32Array
  muted?: boolean
}

function formatTime(seconds: number): string {
  if (!isFinite(seconds) || seconds < 0) seconds = 0
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}

export default function AudioPlayer({ audioBuffer, peaks, muted = false }: Props) {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [url, setUrl] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)

  useEffect(() => {
    const blob = audioBufferToWavBlob(audioBuffer)
    const objectUrl = URL.createObjectURL(blob)
    setUrl(objectUrl)
    setPlaying(false)
    setTime(0)
    return () => {
      URL.revokeObjectURL(objectUrl)
    }
  }, [audioBuffer])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const parent = canvas.parentElement as HTMLElement
    const resize = () => {
      const width = parent.clientWidth
      const dpr = window.devicePixelRatio || 1
      canvas.width = width * dpr
      canvas.height = parent.clientHeight * dpr
      canvas.style.width = `${width}px`
      canvas.style.height = `${parent.clientHeight}px`
      draw(canvas, peaks, time, duration)
    }
    resize()
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [peaks, time, duration])

  function draw(canvas: HTMLCanvasElement, peakData: Float32Array, progress: number, dur: number) {
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const w = canvas.width
    const h = canvas.height
    ctx.clearRect(0, 0, w, h)
    const playedRatio = dur > 0 ? progress / dur : 0
    const bars = peakData.length
    const barW = w / bars
    for (let i = 0; i < bars; i++) {
      const p = Math.max(2, peakData[i] * h * 0.92)
      const x = i * barW
      ctx.fillStyle = i / bars <= playedRatio ? '#059669' : '#d1d5db'
      ctx.fillRect(x, (h - p) / 2, Math.max(1, barW * 0.8), p)
    }
  }

  const seek = (e: React.MouseEvent<HTMLDivElement>) => {
    const audio = audioRef.current
    if (!audio || duration <= 0) return
    const rect = e.currentTarget.getBoundingClientRect()
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width))
    audio.currentTime = ratio * duration
    setTime(audio.currentTime)
  }

  const toggle = () => {
    const audio = audioRef.current
    if (!audio) return
    if (audio.paused) {
      audio.play()
    } else {
      audio.pause()
    }
  }

  return (
    <div className="w-full">
      <audio
        ref={audioRef}
        src={url ?? undefined}
        muted={muted}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || audioBuffer.duration)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
      />
      <div className="flex items-center gap-4">
        <button
          onClick={toggle}
          disabled={!url}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white shadow-sm transition hover:bg-emerald-500 active:scale-95 disabled:opacity-40"
          aria-label={playing ? 'Pause' : 'Play'}
        >
          {playing ? <PauseIcon /> : <PlayIcon />}
        </button>
        <div
          className="relative h-16 flex-1 cursor-pointer select-none overflow-hidden rounded-xl bg-gray-100 px-0"
          onClick={seek}
        >
          <canvas ref={canvasRef} className="block h-full w-full" />
        </div>
        <div className="w-20 shrink-0 text-right font-mono text-sm tabular-nums text-gray-600">
          {formatTime(time)} / {formatTime(duration || audioBuffer.duration)}
        </div>
      </div>
    </div>
  )
}

function PlayIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
      <path d="M8 5.14v13.72c0 .8.87 1.3 1.56.88l10.54-6.86a1.04 1.04 0 0 0 0-1.76L9.56 4.26A1.04 1.04 0 0 0 8 5.14z" />
    </svg>
  )
}

function PauseIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
      <path d="M7 5h4v14H7zM13 5h4v14h-4z" />
    </svg>
  )
}

function audioBufferToWavBlob(buffer: AudioBuffer): Blob {
  return new Blob([encodeWav(buffer)], { type: 'audio/wav' })
}

function encodeWav(buffer: AudioBuffer): ArrayBuffer {
  const numChannels = Math.min(buffer.numberOfChannels, 2)
  const sampleRate = buffer.sampleRate
  const blockAlign = numChannels * 2
  const dataLength = buffer.length * blockAlign
  const out = new ArrayBuffer(44 + dataLength)
  const view = new DataView(out)
  const writeString = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i))
  }
  writeString(0, 'RIFF')
  view.setUint32(4, 36 + dataLength, true)
  writeString(8, 'WAVE')
  writeString(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, numChannels, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * blockAlign, true)
  view.setUint16(32, blockAlign, true)
  view.setUint16(34, 16, true)
  writeString(36, 'data')
  view.setUint32(40, dataLength, true)
  const channels: Float32Array[] = []
  for (let c = 0; c < numChannels; c++) channels.push(buffer.getChannelData(c))
  let offset = 44
  for (let i = 0; i < buffer.length; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]))
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true)
      offset += 2
    }
  }
  return out
}
