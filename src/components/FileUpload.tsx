import { useCallback, useRef, useState } from 'react'
import { Upload, FileAudio } from 'lucide-react'

interface Props {
  onFileSelected: (file: File) => void
  busy?: boolean
}

export default function FileUpload({ onFileSelected, busy = false }: Props) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [dragging, setDragging] = useState(false)

  const handleFiles = useCallback(
    (files: FileList | null) => {
      if (!files || files.length === 0) return
      onFileSelected(files[0])
    },
    [onFileSelected],
  )

  return (
    <div
      className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-14 text-center transition ${
        dragging
          ? 'border-emerald-500 bg-emerald-50'
          : 'border-gray-300 bg-gray-50 hover:border-emerald-400 hover:bg-emerald-50/50'
      } ${busy ? 'pointer-events-none opacity-60' : ''}`}
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        handleFiles(e.dataTransfer.files)
      }}
      onClick={() => inputRef.current?.click()}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click()
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
        {busy ? (
          <svg className="h-6 w-6 animate-spin" viewBox="0 0 24 24" fill="none">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 0 1 8-8v4a4 4 0 0 0-4 4H4z" />
          </svg>
        ) : (
          <Upload className="h-6 w-6" />
        )}
      </div>
      <p className="text-lg font-semibold text-gray-800">
        {busy ? 'ဖိုင် ဖွင့်နေပါသည်…' : 'အသံဖိုင် တင်ပါ'}
      </p>
      <p className="mt-1 text-sm text-gray-500">
        ဤနေရာတွင် ချထားနိုင်သည် သို့မဟုတ် နှိပ်၍ ရွေးပါ (MP3, WAV, M4A, OGG…)
      </p>
      <div className="mt-4 flex items-center gap-1.5 text-xs text-gray-400">
        <FileAudio className="h-3.5 w-3.5" />
        <span>ဖိုင်သည် သင့်စက်အတွင်းမှာသာ လုပ်ဆောင်ပါသည်</span>
      </div>
    </div>
  )
}
