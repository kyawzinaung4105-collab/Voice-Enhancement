import { useMemo } from 'react'
import { RotateCcw } from 'lucide-react'
import Slider from './Slider'
import { defaultSettings, type EnhanceSettings } from '../audio/processor'

interface Props {
  settings: EnhanceSettings
  onChange: (patch: Partial<EnhanceSettings>) => void
  disabled?: boolean
}

const db = (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(1)} dB`

export default function SettingsPanel({ settings, onChange, disabled = false }: Props) {
  const isDefault = useMemo(
    () => JSON.stringify(settings) === JSON.stringify(defaultSettings),
    [settings],
  )

  return (
    <div className={disabled ? 'pointer-events-none opacity-50' : ''}>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900">အသံ ညှိခြင်း</h2>
        <button
          onClick={() => onChange(defaultSettings)}
          disabled={isDefault}
          className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-gray-500 transition hover:bg-gray-100 hover:text-gray-700 disabled:opacity-30 disabled:hover:bg-transparent"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          မူလအတိုင်း
        </button>
      </div>
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <Slider
          label="ဆော့ဆွ် သံ ဖြတ်ခြင်း"
          hint="အနိမ့်ဟော်၊ ဒိုးသံနဲ့ မလိုအပ်တဲ့ တုန်ခါသံများ ဖယ်ရှားပေးသည်"
          value={settings.highPassHz}
          min={40}
          max={200}
          step={5}
          format={(v) => `${v} Hz`}
          onChange={(v) => onChange({ highPassHz: v })}
        />
        <Slider
          label="နောက်ခံ ဆော့ဆွ် လျှော့ခြင်း"
          hint="စကားမပြောချိန်မှာ နောက်ခံတိုးတိုးသံကို တိတ်သွားအောင် လုပ်ပေးသည်"
          value={settings.gateAmount}
          min={0}
          max={1}
          step={0.05}
          format={(v) => `${Math.round(v * 100)}%`}
          onChange={(v) => onChange({ gateAmount: v })}
        />
        <Slider
          label="ကြည်လင်မှု"
          hint="အသံကို ထင်ရှားပြီး လူးလူးလားလား ဖြစ်စေသည်"
          value={settings.clarity}
          min={0}
          max={1}
          step={0.05}
          format={(v) => `${Math.round(v * 100)}%`}
          onChange={(v) => onChange({ clarity: v })}
        />
        <Slider
          label="လင်းလက်မှု"
          hint="အသံကို လတ်လတ်လတ်လတ်၊ အလင်းရောင်လို ကြည်လင်စေသည်"
          value={settings.brightness}
          min={-1}
          max={1}
          step={0.05}
          format={(v) => `${Math.round(v * 100)}%`}
          onChange={(v) => onChange({ brightness: v })}
        />
        <Slider
          label="ချောမွေ့အောင် လုပ်ခြင်း"
          hint="အသံချဲ့သံ၊ ကွဲသံများကို ပြေပြစ်ချောမွေ့စေသည်"
          value={settings.compression}
          min={0}
          max={1}
          step={0.05}
          format={(v) => `${Math.round(v * 100)}%`}
          onChange={(v) => onChange({ compression: v })}
        />
        <Slider
          label="အထွက် အသံအရွယ်"
          hint="အသံဖိုင် အနှံ့ အသံအရွယ်ကို ညီညာစေသည်"
          value={settings.targetDb}
          min={-6}
          max={0}
          step={0.5}
          format={db}
          onChange={(v) => onChange({ targetDb: v })}
        />
      </div>
    </div>
  )
}
