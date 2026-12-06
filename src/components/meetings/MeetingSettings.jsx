
import {
  Mic,
  Monitor,
  RefreshCw,
  Save,
  Settings,
  Video, Volume2,
  X
} from 'lucide-react'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'

const DEFAULT_SETTINGS = {
  microphone: '',
  camera: '',
  speaker: '',
  videoQuality: '720p',
  backgroundBlur: false,
  noiseCancellation: false
}

const MeetingSettings = ({ onClose, onSave }) => {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  const [devices, setDevices] = useState({
    microphones: [],
    cameras: [],
    speakers: []
  })
  const [loading, setLoading] = useState(false)

  const getDevices = async () => {
    if (!navigator.mediaDevices?.enumerateDevices) {
      toast.error('Device detection is not supported in this browser')
      return
    }

    try {
      setLoading(true)

      const allDevices = await navigator.mediaDevices.enumerateDevices()

      setDevices({
        microphones: allDevices.filter(device => device.kind === 'audioinput'),
        cameras: allDevices.filter(device => device.kind === 'videoinput'),
        speakers: allDevices.filter(device => device.kind === 'audiooutput')
      })

      setSettings(prev => ({
        ...prev,
        microphone: allDevices.some(d => d.kind === 'audioinput' && d.deviceId === prev.microphone)
          ? prev.microphone
          : allDevices.find(d => d.kind === 'audioinput')?.deviceId || '',
        camera: allDevices.some(d => d.kind === 'videoinput' && d.deviceId === prev.camera)
          ? prev.camera
          : allDevices.find(d => d.kind === 'videoinput')?.deviceId || '',
        speaker: allDevices.some(d => d.kind === 'audiooutput' && d.deviceId === prev.speaker)
          ? prev.speaker
          : allDevices.find(d => d.kind === 'audiooutput')?.deviceId || ''
      }))
    } catch (error) {
      console.error('Device detection error:', error)
      toast.error('Unable to detect devices')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    try {
      const saved = localStorage.getItem('connectmeet-settings')

      if (saved) {
        setSettings({
          ...DEFAULT_SETTINGS,
          ...JSON.parse(saved)
        })
      }
    } catch (error) {
      console.error('Settings loading error:', error)
    }

    getDevices()

    navigator.mediaDevices?.addEventListener?.('devicechange', getDevices)

    return () => {
      navigator.mediaDevices?.removeEventListener?.('devicechange', getDevices)
    }
  }, [])

  const updateSetting = (key, value) => {
    setSettings(prev => ({
      ...prev,
      [key]: value
    }))
  }

  const handleSave = () => {
    try {
      localStorage.setItem('connectmeet-settings', JSON.stringify(settings))
      onSave?.(settings)
      toast.success('Settings saved successfully!')
      onClose?.()
    } catch (error) {
      console.error('Settings save error:', error)
      toast.error('Unable to save settings')
    }
  }

  const SelectField = ({ label, icon: Icon, value, options, onChange }) => (
    <div className="space-y-2">
      <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
        <Icon size={17} />
        {label}
      </label>

      <select
        value={value}
        onChange={e => onChange(e.target.value)}
        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-indigo-500"
      >
        {options.length === 0 ? (
          <option value="">No devices found</option>
        ) : (
          options.map((option, index) => (
            <option key={option.deviceId || index} value={option.deviceId}>
              {option.label || `${label} ${index + 1}`}
            </option>
          ))
        )}
      </select>
    </div>
  )

  const ToggleSetting = ({ title, description, checked, onChange }) => (
    <div className="flex items-center justify-between gap-4 py-3">
      <div>
        <h4 className="text-sm font-semibold text-slate-800">{title}</h4>
        <p className="text-xs text-slate-500 mt-1">{description}</p>
      </div>

      <button
        type="button"
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 rounded-full transition ${
          checked ? 'bg-indigo-600' : 'bg-slate-300'
        }`}
        aria-label={`Toggle ${title}`}
        aria-pressed={checked}
      >
        <span
          className={`absolute top-1 size-4 rounded-full bg-white transition ${
            checked ? 'left-6' : 'left-1'
          }`}
        />
      </button>
    </div>
  )

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-white px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-indigo-100 p-2 text-indigo-600">
              <Settings size={21} />
            </div>

            <div>
              <h2 className="text-lg font-bold text-slate-900">Meeting Settings</h2>
              <p className="text-xs text-slate-500">
                Customize your meeting experience
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
          >
            <X size={20} />
          </button>
        </div>

        <div className="space-y-6 p-6">
          <section>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-semibold text-slate-900">
                Audio & Video Devices
              </h3>

              <button
                onClick={getDevices}
                disabled={loading}
                className="flex items-center gap-1 text-xs text-indigo-600 hover:text-indigo-800 disabled:opacity-50"
              >
                <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
                Refresh
              </button>
            </div>

            <div className="space-y-4">
              <SelectField
                label="Microphone"
                icon={Mic}
                value={settings.microphone}
                options={devices.microphones}
                onChange={value => updateSetting('microphone', value)}
              />

              <SelectField
                label="Camera"
                icon={Video}
                value={settings.camera}
                options={devices.cameras}
                onChange={value => updateSetting('camera', value)}
              />

              <SelectField
                label="Speaker"
                icon={Volume2}
                value={settings.speaker}
                options={devices.speakers}
                onChange={value => updateSetting('speaker', value)}
              />
            </div>
          </section>

          <hr />

          <section>
            <h3 className="mb-3 font-semibold text-slate-900">Video Quality</h3>

            <SelectField
              label="Resolution"
              icon={Monitor}
              value={settings.videoQuality}
              options={[
                { deviceId: '360p', label: '360p - Low' },
                { deviceId: '720p', label: '720p - HD' },
                { deviceId: '1080p', label: '1080p - Full HD' }
              ]}
              onChange={value => updateSetting('videoQuality', value)}
            />
          </section>

          <hr />

          <section>
            <h3 className="mb-2 font-semibold text-slate-900">
              Additional Settings
            </h3>

            <ToggleSetting
              title="Background Blur"
              description="Blur your background during meetings"
              checked={settings.backgroundBlur}
              onChange={value => updateSetting('backgroundBlur', value)}
            />

            <hr />

            <ToggleSetting
              title="Noise Cancellation"
              description="Reduce unwanted background noise"
              checked={settings.noiseCancellation}
              onChange={value => updateSetting('noiseCancellation', value)}
            />
          </section>
        </div>

        <div className="sticky bottom-0 flex justify-end gap-3 border-t bg-white px-6 py-4">
          <button
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            Cancel
          </button>

          <button
            onClick={handleSave}
            className="flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            <Save size={16} />
            Save Settings
          </button>
        </div>
      </div>
    </div>
  )
}

export default MeetingSettings
