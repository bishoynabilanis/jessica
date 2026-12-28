import { exportablePayload } from '@/lib/backupSafe'
import { syncAnalyticsConsent } from '@/lib/analytics'
import { Link } from 'react-router-dom'
import { useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  Bell,
  Check,
  ChevronRight,
  CloudOff,
  Database,
  Download,
  Eye,
  EyeOff,
  Fingerprint,
  GraduationCap,
  KeyRound,
  Globe2,
  Users,
  Share2,
  Languages,
  Laptop,
  Loader2,
  Lock,
  MoonStar,
  RefreshCw,
  Save,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  Type,
  Upload,
  User,
  Volume2,
  Wand2,
  Zap,
} from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { KeyTutorial } from '@/components/KeyTutorial'
import { AiModeCard } from '@/components/AiModeCard'
import { Button } from '@/components/ui/Button'
import { Card, ProgressBar } from '@/components/ui/Card'
import { Toggle, Segmented } from '@/components/ui/Toggle'
import { useApp, levelInfo } from '@/store/useApp'
import { useUI } from '@/store/useUI'
import { validateKey } from '@/lib/gemini'
import { PROVIDERS, providerFor } from '@/lib/providers'
import {
  checkForUpdate,
  requestNotificationPermission,
  sendLocalNotification,
  useInstallPrompt,
} from '@/hooks/usePlatform'
import { countCards, wipeDatabase } from '@/lib/db'
import { exportFullBackup, restoreFullBackup } from '@/lib/backup'
import { riddleForDate } from '@/data/riddles'
import { cn, todayKey } from '@/lib/utils'
import { defaultGradeForStage, gradesForStage, stageForGrade, type SchoolStage } from '@/lib/stage'
import { CURRICULA, GLOBAL_LEVELS, hasOfficialLibrary } from '@/lib/curriculum'
import { gradeLabel } from '@/data/officialBooks'
import { VOICE_LOCALES, defaultVoiceLocale, pickVoice, resolveVoiceLocale } from '@/lib/voices'
import { listEgyptianVoices, type CloudVoice } from '@/lib/ai/tts'
import { SCHOOL_TYPES } from '@/lib/school'

import { catalogTemplate, parseCommunityCatalog } from '@/lib/communityCatalog'
import { localOpens, readCounters, type AppCounters } from '@/lib/counter'
import { useSpeech } from '@/lib/speech'
import { UI_LANGUAGES } from '@/i18n'
import { counterTr as tr } from '@/i18n/counters'

type KeyStatus = 'idle' | 'checking' | 'valid' | 'invalid'

export function Settings() {
  const state = useApp()
  const {
    name,
    xp,
    apiKey,
    model,
    settings,
    setName,
    setApiKey,
    setProvider,
    setModel,
    updateSettings,
    importState,
    resetAll,
    vault,
    planner,
    exams,
    completedTopics,
    bookProgress,
    communityBooks,
    addCommunityBooks,
    clearCommunityBooks,
    onboarded,
  } = state
  const pushToast = useUI((s) => s.pushToast)

  const refreshCounters = async () => {
    setCounting(true)
    try {
      setCounters(await readCounters())
    } finally {
      setCounting(false)
    }
  }

  useEffect(() => {
    void refreshCounters()
  }, [])
  const { canInstall, installed, install } = useInstallPrompt()
  const { speak } = useSpeech()
  // the share sheet only ever needs the setter here
  const [, setShareOpen] = useState(false)
  const [counters, setCounters] = useState<AppCounters | null>(null)
  const [counting, setCounting] = useState(false)
  const communityRef = useRef<HTMLInputElement>(null)
  const { level } = levelInfo(xp)
  const [ttsVoices, setTtsVoices] = useState<SpeechSynthesisVoice[]>([])
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    const load = () => setTtsVoices(window.speechSynthesis.getVoices())
    load()
    window.speechSynthesis.addEventListener('voiceschanged', load)
    return () => window.speechSynthesis.removeEventListener('voiceschanged', load)
  }, [])
  const arabicLocale = resolveVoiceLocale('ar', settings)
  const activeVoice =
    (settings.voiceName ? ttsVoices.find((voice) => voice.voiceURI === settings.voiceName) : undefined) ||
    pickVoice(ttsVoices, arabicLocale)
  const hasEgyptianVoice = ttsVoices.some((voice) => /^ar-eg/i.test(voice.lang.replace('_', '-')))
  const [cloudVoices, setCloudVoices] = useState<CloudVoice[]>([])
  const [loadingCloudVoices, setLoadingCloudVoices] = useState(false)
  const geminiReady = Boolean((state.aiKeys.gemini || (settings.aiProvider === 'gemini' ? apiKey : '')).trim())
  const voiceOptions = ttsVoices.filter(
    (voice) => voice.lang.split('-')[0].toLowerCase() === arabicLocale.split('-')[0].toLowerCase(),
  )
  const platform =
    typeof navigator === 'undefined'
      ? 'other'
      : /android/i.test(navigator.userAgent)
        ? 'android'
        : /iphone|ipad|ipod/i.test(navigator.userAgent)
          ? 'ios'
          : /mac/i.test(navigator.platform)
            ? 'mac'
            : /win/i.test(navigator.platform)
              ? 'windows'
              : 'other'
  const installHint =
    platform === 'android'
      ? 'Android: Settings → System → Languages → Text-to-speech → Google Speech Services → Install voice data → Arabic (Egypt).'
      : platform === 'ios'
        ? 'iPhone/iPad: Settings → Accessibility → Spoken Content → Voices → Arabic → Egypt.'
        : platform === 'mac'
          ? 'Mac: System Settings → Accessibility → Spoken Content → System Voice → Manage Voices → Arabic → Egypt.'
          : platform === 'windows'
            ? 'Windows: Settings → Time & Language → Speech → Add voices → Arabic (Egypt).'
            : 'Open your system speech settings and install an Arabic (Egypt) voice.'

  const loadCloudVoices = async () => {
    const key = (state.aiKeys.gemini || (settings.aiProvider === 'gemini' ? apiKey : '')).trim()
    if (!key) {
      pushToast({ title: tr('Add a Gemini key first to use the Egyptian cloud voice.'), type: 'info' })
      return
    }
    setLoadingCloudVoices(true)
    try {
      const list = await listEgyptianVoices(key)
      setCloudVoices(list)
      if (list.length && !list.some((voice) => voice.id === settings.ttsVoice)) {
        updateSettings({ ttsVoice: list[0].id })
      }
      pushToast({ title: tr('{n} Egyptian voices ready.', { n: list.length }), type: 'success' })
    } catch {
      pushToast({ title: tr('Could not load the voice list.'), type: 'error' })
    } finally {
      setLoadingCloudVoices(false)
    }
  }

  // Choosing the cloud engine should not land on a generic prebuilt voice; fetch
  // the real Egyptian (female) voices once a Gemini key is present.
  useEffect(() => {
    if (settings.voiceEngine !== 'cloud' || !geminiReady) return
    if (cloudVoices.length || loadingCloudVoices) return
    void loadCloudVoices()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.voiceEngine, geminiReady])

  const [draftKey, setDraftKey] = useState(apiKey)
  const [showKey, setShowKey] = useState(false)
  const [keyStatus, setKeyStatus] = useState<KeyStatus>(apiKey ? 'valid' : 'idle')
  const [keyMessage, setKeyMessage] = useState(apiKey ? tr('Saved on this device.') : '')
  const provider = providerFor(settings.aiProvider)
  const [profile, setProfile] = useState({
    name,
    studentName: settings.studentName,
    school: settings.school,
    grade: settings.grade,
    parentPhone: settings.parentPhone,
  })
  const [cardCount, setCardCount] = useState<number | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const [busy, setBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const zipRef = useRef<HTMLInputElement>(null)
  const [fullBusy, setFullBusy] = useState(false)

  useEffect(() => {
    countCards()
      .then(setCardCount)
      .catch(() => setCardCount(null))
  }, [])

  const saveProfile = () => {
    setName(profile.name.trim())
    updateSettings({
      studentName: profile.studentName.trim(),
      school: profile.school.trim(),
      grade: profile.grade.trim() || tr('First Preparatory'),
      parentPhone: profile.parentPhone.trim(),
    })
    pushToast({ title: tr("Profile saved"), description: tr("Your details stay on this device."), type: 'success' })
  }

  const checkKey = async () => {
    const key = draftKey.trim()
    if (!key) {
      setKeyStatus('invalid')
      setKeyMessage(tr('Paste a Gemini API key first.'))
      return
    }
    setKeyStatus('checking')
    setKeyMessage(tr('Talking to Google…'))
    const result = await validateKey(key)
    if (result.ok) {
      setApiKey(key)
      setKeyStatus('valid')
      setKeyMessage(result.message)
      pushToast({ title: tr("Gemini connected"), description: tr("Your AI tutor is ready."), type: 'success' })
    } else {
      setKeyStatus('invalid')
      setKeyMessage(result.message)
      pushToast({ title: tr("Key not accepted"), description: result.message, type: 'error' })
    }
  }

  const exportData = () => {
    const data = useApp.getState()
    const payload = exportablePayload(data)
    const blob = new Blob([JSON.stringify({ app: 'jessica', version: 2, exportedAt: Date.now(), data: payload }, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `jessica-backup-${todayKey()}.json`
    link.click()
    URL.revokeObjectURL(url)
    pushToast({ title: tr("Backup downloaded"), description: tr("Keep this file safe — it has your XP and notes."), type: 'success' })
  }

  const importData = async (file: File) => {
    setBusy(true)
    try {
      const text = await file.text()
      const parsed = JSON.parse(text)
      const data = parsed?.data || parsed
      if (!data || typeof data !== 'object') throw new Error('This file does not look like a Jessica backup.')
      importState(data)
      pushToast({
        title: tr("Backup restored"),
        description: tr("Your progress is back. The API key was not imported for safety."),
        type: 'success',
      })
      const next = useApp.getState()
      setProfile({
        name: next.name,
        studentName: next.settings.studentName,
        school: next.settings.school,
        grade: next.settings.grade,
        parentPhone: next.settings.parentPhone,
      })
    } catch (err) {
      pushToast({
        title: tr("Could not restore backup"),
        description: err instanceof Error ? err.message : 'Check the JSON file and try again.',
        type: 'error',
      })
    } finally {
      setBusy(false)
    }
  }

  const doReset = async () => {
    setBusy(true)
    try {
      resetAll()
      await wipeDatabase()
      pushToast({
        title: tr("Fresh start"),
        description: tr("Progress, messages and flashcards were cleared. Your API key was kept."),
        type: 'info',
      })
      setConfirmReset(false)
    } catch {
      pushToast({ title: tr("Reset partially completed"), description: tr("Reload the app to finish clearing data."), type: 'error' })
    } finally {
      setBusy(false)
    }
  }

  const enableNotifications = async () => {
    const permission = await requestNotificationPermission()
    updateSettings({ notifications: permission === 'granted' })
    if (permission === 'granted') {
      const riddle = riddleForDate(todayKey())
      await sendLocalNotification(tr('Your daily riddle is ready'), riddle.question)
      pushToast({ title: tr("Daily reminders on"), description: tr("A riddle will greet you at 4 PM while Jessica is open."), type: 'success' })
    } else {
      pushToast({
        title: tr("Notifications not enabled"),
        description: tr("Your browser blocked them. Allow notifications in site settings."),
        type: 'info',
      })
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={tr("Settings")}
        title={tr("Make Jessica feel like yours")}
        subtitle={tr("Your key, your comfort settings and your data — all stored locally on this device.")}
        icon={<Fingerprint className="h-5 w-5" />}
      />

      <div className="grid gap-4 xl:grid-cols-[1.15fr_1fr]">
        <div className="space-y-4">
          {/* API KEY */}
          <Card className="p-4 sm:p-5">
            <div className="mb-3 flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-aurora-400/10 text-aurora-300">
                <KeyRound className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-base font-extrabold text-main">{tr("AI provider & key")}</h2>
                <p className="text-[11px] leading-relaxed text-muted">
                  {tr("Bring your own key from Gemini, OpenAI, Claude or any compatible endpoint. It is stored in this browser only.")}
                </p>
              </div>
              <span
                className={cn(
                  'chip shrink-0',
                  apiKey ? 'border-aurora-400/30 text-aurora-200' : 'border-coral/30 text-coral',
                )}
              >
                <span className={cn('h-1.5 w-1.5 rounded-full', apiKey ? 'animate-pulse bg-aurora-400' : 'bg-coral')} />
                {apiKey ? tr('Connected') : tr('Missing')}
              </span>
            </div>

            <div className="mb-2.5 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {PROVIDERS.map((option) => (
                <button
                  key={option.id}
                  onClick={() => {
                    setProvider(option.id)
                    setDraftKey('')
                    setKeyStatus('idle')
                    setKeyMessage('')
                  }}
                  className={cn(
                    'rounded-xl border px-2.5 py-2 text-start transition',
                    settings.aiProvider === option.id
                      ? 'border-aurora-400/50 bg-aurora-400/10'
                      : 'border-line bg-card-2 hover:bg-white/5',
                  )}
                >
                  <span className="block text-[10px] font-extrabold text-main">{option.label}</span>
                  <span className="block text-[8px] leading-snug text-muted">{tr(option.tagline)}</span>
                </button>
              ))}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <input
                  value={draftKey}
                  onChange={(e) => {
                    setDraftKey(e.target.value)
                    setKeyStatus('idle')
                  }}
                  type={showKey ? 'text' : 'password'}
                  placeholder={provider.keyHint}
                  spellCheck={false}
                  autoComplete="off"
                  className="field pr-10 font-mono text-xs"
                />
                <button
                  onClick={() => setShowKey((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted transition hover:text-main"
                  aria-label={showKey ? tr('Hide key') : tr('Show key')}
                >
                  {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <Button onClick={checkKey} loading={keyStatus === 'checking'} className="shrink-0">
                {keyStatus === 'valid' ? <Check className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
                {keyStatus === 'valid' ? tr('Re-check key') : tr('Save & test')}
              </Button>
            </div>

            {provider.docsUrl && (
              <a
                href={provider.docsUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-flex items-center gap-1.5 rounded-xl border border-aurora-400/30 bg-aurora-400/10 px-3 py-2 text-[11px] font-bold text-aurora-200 transition hover:bg-aurora-400/15"
              >
                <KeyRound className="h-3.5 w-3.5" />
                {tr('Get a key from {provider}', { provider: provider.label })}
                <ChevronRight className="h-3.5 w-3.5" />
              </a>
            )}

            {!apiKey && settings.aiProvider === 'gemini' && <KeyTutorial />}

            <div className="mt-3">
              <AiModeCard />
            </div>

            {keyMessage && (
              <p
                className={cn(
                  'mt-2 rounded-xl border px-3 py-2 text-[10px] leading-relaxed',
                  keyStatus === 'invalid'
                    ? 'border-coral/30 bg-coral/10 text-coral'
                    : keyStatus === 'valid'
                      ? 'border-aurora-400/25 bg-aurora-400/10 text-aurora-200'
                      : 'border-line bg-card-2 text-muted',
                )}
              >
                {keyStatus === 'checking' && <Loader2 className="mr-1 inline h-3 w-3 animate-spin" />}
                {keyMessage}
              </p>
            )}

            {settings.aiProvider === 'custom' && (
              <label className="mt-3 block">
                <span className="label mb-1 block">{tr('Endpoint base URL')}</span>
                <input
                  value={settings.aiBaseUrl}
                  onChange={(e) => updateSettings({ aiBaseUrl: e.target.value })}
                  placeholder="https://api.example.com/v1"
                  dir="ltr"
                  spellCheck={false}
                  className="field font-mono text-[11px]"
                />
              </label>
            )}

            <div className="mt-3">
              <span className="label mb-1.5 block">{tr("Model")}</span>
              {settings.aiProvider === 'custom' ? (
                <input
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder="model-name"
                  dir="ltr"
                  spellCheck={false}
                  className="field font-mono text-[11px]"
                />
              ) : (
              <div className="grid gap-1.5 sm:grid-cols-2">
                {provider.models.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => {
                      setModel(m.id)
                      pushToast({ title: tr('{name} selected', { name: m.label }), type: 'info' })
                    }}
                    className={cn(
                      'flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition',
                      model === m.id ? 'border-aurora-400/40 bg-aurora-400/10' : 'border-line bg-card-2 hover:bg-white/5',
                    )}
                  >
                    <span className={cn('grid h-7 w-7 place-items-center rounded-lg', model === m.id ? 'bg-aurora-400 text-ink-950' : 'bg-white/5 text-muted')}>
                      <Zap className="h-3.5 w-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[10px] font-extrabold text-main">{m.label}</span>
                      <span className="block truncate text-[9px] text-muted">{m.hint ? tr(m.hint) : ''}</span>
                    </span>
                    {model === m.id && <Check className="h-3.5 w-3.5 shrink-0 text-aurora-300" />}
                  </button>
                ))}
              </div>
              )}
            </div>

            <div className="mt-3 flex items-start gap-2 rounded-xl border border-sun/20 bg-sun/10 p-2.5">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sun" />
              <p className="text-[10px] leading-relaxed text-sun/90">
                {tr('Requests go straight from your browser to Google. No middle server ever sees your key. Never share it publicly or commit it to a repository.')}
              </p>
            </div>
          </Card>

          {/* PROFILE */}
          <Card className="p-4 sm:p-5">
            <div className="mb-3 flex items-center gap-2">
              <User className="h-4 w-4 text-aurora-300" />
              <h2 className="text-sm font-extrabold text-main">{tr("Student profile")}</h2>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <label className="block">
                <span className="label mb-1 block">{tr("Display name")}</span>
                <input
                  value={profile.name}
                  onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                  placeholder={tr("Your first name")}
                  className="field text-xs"
                />
              </label>
              <label className="block">
                <span className="label mb-1 block">{tr("Full name (certificates)")}</span>
                <input
                  value={profile.studentName}
                  onChange={(e) => setProfile({ ...profile, studentName: e.target.value })}
                  placeholder={tr("Student full name")}
                  className="field text-xs"
                />
              </label>
              <label className="block">
                <span className="label mb-1 block">{tr("Grade")}</span>
                <input
                  value={profile.grade}
                  onChange={(e) => setProfile({ ...profile, grade: e.target.value })}
                  className="field text-xs"
                />
              </label>
              <label className="block">
                <span className="label mb-1 block">{tr("School")}</span>
                <input
                  value={profile.school}
                  onChange={(e) => setProfile({ ...profile, school: e.target.value })}
                  placeholder={tr("School name")}
                  className="field text-xs"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="label mb-1 block">{tr("Parent WhatsApp number")}</span>
                <input
                  value={profile.parentPhone}
                  onChange={(e) => setProfile({ ...profile, parentPhone: e.target.value })}
                  placeholder={tr("+20 1X XXX XXXX")}
                  inputMode="tel"
                  className="field text-xs"
                />
                <span className="mt-1 block text-[9px] leading-relaxed text-muted-2">
                  {settings.language === 'ar'
                    ? 'الرقم محفوظ في المتصفح ده لتقرير ولي الأمر، ومش بيتبعت تلقائيًا. لما تفتح واتساب، الرقم بيتنقل لواتساب وإنت بتختار تبعت التقرير ولا لأ. الرقم كمان موجود في أي نسخة احتياطية بتصدّرها.'
                    : 'Saved in this browser for the parent report. Nothing is sent automatically. When you open WhatsApp, the number is passed to WhatsApp; you choose whether to send the report. The number is also included in backups you export.'}
                </span>
              </label>
            </div>
            <Button className="mt-3" size="sm" onClick={saveProfile}>
              <Save className="h-3.5 w-3.5" /> {tr("Save profile")}
            </Button>
          </Card>

          {/* ACCESSIBILITY */}
          <Card className="p-4 sm:p-5">
            <div className="mb-1 flex items-center gap-2">
              <Type className="h-4 w-4 text-violet-glow" />
              <h2 className="text-sm font-extrabold text-main">{tr("Comfort & accessibility")}</h2>
            </div>
            <p className="mb-2 text-[10px] text-muted">{tr("Small adjustments that make reading and focus easier.")}</p>

            <div className="mb-3">
              <span className="label mb-1.5 block">{tr('Where do you study?')}</span>
              <div className="grid grid-cols-2 gap-1.5">
                {CURRICULA.map((option) => (
                  <button
                    key={option.id}
                    onClick={() => updateSettings({ curriculum: option.id })}
                    className={cn(
                      'rounded-xl border px-2.5 py-2 text-start transition',
                      settings.curriculum === option.id
                        ? 'border-aurora-400/50 bg-aurora-400/10'
                        : 'border-line bg-card-2 hover:bg-white/5',
                    )}
                  >
                    <span className="text-sm">{option.emoji}</span>
                    <span className="ms-1.5 text-[11px] font-extrabold text-main">{tr(option.label)}</span>
                  </button>
                ))}
              </div>
            </div>

            {settings.curriculum === 'egypt' && (
  <div className="mt-3">
    <span className="label mb-1.5 block">{tr('School type')}</span>
    <div className="grid grid-cols-2 gap-1.5">
      {SCHOOL_TYPES.map((option) => (
        <button
          key={option.id}
          onClick={() => updateSettings({ schoolType: option.id })}
          className={cn(
            'rounded-2xl border p-2.5 text-start transition',
            settings.schoolType === option.id
              ? 'border-aurora-400/50 bg-aurora-400/10'
              : 'border-line bg-card-2 hover:bg-white/5',
          )}
        >
          <span className="text-base">{option.emoji}</span>
          <span className="mt-1 block text-[11px] font-extrabold text-main">{tr(option.label)}</span>
          <span className="block text-[9px] leading-snug text-muted">{tr(option.hint)}</span>
        </button>
      ))}
    </div>
  </div>
)}

            <div className="mb-3">
              <span className="label mb-1.5 block">
                {hasOfficialLibrary(settings.curriculum) ? tr('Stage') : tr('Learner level')}
              </span>
              {hasOfficialLibrary(settings.curriculum) ? (
                <>
                  <Segmented
                    options={[
                      { value: 'primary', label: 'Primary stage' },
                      { value: 'prep', label: 'Preparatory stage' },
                    ]}
                    value={stageForGrade(settings.gradeLevel)}
                    onChange={(value) => updateSettings({ gradeLevel: defaultGradeForStage(value as SchoolStage) })}
                  />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {gradesForStage(stageForGrade(settings.gradeLevel)).map((value) => (
                      <button
                        key={value}
                        onClick={() => updateSettings({ gradeLevel: value })}
                        className={cn(
                          'rounded-xl border px-2.5 py-1.5 text-[10px] font-bold transition',
                          settings.gradeLevel === value
                            ? 'border-aurora-400/50 bg-aurora-400/15 text-aurora-200'
                            : 'border-line bg-card-2 text-muted hover:text-main',
                        )}
                      >
                        {tr(gradeLabel(value))}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <div className="grid gap-1.5">
                  {GLOBAL_LEVELS.map((level) => (
                    <button
                      key={level.grade}
                      onClick={() => updateSettings({ gradeLevel: level.grade })}
                      className={cn(
                        'rounded-xl border px-3 py-2 text-start text-[11px] font-bold transition',
                        settings.gradeLevel === level.grade
                          ? 'border-aurora-400/50 bg-aurora-400/10 text-aurora-200'
                          : 'border-line bg-card-2 text-muted hover:text-main',
                      )}
                    >
                      {tr(level.label)}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {stageForGrade(settings.gradeLevel) === 'primary' && (
              <div className="mb-3">
                <span className="label mb-1.5 block">{tr('Primary interface')}</span>
                <Segmented
                  options={[
                    { value: 'auto', label: 'Automatic' },
                    { value: 'kids', label: 'Kids world' },
                    { value: 'study', label: 'Study mode' },
                  ]}
                  value={settings.primaryUi}
                  onChange={(value) => updateSettings({ primaryUi: value as 'auto' | 'kids' | 'study' })}
                />
                <p className="mt-1 text-[10px] text-muted-2">
                  {tr('Automatic: playful world for grades 1–4, full study tools for 5–6.')}
                </p>
              </div>
            )}

            <div className="mb-3">
              <span className="label mb-1.5 flex items-center gap-1.5">
                <Languages className="h-3 w-3" /> {tr('Language')}
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {UI_LANGUAGES.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => updateSettings({ language: item.id })}
                    className={cn(
                      'rounded-xl border px-3 py-2 text-start text-[11px] font-bold transition',
                      settings.language === item.id
                        ? 'border-aurora-400/50 bg-aurora-400/10 text-aurora-200'
                        : 'border-line bg-card-2 text-muted hover:text-main',
                    )}
                  >
                    {item.label}
                    {item.id !== 'en' && item.id !== 'ar' ? (
                      <span className="ms-1 text-[8px] font-semibold uppercase text-muted-2">beta</span>
                    ) : null}
                  </button>
                ))}
              </div>
              <p className="mt-1 text-[10px] text-muted-2">{tr('You can switch any time from the top bar.')}</p>
            </div>

            <div className="mb-3">
              <span className="label mb-1.5 flex items-center gap-1.5">
                <Volume2 className="h-3 w-3" /> {tr('Voice & accent')}
              </span>

              <div className="grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  data-testid="voice-engine-device"
                  onClick={() => updateSettings({ voiceEngine: 'device' })}
                  className={cn(
                    'rounded-2xl border p-3 text-start transition',
                    settings.voiceEngine !== 'cloud'
                      ? 'border-aurora-400/50 bg-aurora-400/10'
                      : 'border-line bg-card-2 hover:bg-white/5',
                  )}
                >
                  <p className="text-xs font-bold text-main">{tr('Device voice — free and offline')}</p>
                  <p className="mt-0.5 text-[10px] text-muted-2">
                    {hasEgyptianVoice ? tr('An Egyptian voice is installed here.') : tr('Reads with the closest Arabic voice installed.')}
                  </p>
                </button>
                <button
                  type="button"
                  data-testid="voice-engine-cloud"
                  onClick={() => updateSettings({ voiceEngine: 'cloud' })}
                  className={cn(
                    'rounded-2xl border p-3 text-start transition',
                    settings.voiceEngine === 'cloud'
                      ? 'border-violet-neon/60 bg-violet-neon/15'
                      : 'border-line bg-card-2 hover:bg-white/5',
                  )}
                >
                  <p className="text-xs font-bold text-main">{tr('Gemini Egyptian voice — uses your key')}</p>
                  <p className="mt-0.5 text-[10px] text-muted-2">
                    {geminiReady ? tr('Real Egyptian Arabic, generated by Gemini.') : tr('Add a Gemini key first to use the Egyptian cloud voice.')}
                  </p>
                </button>
              </div>

              {settings.voiceEngine === 'cloud' ? (
                <div className="mt-2 space-y-2" data-testid="voice-cloud-panel">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={settings.ttsVoice}
                      onChange={(event) => updateSettings({ ttsVoice: event.target.value })}
                      className="field flex-1 text-sm"
                      data-testid="voice-cloud-select"
                    >
                      {cloudVoices.length === 0 && (
                        <>
                          <option value="Kore">Kore — {tr('Female')}</option>
                          <option value="Aoede">Aoede — {tr('Female')}</option>
                          <option value="Leda">Leda — {tr('Female')}</option>
                          <option value="Achernar">Achernar — {tr('Female')}</option>
                        </>
                      )}
                      {cloudVoices.map((voice) => (
                        <option key={voice.id} value={voice.id}>
                          {voice.name}
                          {voice.accent ? ` · ${voice.accent}` : ''}
                          {voice.gender ? ` · ${tr(voice.gender === 'female' ? 'Female' : voice.gender === 'male' ? 'Male' : 'Neutral')}` : ''}
                        </option>
                      ))}
                    </select>
                    <Button size="sm" variant="secondary" onClick={loadCloudVoices} loading={loadingCloudVoices} data-testid="voice-cloud-load">
                      <Sparkles className="h-3.5 w-3.5" /> {loadingCloudVoices ? tr('Loading voices…') : tr('Load the Egyptian voices')}
                    </Button>
                  </div>
                  <p className="text-[10px] leading-relaxed text-muted-2">
                    {tr('Uses your Gemini key. Long passages cost more of your quota.')}
                  </p>
                  {!geminiReady && (
                    <p className="text-[10px] font-bold leading-relaxed text-amber-600" data-testid="voice-cloud-key-note">
                      {tr('Add a Gemini key first to use the Egyptian cloud voice.')}
                    </p>
                  )}
                </div>
              ) : (
                <div className="mt-2 space-y-2" data-testid="voice-device-panel">
                  <select
                    value={settings.voiceLocale}
                    onChange={(event) => updateSettings({ voiceLocale: event.target.value })}
                    className="field text-sm"
                  >
                    <option value="">{tr('Automatic')} · {defaultVoiceLocale(settings)}</option>
                    {VOICE_LOCALES.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label} — {item.id}
                      </option>
                    ))}
                  </select>
                  <select
                    value={settings.voiceName}
                    onChange={(event) => updateSettings({ voiceName: event.target.value })}
                    className="field text-sm"
                    data-testid="voice-device-select"
                  >
                    <option value="">{tr('Automatic (best on this device)')}</option>
                    {voiceOptions.map((voice) => (
                      <option key={voice.voiceURI} value={voice.voiceURI}>
                        {voice.name} ({voice.lang})
                      </option>
                    ))}
                  </select>
                  <p className="text-[10px] font-bold text-muted" data-testid="voice-in-use">
                    {activeVoice
                      ? tr('Selected voice: {name}', { name: `${activeVoice.name} (${activeVoice.lang})` })
                      : tr('No matching voice is installed on this device yet.')}
                  </p>
                  {settings.language === 'ar' && !hasEgyptianVoice && (
                    <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-2">
                      <p className="text-[10px] font-bold text-amber-600">{tr('No Egyptian voice on this device')}</p>
                      <p className="mt-1 text-[10px] leading-relaxed text-muted-2" data-testid="voice-install-hint">
                        {tr(installHint)}
                      </p>
                    </div>
                  )}
                </div>
              )}

              <Button
                size="sm"
                variant="secondary"
                className="mt-1.5"
                data-testid="voice-test"
                onClick={() =>
                  speak(
                    settings.language === 'ar'
                      ? tr('Hey! I am Jessica. Let us study your lesson together, step by step.')
                      : tr('This is how Jessica sounds on your device.'),
                    settings.language,
                  )
                }
              >
                <Volume2 className="h-3.5 w-3.5" /> {tr('Test the voice')}
              </Button>
            </div>

            <div className="mb-3 grid grid-cols-2 gap-2">
              <button
                onClick={() => updateSettings({ theme: 'dark' })}
                className={cn(
                  'rounded-2xl border p-3 text-left transition',
                  settings.theme === 'dark' ? 'border-aurora-400/50 bg-aurora-400/10' : 'border-line bg-card-2',
                )}
              >
                <MoonStar className="mb-2 h-4 w-4 text-violet-glow" />
                <p className="text-xs font-bold text-main">{tr("Midnight")}</p>
                <p className="text-[10px] text-muted">{tr("Focus after sunset")}</p>
              </button>
              <button
                onClick={() => updateSettings({ theme: 'light' })}
                className={cn(
                  'rounded-2xl border p-3 text-left transition',
                  settings.theme === 'light' ? 'border-aurora-400/50 bg-aurora-400/10' : 'border-line bg-card-2',
                )}
              >
                <Sun className="mb-2 h-4 w-4 text-sun" />
                <p className="text-xs font-bold text-main">{tr("Daylight")}</p>
                <p className="text-[10px] text-muted">{tr("Soft and bright")}</p>
              </button>
            </div>

            <div className="mb-2">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="label">{tr("Text size")}</span>
                <span className="text-[11px] font-bold text-aurora-300">{settings.textScale}%</span>
              </div>
              <input
                type="range"
                min={90}
                max={135}
                step={5}
                value={settings.textScale}
                onChange={(e) => updateSettings({ textScale: Number(e.target.value) })}
                className="range-jessica w-full"
              />
            </div>

            <div className="mb-2">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="label flex items-center gap-1.5">
                  <Volume2 className="h-3 w-3" /> {tr("Speaking speed")}
                </span>
                <span className="text-[11px] font-bold text-aurora-300">{settings.ttsRate.toFixed(2)}×</span>
              </div>
              <input
                type="range"
                min={0.6}
                max={1.4}
                step={0.05}
                value={settings.ttsRate}
                onChange={(e) => updateSettings({ ttsRate: Number(e.target.value) })}
                className="range-jessica w-full"
              />
            </div>

            <div className="space-y-1 border-t border-line pt-2">
              <Toggle
                checked={settings.dyslexiaFont}
                onChange={(v) => updateSettings({ dyslexiaFont: v })}
                label={tr("Font with clearer letters")}
                description={tr("Atkinson Hyperlegible across the whole app.")}
                icon={<Type className="h-4 w-4" />}
              />
              <Toggle
                checked={settings.reduceMotion}
                onChange={(v) => updateSettings({ reduceMotion: v })}
                label={tr("Reduce motion")}
                description={tr("Calmer transitions for focus or sensitivity.")}
                icon={<Sparkles className="h-4 w-4" />}
              />
              <Toggle
                checked={settings.autoSpeak}
                onChange={(v) => updateSettings({ autoSpeak: v })}
                label={tr("Read tutor answers aloud")}
                description={tr("Hands-free study while you follow along.")}
                icon={<Volume2 className="h-4 w-4" />}
              />
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          {/* LEVEL CARD */}
          <Card className="relative overflow-hidden p-4 sm:p-5">
            <div className="absolute inset-0 bg-[radial-gradient(400px_200px_at_20%_0%,rgba(139,92,246,.2),transparent_65%)]" />
            <div className="relative flex items-center gap-3">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-aurora-400 to-violet-neon text-lg font-black text-ink-950">
                {level}
              </span>
              <div>
                <p className="font-display text-lg font-extrabold text-main">{tr("Level")} {level}</p>
                <p className="text-[11px] text-muted">{xp.toLocaleString()} {tr("total XP ·")} {completedTopics.length} {tr("chapters mastered")}</p>
              </div>
            </div>
            <ProgressBar value={xp % 300} max={300} className="relative mt-3" />
            <p className="relative mt-1 text-[10px] font-semibold text-muted">
              {300 - (xp % 300)} {tr("XP to level")} {level + 1}
            </p>
          </Card>

          {/* NOTIFICATIONS */}
          <Card className="p-4 sm:p-5">
            <div className="mb-2 flex items-center gap-2">
              <Bell className="h-4 w-4 text-sun" />
              <h2 className="text-sm font-extrabold text-main">{tr("Daily riddle reminder")}</h2>
            </div>
            <p className="text-[10px] leading-relaxed text-muted">
              {tr('At 4 PM Jessica can nudge you with the daily riddle. Because this app is fully static, reminders only fire while the app is open — no background push server is involved.')}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" variant={settings.notifications ? 'secondary' : 'primary'} onClick={enableNotifications}>
                <Bell className="h-3.5 w-3.5" />
                {settings.notifications ? tr('Reminders are on') : tr('Enable reminders')}
              </Button>
              {settings.notifications && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    const riddle = riddleForDate(todayKey())
                    sendLocalNotification(tr('Daily riddle'), riddle.question).then((ok) =>
                      pushToast({
                        title: ok ? tr('Test notification sent') : tr('Notification blocked'),
                        description: ok ? tr('Check your notification centre.') : tr('Allow notifications in browser settings.'),
                        type: ok ? 'success' : 'error',
                      }),
                    )
                  }}
                >
                  {tr("Send a test")}
                </Button>
              )}
            </div>
          </Card>

          {/* INSTALL */}
          <Card className="p-4 sm:p-5">
            <div className="mb-2 flex items-center gap-2">
              {installed ? <Smartphone className="h-4 w-4 text-aurora-300" /> : <Laptop className="h-4 w-4 text-sky" />}
              <h2 className="text-sm font-extrabold text-main">{tr("Install & offline")}</h2>
            </div>
            <p className="text-[10px] leading-relaxed text-muted">
              {tr('Install Jessica for a full-screen app with an offline shell. Your books, flashcards, vault and progress are stored on this device, so they keep working without a connection. AI features need internet.')}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant={canInstall && !installed ? 'primary' : 'secondary'}
                onClick={async () => {
                  const ok = await install()
                  if (!ok && !canInstall) {
                    pushToast({
                      title: tr("Install from your browser menu"),
                      description: tr("Use “Add to Home Screen” or the install icon in the address bar."),
                      type: 'info',
                    })
                  }
                }}
              >
                <Smartphone className="h-3.5 w-3.5" />
                {installed ? tr('Already installed') : canInstall ? tr('Install Jessica') : tr('How to install')}
              </Button>
              <a href="#/install">
                <Button size="sm" variant="ghost">
                  <Download className="h-3.5 w-3.5" /> {tr('Install guide')}
                </Button>
              </a>
              <span className="chip border-aurora-400/25 text-aurora-200">
                <CloudOff className="h-3 w-3" /> {tr("Offline shell")}
              </span>
              <Button
                size="sm"
                variant="ghost"
                data-testid="check-update"
                onClick={async () => {
                  const result = await checkForUpdate()
                  pushToast(
                    result === 'current'
                      ? { title: tr('You are on the latest version.'), type: 'success' }
                      : result === 'updating'
                        ? { title: tr('A new version is installing — the app will reload.'), type: 'info' }
                        : { title: tr('Update check is not available here.'), type: 'info' },
                  )
                }}
              >
                <RefreshCw className="h-3.5 w-3.5" /> {tr('Check for updates')}
              </Button>
              <span className="text-[9px] font-bold text-muted-2" data-testid="app-version">
                {__APP_VERSION__.split('-')[0]}
              </span>
            </div>
          </Card>

          {/* HELP */}
          <Card className="p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-extrabold text-main">{tr('Help & feedback')}</h2>
                <p className="mt-0.5 text-[10px] text-muted">{tr('Guides, answers, and a direct line for suggestions or complaints.')}</p>
              </div>
              <div className="flex gap-2">
                <a href="#/help"><Button size="sm" variant="secondary">{tr('Help centre')}</Button></a>
                <a href="#/feedback"><Button size="sm">{tr('Suggestions & complaints')}</Button></a>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    window.open(
                      `${import.meta.env.BASE_URL}welcome/${settings.language === 'ar' ? '' : 'en/'}faq/`,
                      '_blank',
                      'noopener',
                    )
                  }
                >
                  {tr('Parents FAQ')}
                </Button>
                <a href="#/disclaimer"><Button size="sm" variant="ghost">{tr('Disclaimer')}</Button></a>
              </div>
            </div>
          </Card>

          {/* COMMUNITY CATALOG */}
          <Card className="p-4 sm:p-5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-violet-glow" />
                <h2 className="text-sm font-extrabold text-main">{tr('Community library')}</h2>
              </div>
              <span className="chip border-violet-neon/25 bg-violet-neon/10 text-violet-glow">
                {tr('{n} books', { n: communityBooks.length })}
              </span>
            </div>
            <p className="mb-3 text-[10px] leading-relaxed text-muted">
              {tr('A teacher or a school can share a catalog file. Import it to see their books in your library, then download and import the PDF locally.')}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => communityRef.current?.click()}>
                {tr('Import catalog')}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  const blob = new Blob([catalogTemplate()], { type: 'application/json' })
                  const url = URL.createObjectURL(blob)
                  const link = document.createElement('a')
                  link.href = url
                  link.download = 'jessica-catalog-template.json'
                  link.click()
                  URL.revokeObjectURL(url)
                }}
              >
                {tr('Download template')}
              </Button>
              {communityBooks.length > 0 && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    const blob = new Blob([JSON.stringify({ books: communityBooks }, null, 2)], { type: 'application/json' })
                    const url = URL.createObjectURL(blob)
                    const link = document.createElement('a')
                    link.href = url
                    link.download = 'jessica-community-catalog.json'
                    link.click()
                    URL.revokeObjectURL(url)
                  }}
                >
                  {tr('Export my catalog')}
                </Button>
              )}
              {communityBooks.length > 0 && (
                <Button size="sm" variant="ghost" onClick={() => clearCommunityBooks()}>
                  {tr('Clear')}
                </Button>
              )}
            </div>
            <input
              ref={communityRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={async (event) => {
                const file = event.target.files?.[0]
                event.target.value = ''
                if (!file) return
                try {
                  const raw = JSON.parse(await file.text())
                  const { books, skipped } = parseCommunityCatalog(raw)
                  if (!books.length) {
                    pushToast({ title: tr('No valid books in this file'), type: 'error' })
                    return
                  }
                  addCommunityBooks(books)
                  pushToast({
                    title: tr('{n} books added to your library', { n: books.length }),
                    description: skipped ? tr('{n} entries were skipped.', { n: skipped }) : undefined,
                    type: 'success',
                  })
                } catch {
                  pushToast({ title: tr('Could not read this catalog file'), type: 'error' })
                }
              }}
            />
          </Card>

          {/* SHARE */}
          <Card className="p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-extrabold text-main">{tr('Share the app')}</h2>
                <p className="mt-0.5 text-[10px] text-muted">{tr('Anyone can install it from the link — no account needed.')}</p>
              </div>
              <Button size="sm" onClick={() => setShareOpen(true)}>
                <Share2 className="h-3.5 w-3.5" /> {tr('Share Jessica')}
              </Button>
            </div>
          </Card>

          {/* COMMUNITY COUNTER */}
          <Card className="p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Globe2 className="h-4 w-4 text-aurora-300" />
                <h2 className="text-sm font-extrabold text-main">{tr('Community counter')}</h2>
              </div>
              <div className="flex items-center gap-2">
                <Link to="/stats">
                  <Button size="sm" variant="ghost">{tr('Open the numbers board')}</Button>
                </Link>
                <Button size="sm" variant="secondary" onClick={refreshCounters} loading={counting}>
                  {tr('Refresh')}
                </Button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-line bg-card-2 p-3">
                <p className="font-display text-xl font-extrabold text-main">
                  {counters?.browsers != null ? `≈ ${counters.browsers.toLocaleString()}` : '—'}
                </p>
                <p className="text-[9px] font-bold uppercase tracking-wider text-muted-2">{tr('Browser records')}</p>
              </div>
              <div className="rounded-xl border border-line bg-card-2 p-3">
                <p className="font-display text-xl font-extrabold text-main">
                  {counters?.installs != null ? `≈ ${counters.installs.toLocaleString()}` : '—'}
                </p>
                <p className="text-[9px] font-bold uppercase tracking-wider text-muted-2">{tr('Install browser records')}</p>
              </div>
            </div>
            <p className="mt-2 text-[10px] text-muted-2">
              {tr('Your device opened it {n} times.', { n: localOpens() })}
            </p>
            <div className="mt-3 border-t border-line pt-3">
              <Toggle
                checked={settings.shareCounts}
                onChange={(value) => {
                  updateSettings({ shareCounts: value })
                  syncAnalyticsConsent(value)
                }}
                label={tr('Contribute to usage counting and analytics')}
                description={tr('Session opens and new browser/install signals increment public totals without sending a device identifier. Local flags reduce repeats; these are estimates, not a user census. The same switch turns Google Analytics on or off.')}
              />
              <p className="mt-2 text-[10px] text-muted">{tr("The counter provider and Google Analytics receive normal connection metadata, including your IP address. Jessica does not store an IP address or send a device ID. Turn off this switch to stop both.")}</p>
              <p className="mt-2 text-[10px] text-muted-2">{tr('This version of Jessica does not send crash reports.')}</p>
            </div>
          </Card>

          {/* DATA */}
          <Card className="p-4 sm:p-5">
            <div className="mb-3 flex items-center gap-2">
              <Database className="h-4 w-4 text-violet-glow" />
              <h2 className="text-sm font-extrabold text-main">{tr("Your data")}</h2>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: tr("Vault notes"), value: vault.length },
                { label: tr("Planner tasks"), value: planner.length },
                { label: tr("Flashcards"), value: cardCount === null ? '—' : cardCount },
                { label: tr("Mock exams"), value: exams.length },
                { label: tr("Books started"), value: Object.keys(bookProgress).length },
                { label: tr("Chapters mastered"), value: completedTopics.length },
              ].map((s) => (
                <div key={s.label} className="rounded-xl border border-line bg-card-2 p-2.5">
                  <p className="font-display text-base font-extrabold text-main">{s.value}</p>
                  <p className="text-[9px] font-bold uppercase tracking-wider text-muted-2">{s.label}</p>
                </div>
              ))}
            </div>

            <Link to="/profiles" className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-aurora-400/30 bg-aurora-400/10 px-3 py-2.5 transition hover:border-aurora-400/50" data-testid="settings-profiles">
              <span className="min-w-0">
                <span className="block text-[11px] font-extrabold text-main">{tr('More than one child on the same device')}</span>
                <span className="block text-[9px] text-muted">{tr('Each child keeps their own progress, streak and papers. Books and settings stay shared on this device.')}</span>
              </span>
              <Users className="h-4 w-4 shrink-0 text-aurora-300" />
            </Link>

            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={exportData}>
                <Download className="h-3.5 w-3.5" /> {tr("Export backup")}
              </Button>
              <Button size="sm" variant="secondary" onClick={() => fileRef.current?.click()} loading={busy}>
                <Upload className="h-3.5 w-3.5" /> {tr("Import backup")}
              </Button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) importData(file)
                  e.target.value = ''
                }}
              />
              <Button
                size="sm"
                variant="secondary"
                loading={fullBusy}
                onClick={async () => {
                  setFullBusy(true)
                  try {
                    const { blob, name, size } = await exportFullBackup()
                    const url = URL.createObjectURL(blob)
                    const link = document.createElement('a')
                    link.href = url
                    link.download = name
                    link.click()
                    URL.revokeObjectURL(url)
                    pushToast({
                      title: tr('Full backup downloaded'),
                      description: `${(size / (1024 * 1024)).toFixed(1)} MB`,
                      type: 'success',
                    })
                  } catch (err) {
                    pushToast({
                      title: tr('Could not create the full backup'),
                      description: err instanceof Error ? err.message : tr('Try again.'),
                      type: 'error',
                    })
                  } finally {
                    setFullBusy(false)
                  }
                }}
              >
                <Download className="h-3.5 w-3.5" /> {tr('Full backup (with books)')}
              </Button>
              <Button size="sm" variant="secondary" onClick={() => zipRef.current?.click()} loading={fullBusy}>
                <Upload className="h-3.5 w-3.5" /> {tr('Restore full backup')}
              </Button>
              <input
                ref={zipRef}
                type="file"
                accept="application/zip,.zip"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  if (!file) return
                  if (!window.confirm(tr('Restore this full backup? It replaces your current data on this device.'))) return
                  setFullBusy(true)
                  try {
                    const result = await restoreFullBackup(file)
                    pushToast({
                      title: tr('Full backup restored'),
                      description: tr('{books} books and {cards} flashcards are back.', { books: result.books, cards: result.cards }),
                      type: 'success',
                    })
                    setTimeout(() => window.location.reload(), 900)
                  } catch (err) {
                    pushToast({
                      title: tr('Could not restore the full backup'),
                      description: err instanceof Error ? err.message : tr('Check the ZIP file and try again.'),
                      type: 'error',
                    })
                  } finally {
                    setFullBusy(false)
                  }
                }}
              />
            </div>
            <p className="mt-2 text-[9px] leading-relaxed text-muted-2">
              {tr('Backups include XP, streaks, notes, planner, exams and settings — never your API key. Flashcards and chat history live in IndexedDB and are not part of the JSON backup.')}
            </p>
          </Card>

          {/* ABOUT */}
          <Card className="p-4">
            <div className="flex items-center gap-2">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-aurora-400 to-violet-neon text-sm font-black text-ink-950">
                J
              </span>
              <div>
                <p className="text-sm font-extrabold text-main">{tr("Jessica")}</p>
                <p className="text-[10px] text-muted">{tr("Version 1.0 · fully client-side PWA")}</p>
              </div>
            </div>
            <div className="mt-2 space-y-1 text-[10px] leading-relaxed text-muted">
              <p className="flex items-center gap-1.5"><ShieldCheck className="h-3 w-3 text-aurora-300" /> {tr("BYOK — bring your own Gemini key.")}</p>
              <p className="flex items-center gap-1.5"><Lock className="h-3 w-3 text-aurora-300" /> {tr("No accounts, no server.")}</p>
              <p className="flex items-center gap-1.5"><GraduationCap className="h-3 w-3 text-aurora-300" /> {tr("Built for Egyptian First Preparatory students.")}</p>
              {!onboarded && <p className="text-sun">{tr("Onboarding is still available from the home page.")}</p>}
            </div>
          </Card>

          {/* DANGER */}
          <Card className="border-coral/20 p-4">
            <div className="mb-2 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-coral" />
              <h2 className="text-sm font-extrabold text-main">{tr("Danger zone")}</h2>
            </div>
            <p className="text-[10px] leading-relaxed text-muted">
              {tr('Resetting clears XP, streaks, notes, planner, exam history, flashcards and chat threads. Your API key is kept. Export a backup first if you want to return to this progress later.')}
            </p>
            {!confirmReset ? (
              <Button size="sm" variant="danger" className="mt-2" onClick={() => setConfirmReset(true)}>
                <Trash2 className="h-3.5 w-3.5" /> {tr("Reset all progress")}
              </Button>
            ) : (
              <div className="mt-2 rounded-xl border border-coral/25 bg-coral/5 p-2.5">
                <p className="text-[10px] font-bold text-coral">{tr("This cannot be undone. Are you sure?")}</p>
                <div className="mt-2 flex gap-2">
                  <Button size="sm" variant="danger" onClick={doReset} loading={busy}>
                    {tr("Yes, reset everything")}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setConfirmReset(false)}>
                    {tr("Cancel")}
                  </Button>
                </div>
              </div>
            )}
          </Card>
        </div>
      </div>

      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5">
          <Wand2 className="mt-0.5 h-4 w-4 shrink-0 text-aurora-300" />
          <div>
            <p className="text-[11px] font-bold text-main">{tr("Need a hand?")}</p>
            <p className="text-[10px] leading-relaxed text-muted">
              {tr("Open the Library to download and import official Ministry PDFs — everything is indexed on this device.")}
            </p>
          </div>
        </div>
        <a
          href="https://aistudio.google.com/app/apikey"
          target="_blank"
          rel="noopener noreferrer"
          className="flex shrink-0 items-center gap-1 text-[11px] font-bold text-aurora-300 hover:underline"
        >
          {tr("Get a Gemini key")} <ChevronRight className="h-3.5 w-3.5" />
        </a>
      </Card>
    </div>
  )
}
