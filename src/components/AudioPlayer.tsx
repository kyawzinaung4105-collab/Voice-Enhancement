import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { Pause, Play } from 'lucide-react'

interface Props {
  audioBuffer: AudioBuffer
  peaks: Float32Array
  muted?: boolean
}

function formatTime(seconds: number): string {
  if (!isFinite(seconds) || seconds < 0) seconds = 0
  const minutes = Math.floor(seconds / 60)
  const remaining = Math.floor(seconds % 60)
  return `${minutes}:${String(remaining).padStart(2, '0')}`
}

export default function AudioPlayer({ audioBuffer, peaks, muted = false }: Props) {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [url, setUrl] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)

  useEffect(() => {
    const objectUrl = URL.createObjectURL(audioBufferToWavBlob(audioBuffer))
    setUrl(objectUrl)
    setPlaying(false)
    setTime(0)
    return () => URL.revokeObjectURL(objectUrl)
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

  function draw(canvas: HTMLCanvasElement, peakData: Float32Array, currentTime: number, totalDuration: number) {
    const context = canvas.getContext('2d')
    if (!context) return
    const width = canvas.width
    const height = canvas.height
    context.clearRect(0, 0, width, height)
    const playedRatio = totalDuration > 0 ? currentTime / totalDuration : 0
    const barWidth = width / peakData.length
    for (let index = 0; index < peakData.length; index++) {
      const amplitude = Math.max(2, peakData[index] * height * 0.9)
      const x = index * barWidth
      context.fillStyle = index / peakData.length <= playedRatio ? '#087c68' : '#cbd8d0'
      context.fillRect(x, (height - amplitude) / 2, Math.max(1, barWidth * 0.72), amplitude)
    }
  }

  const seek = (event: MouseEvent<HTMLDivElement>) => {
    const audio = audioRef.current
    if (!audio || duration <= 0) return
    const rect = event.currentTarget.getBoundingClientRect()
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
    audio.currentTime = ratio * duration
    setTime(audio.currentTime)
  }

  const seekByKeyboard = (event: KeyboardEvent<HTMLDivElement>) => {
    const audio = audioRef.current
    if (!audio || duration <= 0 || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    if (event.key === 'ArrowLeft') audio.currentTime = Math.max(0, audio.currentTime - 5)
    if (event.key === 'ArrowRight') audio.currentTime = Math.min(duration, audio.currentTime + 5)
    if (event.key === 'Home') audio.currentTime = 0
    if (event.key === 'End') audio.currentTime = duration
    setTime(audio.currentTime)
  }

  const toggle = () => {
    const audio = audioRef.current
    if (!audio) return
    if (audio.paused) void audio.play()
    else audio.pause()
  }

  const totalDuration = duration || audioBuffer.duration

  return (
    <div className="audio-player">
      <audio
        ref={audioRef}
        className="audio-element"
        src={url ?? undefined}
        muted={muted}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onLoadedMetadata={(event) => setDuration(event.currentTarget.duration || audioBuffer.duration)}
        onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
      />
      <div className="player-controls">
        <button className="play-button" type="button" onClick={toggle} disabled={!url} aria-label={playing ? 'ခဏရပ်ရန်' : 'ဖွင့်ရန်'}>
          {playing ? <Pause size={19} fill="currentColor" /> : <Play size={19} fill="currentColor" />}
        </button>
        <div
          className="waveform-container"
          onClick={seek}
          onKeyDown={seekByKeyboard}
          role="slider"
          tabIndex={0}
          aria-label="အသံဖွင့်နေရာ ရွေးချယ်ရန်"
          aria-valuemin={0}
          aria-valuemax={Math.round(totalDuration)}
          aria-valuenow={Math.round(time)}
        >
          <canvas ref={canvasRef} />
        </div>
        <div className="time-display">{formatTime(time)} / {formatTime(totalDuration)}</div>
      </div>
    </div>
  )
}

function audioBufferToWavBlob(buffer: AudioBuffer): Blob {
  return new Blob([encodeWav(buffer)], { type: 'audio/wav' })
}

function encodeWav(buffer: AudioBuffer): ArrayBuffer {
  const channelsCount = Math.min(buffer.numberOfChannels, 2)
  const sampleRate = buffer.sampleRate
  const blockAlign = channelsCount * 2
  const dataLength = buffer.length * blockAlign
  const output = new ArrayBuffer(44 + dataLength)
  const view = new DataView(output)
  const writeString = (offset: number, text: string) => {
    for (let index = 0; index < text.length; index++) view.setUint8(offset + index, text.charCodeAt(index))
  }
  writeString(0, 'RIFF')
  view.setUint32(4, 36 + dataLength, true)
  writeString(8, 'WAVE')
  writeString(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, channelsCount, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * blockAlign, true)
  view.setUint16(32, blockAlign, true)
  view.setUint16(34, 16, true)
  writeString(36, 'data')
  view.setUint32(40, dataLength, true)
  const channels: Float32Array[] = []
  for (let channel = 0; channel < channelsCount; channel++) channels.push(buffer.getChannelData(channel))
  let offset = 44
  for (let sampleIndex = 0; sampleIndex < buffer.length; sampleIndex++) {
    for (let channel = 0; channel < channelsCount; channel++) {
      const sample = Math.max(-1, Math.min(1, channels[channel][sampleIndex]))
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true)
      offset += 2
    }
  }
  return output
}
