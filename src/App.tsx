import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Download, Loader2, AudioWaveform, Info } from 'lucide-react'
import FileUpload from './components/FileUpload'
import AudioPlayer from './components/AudioPlayer'
import SettingsPanel from './components/SettingsPanel'
import {
  decodeFile,
  enhanceAudio,
  extractPeaks,
  audioBufferToWav,
  defaultSettings,
  type EnhanceSettings,
} from './audio/processor'

type Phase = 'empty' | 'decoding' | 'ready' | 'processing'

export default function App() {
  const [phase, setPhase] = useState<Phase>('empty')
  const [error, setError] = useState<string | null>(null)
  const [fileName, setFileName] = useState('')
  const [original, setOriginal] = useState<AudioBuffer | null>(null)
  const [enhanced, setEnhanced] = useState<AudioBuffer | null>(null)
  const [settings, setSettings] = useState<EnhanceSettings>(defaultSettings)
  const [compare, setCompare] = useState<'enhanced' | 'original'>('enhanced')
  const [busy, setBusy] = useState(false)
  const urlRef = useRef<string | null>(null)
  const debounceRef = useRef<number | null>(null)

  const originalPeaks = useMemo(
    () => (original ? extractPeaks(original, 220) : null),
    [original],
  )
  const enhancedPeaks = useMemo(
    () => (enhanced ? extractPeaks(enhanced, 220) : null),
    [enhanced],
  )

  useEffect(() => {
    return () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    }
  }, [])

  const runEnhance = useCallback(async (buffer: AudioBuffer, s: EnhanceSettings) => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current)
    debounceRef.current = window.setTimeout(async () => {
      setBusy(true)
      try {
        const result = await enhanceAudio(buffer, s)
        setEnhanced(result)
      } catch (e) {
        console.error(e)
        setError('အသံ ပြင်ဆင်ရာမှာ အမှားအယွင်း ဖြစ်ပွားသည်။ ထပ်စမ်းကြည့်ပါ။')
      } finally {
        setBusy(false)
      }
    }, 250)
  }, [])

  const handleFile = useCallback(
    async (file: File) => {
      setError(null)
      setPhase('decoding')
      try {
        const buffer = await decodeFile(file)
        setFileName(file.name)
        setOriginal(buffer)
        setSettings(defaultSettings)
        setPhase('processing')
        setBusy(true)
        const result = await enhanceAudio(buffer, defaultSettings)
        setEnhanced(result)
        setCompare('enhanced')
        setPhase('ready')
      } catch (e) {
        console.error(e)
        setError('ဤဖိုင်ကို ဖွင့်လို့မရပါ။ အသံဖိုင်ဖြစ်မဖြစ် ပြန်စစ်ကြည့်ပါ။')
        setPhase('empty')
      } finally {
        setBusy(false)
      }
    },
    [],
  )

  const handleSettingsChange = useCallback(
    (patch: Partial<EnhanceSettings>) => {
      if (!original) return
      const next = { ...settings, ...patch }
      setSettings(next)
      runEnhance(original, next)
    },
    [original, settings, runEnhance],
  )

  const handleDownload = useCallback(() => {
    if (!enhanced) return
    if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    const blob = audioBufferToWav(enhanced)
    const url = URL.createObjectURL(blob)
    urlRef.current = url
    const base = fileName.replace(/\.[^.]+$/, '') || 'audio'
    const a = document.createElement('a')
    a.href = url
    a.download = `${base}-enhanced.wav`
    a.click()
  }, [enhanced, fileName])

  const reset = useCallback(() => {
    setOriginal(null)
    setEnhanced(null)
    setFileName('')
    setError(null)
    setPhase('empty')
    setCompare('enhanced')
  }, [])

  const activePeaks = compare === 'enhanced' && enhancedPeaks ? enhancedPeaks : originalPeaks

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <AudioWaveform className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold leading-tight">Audio Enhancer</h1>
            <p className="text-xs text-gray-500">အသံကို studio အောင့်အောင့် ကြည်လင်စေပါ</p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8">
        {error && (
          <div className="mb-6 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        {phase === 'empty' && <FileUpload onFileSelected={handleFile} />}

        {phase === 'decoding' && (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-gray-200 bg-white px-6 py-16 text-center">
            <Loader2 className="mb-4 h-8 w-8 animate-spin text-emerald-600" />
            <p className="font-medium text-gray-800">ဖိုင်ကို ဖွင့်နေပါသည်…</p>
          </div>
        )}

        {phase === 'processing' && !enhanced && (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-gray-200 bg-white px-6 py-16 text-center">
            <Loader2 className="mb-4 h-8 w-8 animate-spin text-emerald-600" />
            <p className="font-medium text-gray-800">အသံကို သန့်စင်နေပါသည်…</p>
            <p className="mt-1 text-sm text-gray-500">ဖိုင်အရှည်ပေါ်မူတည်ပြီး ခဏကြာနိုင်ပါသည်</p>
          </div>
        )}

        {(phase === 'ready' || (phase === 'processing' && enhanced)) && original && enhanced && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-gray-900">{fileName}</p>
                  <p className="text-xs text-gray-500">
                    {Math.round(original.duration / 60)}:{String(Math.floor(original.duration % 60)).padStart(2, '0')} ·{' '}
                    {original.sampleRate} Hz · {original.numberOfChannels === 1 ? 'Mono' : 'Stereo'}
                  </p>
                </div>
                <button
                  onClick={reset}
                  className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-600 transition hover:bg-gray-50"
                >
                  ဖိုင်အသစ် တင်မည်
                </button>
              </div>

              <div className="mb-3 flex items-center gap-1 rounded-xl bg-gray-100 p-1">
                {(['enhanced', 'original'] as const).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => setCompare(mode)}
                    disabled={mode === 'enhanced' ? false : !originalPeaks}
                    className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium transition ${
                      compare === mode
                        ? 'bg-white text-gray-900 shadow-sm'
                        : 'text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    {mode === 'enhanced' ? 'ပြင်ပြီးသံ' : 'မူလအသံ'}
                  </button>
                ))}
              </div>

              {activePeaks && (
                <AudioPlayer
                  key={compare}
                  audioBuffer={compare === 'enhanced' ? enhanced : original!}
                  peaks={activePeaks}
                />
              )}
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
              <SettingsPanel settings={settings} onChange={handleSettingsChange} />
              {busy && (
                <p className="mt-4 flex items-center gap-2 text-sm text-emerald-700">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  ပြင်ဆင်နေပါသည်…
                </p>
              )}
            </div>

            <div className="flex justify-center">
              <button
                onClick={handleDownload}
                disabled={busy}
                className="flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-500 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                {busy ? 'ပြင်ဆင်နေသည်…' : 'ပြင်ပြီးသံကို ဒေါင်းလုပ်လုပ်မည် (WAV)'}
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
