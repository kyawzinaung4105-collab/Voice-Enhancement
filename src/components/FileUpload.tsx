import { useCallback, useRef, useState } from 'react'
import { AudioLines, FileAudio, Upload } from 'lucide-react'

interface Props {
  onFileSelected: (file: File) => void
  busy?: boolean
}

export default function FileUpload({ onFileSelected, busy = false }: Props) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [dragging, setDragging] = useState(false)

  const handleFiles = useCallback((files: FileList | null) => {
    const file = files?.[0]
    if (file) onFileSelected(file)
    if (inputRef.current) inputRef.current.value = ''
  }, [onFileSelected])

  return (
    <div
      className={`upload-zone${dragging ? ' dragging' : ''}${busy ? ' is-busy' : ''}`}
      onDragOver={(event) => {
        event.preventDefault()
        if (!busy) setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault()
        setDragging(false)
        if (!busy) handleFiles(event.dataTransfer.files)
      }}
      onClick={() => !busy && inputRef.current?.click()}
      role="button"
      tabIndex={busy ? -1 : 0}
      aria-label="အသံဖိုင်ရွေးချယ်ရန် သို့မဟုတ် ဒီနေရာသို့ ဆွဲချရန်"
      aria-disabled={busy}
      onKeyDown={(event) => {
        if (!busy && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault()
          inputRef.current?.click()
        }
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac,.aac,.webm"
        hidden
        onChange={(event) => handleFiles(event.target.files)}
      />
      <div className="upload-icon">{busy ? <AudioLines size={25} /> : <Upload size={25} />}</div>
      <p className="upload-title">{busy ? 'ဖိုင်ကို ဖွင့်နေပါသည်…' : 'အသံဖိုင်ကို ဒီနေရာမှာ ချပါ'}</p>
      <p className="upload-description">သို့မဟုတ် <strong>နှိပ်ပြီး ဖိုင်ရွေးပါ</strong></p>
      <div className="upload-formats"><FileAudio size={14} /><span>အသုံးပြုနိုင်သောဖိုင်များ</span><span className="format-tag">MP3</span><span className="format-tag">WAV</span><span className="format-tag">M4A</span></div>
    </div>
  )
}
