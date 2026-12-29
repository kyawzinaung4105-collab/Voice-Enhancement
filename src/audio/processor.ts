export interface EnhanceSettings {
  highPassHz: number // hum / rumble removal
  gateAmount: number // 0..1 background noise reduction
  clarity: number // 0..1 presence boost around 2.5 kHz
  brightness: number // -1..1 airy high shelf
  compression: number // 0..1 smoothness
  targetDb: number // output level in dBFS (e.g. -1)
}

export const defaultSettings: EnhanceSettings = {
  highPassHz: 80,
  gateAmount: 0.6,
  clarity: 0.5,
  brightness: 0.35,
  compression: 0.5,
  targetDb: -1,
}

export async function decodeFile(file: File): Promise<AudioBuffer> {
  const arrayBuffer = await file.arrayBuffer()
  const ctx = new AudioContext()
  try {
    return await ctx.decodeAudioData(arrayBuffer)
  } finally {
    ctx.close()
  }
}

/** Downsampled absolute peaks for waveform drawing, one value per pixel bucket. */
export function extractPeaks(buffer: AudioBuffer, buckets: number): Float32Array {
  const channels: Float32Array[] = []
  for (let c = 0; c < Math.min(buffer.numberOfChannels, 2); c++) {
    channels.push(buffer.getChannelData(c))
  }
  const peaks = new Float32Array(buckets)
  const step = Math.max(1, Math.floor(channels[0].length / buckets))
  for (let b = 0; b < buckets; b++) {
    let peak = 0
    const start = b * step
    const end = Math.min(start + step, channels[0].length)
    for (let c = 0; c < channels.length; c++) {
      const data = channels[c]
      for (let i = start; i < end; i += 4) {
        const v = Math.abs(data[i])
        if (v > peak) peak = v
      }
    }
    peaks[b] = peak
  }
  return peaks
}

/**
 * Noise gate applied on raw samples: measures the background noise floor,
 * then fades the signal down whenever it falls at/below the gate threshold.
 * Channels are linked so the gate never opens only on one side of a stereo pair.
 */
function applyNoiseGate(channels: Float32Array[], sampleRate: number, amount: number) {
  if (amount <= 0) return
  const length = channels[0].length
  const blockSize = Math.max(1, Math.round(sampleRate * 0.02))
  const nBlocks = Math.floor(length / blockSize)
  if (nBlocks < 4) return

  const rms = new Float32Array(nBlocks)
  for (let b = 0; b < nBlocks; b++) {
    let sum = 0
    let count = 0
    for (const data of channels) {
      const start = b * blockSize
      const end = Math.min(start + blockSize, length)
      for (let i = start; i < end; i++) {
        sum += data[i] * data[i]
        count++
      }
    }
    rms[b] = Math.sqrt(sum / Math.max(1, count))
  }

  const sorted = Float32Array.from(rms).sort()
  const floor = sorted[Math.floor(nBlocks * 0.15)] || 0
  const threshold = Math.max(floor * 1.8, floor + amount * 0.02)

  const attackCoef = 1 - Math.exp(-1 / (0.004 * sampleRate))
  const releaseCoef = 1 - Math.exp(-1 / (0.18 * sampleRate))
  let gain = 0

  for (let b = 0; b < nBlocks; b++) {
    const open = rms[b] > threshold ? 1 : 0
    const start = b * blockSize
    const end = Math.min(start + blockSize, length)
    for (let i = start; i < end; i++) {
      const coef = open > gain ? attackCoef : releaseCoef
      gain += (open - gain) * coef
      for (const data of channels) data[i] *= gain
    }
  }
}

export async function enhanceAudio(
  buffer: AudioBuffer,
  settings: EnhanceSettings,
): Promise<AudioBuffer> {
  const work = cloneBuffer(buffer)
  const channels: Float32Array[] = []
  for (let c = 0; c < work.numberOfChannels; c++) {
    channels.push(work.getChannelData(c))
  }
  applyNoiseGate(channels, work.sampleRate, settings.gateAmount)

  const offline = new OfflineAudioContext(
    work.numberOfChannels,
    work.length,
    work.sampleRate,
  )
  const source = offline.createBufferSource()
  source.buffer = work

  const highPass = offline.createBiquadFilter()
  highPass.type = 'highpass'
  highPass.frequency.value = settings.highPassHz
  highPass.Q.value = 0.7

  const presence = offline.createBiquadFilter()
  presence.type = 'peaking'
  presence.frequency.value = 2500
  presence.Q.value = 0.9
  presence.gain.value = settings.clarity * 8

  const air = offline.createBiquadFilter()
  air.type = 'highshelf'
  air.frequency.value = 6000
  air.gain.value = settings.brightness * 9

  const compressor = offline.createDynamicsCompressor()
  compressor.threshold.value = -10 - settings.compression * 14
  compressor.knee.value = 30
  compressor.ratio.value = 1 + settings.compression * 7
  compressor.attack.value = 0.004
  compressor.release.value = 0.22

  source.connect(highPass)
  highPass.connect(presence)
  presence.connect(air)
  air.connect(compressor)
  compressor.connect(offline.destination)
  source.start()

  const rendered = await offline.startRendering()

  // Peak normalization: bring the loudest moment up to the target level.
  let peak = 0
  const outChannels: Float32Array[] = []
  for (let c = 0; c < rendered.numberOfChannels; c++) {
    const data = rendered.getChannelData(c)
    outChannels.push(data)
    for (let i = 0; i < data.length; i++) {
      const v = Math.abs(data[i])
      if (v > peak) peak = v
    }
  }
  const target = Math.pow(10, settings.targetDb / 20)
  const scale = peak > 0.0001 ? Math.min(target / peak, 4) : 1
  if (Math.abs(scale - 1) > 0.001) {
    for (const data of outChannels) {
      for (let i = 0; i < data.length; i++) data[i] *= scale
    }
  }
  return rendered
}

function cloneBuffer(buffer: AudioBuffer): AudioBuffer {
  const ctx = new OfflineAudioContext(buffer.numberOfChannels, buffer.length, buffer.sampleRate)
  const copy = ctx.createBuffer(buffer.numberOfChannels, buffer.length, buffer.sampleRate)
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    copy.getChannelData(c).set(buffer.getChannelData(c))
  }
  return copy
}

/** Encode an AudioBuffer as a 16-bit PCM WAV file. */
export function audioBufferToWav(buffer: AudioBuffer): Blob {
  const numChannels = Math.min(buffer.numberOfChannels, 2)
  const sampleRate = buffer.sampleRate
  const bytesPerSample = 2
  const blockAlign = numChannels * bytesPerSample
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
  view.setUint16(20, 1, true) // PCM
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
      let sample = channels[c][i]
      sample = Math.max(-1, Math.min(1, sample))
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true)
      offset += 2
    }
  }
  return new Blob([out], { type: 'audio/wav' })
}
