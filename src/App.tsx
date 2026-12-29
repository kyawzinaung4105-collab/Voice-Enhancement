import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AudioLines, AudioWaveform, Check, Download, FileAudio, Info, Loader2, RotateCcw, ShieldCheck, Sparkles } from 'lucide-react'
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

function durationLabel(seconds: number) {
  const minutes = Math.floor(seconds / 60)
  const remaining = String(Math.floor(seconds % 60)).padStart(2, '0')
  return `${minutes}:${remaining}`
}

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

  const originalPeaks = useMemo(() => original ? extractPeaks(original, 220) : null, [original])
  const enhancedPeaks = useMemo(() => enhanced ? extractPeaks(enhanced, 220) : null, [enhanced])

  useEffect(() => () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    if (debounceRef.current) window.clearTimeout(debounceRef.current)
  }, [])

  const runEnhance = useCallback(async (buffer: AudioBuffer, nextSettings: EnhanceSettings) => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current)
    setBusy(true)
    debounceRef.current = window.setTimeout(async () => {
      try {
        const result = await enhanceAudio(buffer, nextSettings)
        setEnhanced(result)
        setError(null)
      } catch (cause) {
        console.error(cause)
        setError('အသံပြင်ဆင်ရာတွင် အမှားဖြစ်နေပါသည်။ ထပ်မံကြိုးစားပါ။')
      } finally {
        setBusy(false)
      }
    }, 220)
  }, [])

  const handleFile = useCallback(async (file: File) => {
    setError(null)
    setPhase('decoding')
    setFileName(file.name)
    setOriginal(null)
    setEnhanced(null)
    try {
      const buffer = await decodeFile(file)
      setOriginal(buffer)
      setSettings(defaultSettings)
      setPhase('processing')
      setBusy(true)
      const result = await enhanceAudio(buffer, defaultSettings)
      setEnhanced(result)
      setCompare('enhanced')
      setPhase('ready')
    } catch (cause) {
      console.error(cause)
      setError('ဒီအသံဖိုင်ကို ဖွင့်မရပါ။ MP3 သို့မဟုတ် WAV ဖိုင်ဖြင့် ထပ်စမ်းကြည့်ပါ။')
      setPhase('empty')
    } finally {
      setBusy(false)
    }
  }, [])

  const handleSettingsChange = useCallback((patch: Partial<EnhanceSettings>) => {
    if (!original) return
    const next = { ...settings, ...patch }
    setSettings(next)
    setError(null)
    runEnhance(original, next)
  }, [original, settings, runEnhance])

  const handleDownload = useCallback(() => {
    if (!enhanced || busy) return
    if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    const blob = audioBufferToWav(enhanced)
    const url = URL.createObjectURL(blob)
    urlRef.current = url
    const base = fileName.replace(/\.[^.]+$/, '') || 'audio'
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `${base}-enhanced.wav`
    anchor.click()
  }, [enhanced, busy, fileName])

  const reset = useCallback(() => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current)
    setOriginal(null)
    setEnhanced(null)
    setFileName('')
    setError(null)
    setBusy(false)
    setPhase('empty')
    setCompare('enhanced')
  }, [])

  const activePeaks = compare === 'enhanced' && enhancedPeaks ? enhancedPeaks : originalPeaks
  const isReady = (phase === 'ready' || (phase === 'processing' && Boolean(enhanced))) && Boolean(original && enhanced)

  return (
    <div className="site-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <div className="brand-mark"><AudioWaveform size={22} strokeWidth={2.2} /></div>
            <div className="brand-copy"><strong>Audio Enhancer</strong><span>အသံပြင်ဆင်ရေးစတူဒီယို</span></div>
          </div>
          <div className="privacy-pill"><span className="privacy-dot" /><ShieldCheck size={16} /> သင့်စက်ပေါ်တွင်သာ လုပ်ဆောင်သည်</div>
        </div>
      </header>

      <main className="workspace">
        <section className="intro">
          <div className="intro-kicker"><Sparkles size={15} /> အသံအရည်အသွေး ပြင်ဆင်ရေး</div>
          <h1 className="intro-title">အသံကို ပိုမိုကြည်လင်ပြတ်သားအောင်</h1>
          <p className="intro-description">အသံဖိုင်တင်ပြီး နားထောင်ကြည့်ပါ။ လိုသလို ညှိပြီး ပြီးဆုံးပါက WAV ဖိုင်အဖြစ် သိမ်းပါ။</p>
        </section>

        {error && <div className="error-banner" role="alert"><Info size={18} /><span>{error}</span></div>}

        {phase === 'empty' && (
          <div className="upload-layout">
            <section className="surface-card upload-card">
              <div className="card-heading"><span className="number-badge">၁</span><div><h2>အသံဖိုင်တင်ပါ</h2><p>ပြင်ဆင်လိုသော အသံဖိုင်ကို ရွေးချယ်ပါ</p></div></div>
              <FileUpload onFileSelected={handleFile} />
              <div className="privacy-note"><ShieldCheck size={17} /><span>အသံဖိုင်ကို အင်တာနက်သို့ မပို့ဘဲ သင့်စက်ပေါ်တွင်သာ ပြင်ဆင်ပါသည်။</span></div>
            </section>
            <aside className="feature-card">
              <div className="feature-label"><AudioLines size={16} /> အသုံးပြုပုံ</div>
              <h2 className="feature-title">ရိုးရှင်းသော အသံပြင်ဆင်မှု</h2>
              <ul className="feature-list">
                <li><span className="feature-check"><Check size={14} /></span> အသံကို တင်ပြီး ချက်ချင်းနားထောင်နိုင်သည်</li>
                <li><span className="feature-check"><Check size={14} /></span> မူရင်းနှင့် ပြင်ပြီးအသံကို နှိုင်းယှဉ်နိုင်သည်</li>
                <li><span className="feature-check"><Check size={14} /></span> အသံချိန်ညှိမှုများကို ကိုယ်တိုင်ထိန်းချုပ်နိုင်သည်</li>
                <li><span className="feature-check"><Check size={14} /></span> ပြီးဆုံးသောအသံကို WAV အဖြစ် သိမ်းနိုင်သည်</li>
              </ul>
              <div className="feature-footer"><span className="feature-pulse" /> အခမဲ့ · အကောင့်ဝင်ရန်မလို</div>
            </aside>
          </div>
        )}

        {(phase === 'decoding' || (phase === 'processing' && !enhanced)) && (
          <section className="surface-card loading-card" role="status" aria-live="polite">
            <div className="loading-orbit"><Loader2 size={26} /></div>
            <h2 className="loading-title">{phase === 'decoding' ? 'အသံဖိုင်ကို ဖွင့်နေပါသည်' : 'အသံကို ပြင်ဆင်နေပါသည်'}</h2>
            <p className="loading-copy">အသံဖိုင်အရှည်ပေါ်မူတည်ပြီး အချိန်အနည်းငယ် ကြာနိုင်ပါသည်။</p>
          </section>
        )}

        {isReady && original && enhanced && (
          <div className="editor-layout">
            <section className="surface-card audio-card">
              <div className="audio-heading">
                <div className="file-information">
                  <div className="file-type"><FileAudio size={18} /></div>
                  <div className="file-details">
                    <span className="file-eyebrow">ရွေးထားသောအသံ</span>
                    <h2 className="file-title" title={fileName}>{fileName}</h2>
                    <div className="file-stats"><span>{durationLabel(original.duration)}</span><i /> <span>{(original.sampleRate / 1000).toFixed(1)} kHz</span><i /> <span>{original.numberOfChannels === 1 ? 'မိုနို' : 'စတီရီယို'}</span></div>
                  </div>
                </div>
                <div className="editor-actions">
                  {busy && <span className="status-chip"><Loader2 size={14} /> ပြင်ဆင်နေသည်</span>}
                  <button className="reset-button" type="button" onClick={reset}><RotateCcw size={15} /> ဖိုင်အသစ်</button>
                </div>
              </div>

              <div className="compare-control" role="tablist" aria-label="မူရင်းနှင့် ပြင်ပြီးအသံ နှိုင်းယှဉ်ရန်">
                <button type="button" role="tab" aria-selected={compare === 'enhanced'} className={`compare-tab ${compare === 'enhanced' ? 'selected' : ''}`} onClick={() => setCompare('enhanced')}>ပြင်ပြီးအသံ</button>
                <button type="button" role="tab" aria-selected={compare === 'original'} className={`compare-tab ${compare === 'original' ? 'selected' : ''}`} onClick={() => setCompare('original')}>မူရင်းအသံ</button>
              </div>

              <div className="player-container">
                {activePeaks && <AudioPlayer key={compare} audioBuffer={compare === 'enhanced' ? enhanced : original} peaks={activePeaks} />}
              </div>
              <div className="player-caption"><span className={`caption-dot ${compare}`} />{compare === 'enhanced' ? 'ပြင်ပြီးအသံကို နားထောင်နေသည်' : 'မူရင်းအသံကို နားထောင်နေသည်'}</div>
            </section>

            <aside className="controls-column">
              <section className="surface-card settings-card">
                <div className="settings-card-header">
                  <div className="settings-mark"><AudioLines size={19} /></div>
                  <div><h2 className="settings-heading">အသံချိန်ညှိမှု</h2><p className="settings-description">တန်ဖိုးများကို ပြောင်းပြီး ရလဒ်ကို နားထောင်ပါ</p></div>
                </div>
                <SettingsPanel settings={settings} onChange={handleSettingsChange} />
              </section>

              <section className="export-card">
                <div className="export-copy"><span className="export-kicker">အဆင်သင့်ဖြစ်ပြီလား</span><strong>အသံဖိုင်ကို သိမ်းဆည်းပါ</strong><span>WAV · 16-bit PCM</span></div>
                <button className="download-button" type="button" onClick={handleDownload} disabled={busy}><Download size={18} /> ဒေါင်းလုဒ်</button>
              </section>
            </aside>
          </div>
        )}
      </main>
    </div>
  )
}
