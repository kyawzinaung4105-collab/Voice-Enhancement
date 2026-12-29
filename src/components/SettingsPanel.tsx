import { useMemo } from 'react'
import { RotateCcw } from 'lucide-react'
import Slider from './Slider'
import { defaultSettings, type EnhanceSettings } from '../audio/processor'

interface Props {
  settings: EnhanceSettings
  onChange: (patch: Partial<EnhanceSettings>) => void
  disabled?: boolean
}

const db = (value: number) => `${value > 0 ? '+' : ''}${value.toFixed(1)} dB`

export default function SettingsPanel({ settings, onChange, disabled = false }: Props) {
  const isDefault = useMemo(() => JSON.stringify(settings) === JSON.stringify(defaultSettings), [settings])

  return (
    <div className={`settings-panel${disabled ? ' is-disabled' : ''}`}>
      <div className="settings-grid">
        <Slider
          label="အနိမ့်ကြိမ်နှုန်း စစ်ထုတ်မှု"
          hint="လေတိုက်သံနှင့် တုန်ခါသံကဲ့သို့ နိမ့်သောအသံများကို လျှော့ချပေးသည်"
          value={settings.highPassHz}
          min={40}
          max={200}
          step={5}
          format={(value) => `${value} Hz`}
          onChange={(value) => onChange({ highPassHz: value })}
        />
        <Slider
          label="နောက်ခံဆူညံသံ လျှော့ချမှု"
          hint="စကားပြောချိန်မဟုတ်သော နောက်ခံအသံကို လျှော့ချပေးသည်"
          value={settings.gateAmount}
          min={0}
          max={1}
          step={0.05}
          format={(value) => `${Math.round(value * 100)}%`}
          onChange={(value) => onChange({ gateAmount: value })}
        />
        <Slider
          label="စကားသံ ကြည်လင်မှု"
          hint="စကားသံကို ပိုမိုထင်ရှားစေသည်"
          value={settings.clarity}
          min={0}
          max={1}
          step={0.05}
          format={(value) => `${Math.round(value * 100)}%`}
          onChange={(value) => onChange({ clarity: value })}
        />
        <Slider
          label="အသံတောက်ပမှု"
          hint="အသံ၏ အမြင့်ပိုင်းကို ပိုမိုကြည်လင်စေသည်"
          value={settings.brightness}
          min={-1}
          max={1}
          step={0.05}
          format={(value) => `${Math.round(value * 100)}%`}
          onChange={(value) => onChange({ brightness: value })}
        />
        <Slider
          label="အသံအတိုးအကျယ် ညှိခြင်း"
          hint="အသံကျယ်နှင့် တိုးသောအပိုင်းများကို မျှတစေသည်"
          value={settings.compression}
          min={0}
          max={1}
          step={0.05}
          format={(value) => `${Math.round(value * 100)}%`}
          onChange={(value) => onChange({ compression: value })}
        />
        <Slider
          label="အမြင့်ဆုံးအသံအဆင့်"
          hint="ထွက်လာမည့်အသံ၏ အမြင့်ဆုံးအသံအဆင့်ကို သတ်မှတ်သည်"
          value={settings.targetDb}
          min={-6}
          max={0}
          step={0.5}
          format={db}
          onChange={(value) => onChange({ targetDb: value })}
        />
      </div>
      <button className="settings-reset" type="button" onClick={() => onChange(defaultSettings)} disabled={isDefault || disabled}>
        <RotateCcw size={14} /> မူလတန်ဖိုးများသို့ ပြန်ထားရန်
      </button>
    </div>
  )
}
