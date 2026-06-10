import { useState, useEffect } from 'react'

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

function isRunningStandalone() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Record<string, unknown>).standalone === true
  )
}

function detectPlatform(): 'ios' | 'prompt' | 'none' {
  if (isRunningStandalone()) return 'none'

  const ua = navigator.userAgent
  const isIOS = /iphone|ipad|ipod/i.test(ua) && !(window as Record<string, unknown>).MSStream
  // iOS Safari (not Chrome/Firefox on iOS)
  if (isIOS && /safari/i.test(ua) && !/crios|fxios/i.test(ua)) return 'ios'

  // Browsers that fire beforeinstallprompt (Chrome, Edge, Samsung, Android Firefox)
  return 'prompt'
}

// ── iOS instruction sheet ───────────────────────────────────────────────────

function IOSSheet({ onDismiss }: { onDismiss: () => void }) {
  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 9998,
        background: 'rgba(0,0,0,0.45)',
        display: 'flex', alignItems: 'flex-end',
        animation: 'fade-in 0.2s ease-out',
      }}
      onClick={onDismiss}
    >
      <div
        style={{
          width: '100%',
          background: '#fff',
          borderRadius: '20px 20px 0 0',
          padding: '20px 20px 36px',
          animation: 'slide-up 0.3s ease-out',
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* Handle */}
        <div style={{ width: 36, height: 4, borderRadius: 2, background: '#ddd', margin: '0 auto 20px' }} />

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
          <img src="/icons/icon-192.png" alt="АгроФорма" style={{ width: 52, height: 52, borderRadius: 12 }} />
          <div>
            <p style={{ fontWeight: 700, fontSize: 16, color: '#1a1a1a', margin: 0 }}>АгроФорма</p>
            <p style={{ fontSize: 13, color: '#888', margin: 0 }}>Встановити на iPhone / iPad</p>
          </div>
          <button
            onClick={onDismiss}
            style={{
              marginLeft: 'auto', width: 28, height: 28, borderRadius: '50%',
              background: '#f0f0f0', border: 0, fontSize: 16, cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#666',
            }}
          >×</button>
        </div>

        <ol style={{ margin: 0, paddingLeft: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Step n={1} text='Натисніть кнопку "Поділитися"' icon={<ShareIcon />} />
          <Step n={2} text='Прокрутіть вниз і оберіть "На екран «Домів»"' icon={<HomeIcon />} />
          <Step n={3} text='Натисніть "Додати" у верхньому правому куті' icon={<AddIcon />} />
        </ol>

        {/* Arrow hinting at bottom Share button */}
        <div style={{ textAlign: 'center', marginTop: 20 }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#aaa" strokeWidth="2" strokeLinecap="round">
            <path d="M12 5v14M5 12l7 7 7-7" />
          </svg>
          <p style={{ fontSize: 11, color: '#aaa', margin: '4px 0 0' }}>Кнопка внизу браузера</p>
        </div>
      </div>

      <style>{`
        @keyframes fade-in  { from { opacity: 0 } to { opacity: 1 } }
        @keyframes slide-up { from { transform: translateY(40px); opacity: 0 } to { transform: translateY(0); opacity: 1 } }
        @keyframes slide-down-banner { from { transform: translateY(-100%); opacity: 0 } to { transform: translateY(0); opacity: 1 } }
        @keyframes slide-up-card { from { transform: translateY(20px); opacity: 0 } to { transform: translateY(0); opacity: 1 } }
      `}</style>
    </div>
  )
}

function Step({ n, text, icon }: { n: number; text: string; icon: React.ReactNode }) {
  return (
    <li style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
      <span style={{
        width: 28, height: 28, borderRadius: '50%', flexShrink: 0,
        background: 'var(--color-primary-600, #1B5E37)', color: '#fff',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontWeight: 700, fontSize: 13,
      }}>{n}</span>
      <span style={{ flex: 1, fontSize: 14, color: '#333' }}>{text}</span>
      <span style={{ color: '#888', flexShrink: 0 }}>{icon}</span>
    </li>
  )
}

function ShareIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 12v8a2 2 0 002 2h12a2 2 0 002-2v-8M16 6l-4-4-4 4M12 2v13" />
    </svg>
  )
}

function HomeIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" /><polyline points="9 22 9 12 15 12 15 22" />
    </svg>
  )
}

function AddIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="16" /><line x1="8" y1="12" x2="16" y2="12" />
    </svg>
  )
}

// ── Prompt-based banner (Chrome / Edge / Android) ───────────────────────────

function PromptBanner({
  onInstall,
  onDismiss,
}: {
  onInstall: () => void
  onDismiss: () => void
}) {
  return (
    <>
      {/* Mobile: top banner */}
      <div
        className="sm:hidden"
        style={{
          position: 'fixed', top: 0, left: 0, right: 0, zIndex: 9998,
          background: '#fff', borderBottom: '1px solid var(--color-neutral-200)',
          display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px',
          boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
          animation: 'slide-down-banner 0.3s ease-out',
        }}
      >
        <img src="/icons/icon-192.png" alt="АгроФорма" style={{ width: 40, height: 40, borderRadius: 10, flexShrink: 0 }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ fontWeight: 600, fontSize: 14, margin: 0, color: 'var(--color-neutral-900)' }}>Встановити АгроФорму</p>
          <p style={{ fontSize: 12, margin: 0, color: 'var(--color-neutral-500)' }}>Додати на головний екран</p>
        </div>
        <button
          onClick={onInstall}
          style={{
            flexShrink: 0, padding: '6px 14px', borderRadius: 8,
            background: 'var(--color-primary-600)', color: '#fff',
            border: 0, fontWeight: 600, fontSize: 13, cursor: 'pointer',
          }}
        >Встановити</button>
        <button
          onClick={onDismiss}
          style={{
            flexShrink: 0, width: 28, height: 28, borderRadius: '50%',
            background: 'var(--color-neutral-100)', border: 0,
            fontSize: 16, cursor: 'pointer', color: 'var(--color-neutral-500)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}
          aria-label="Закрити"
        >×</button>
      </div>

      {/* Desktop: floating card */}
      <div
        className="hidden sm:flex"
        style={{
          position: 'fixed', bottom: 24, right: 24, zIndex: 9998,
          background: '#fff', border: '1px solid var(--color-neutral-200)',
          borderRadius: 14, padding: '14px 16px',
          boxShadow: 'var(--shadow-medium)',
          display: 'flex', gap: 12, maxWidth: 300,
          animation: 'slide-up-card 0.3s ease-out',
        }}
      >
        <img src="/icons/icon-192.png" alt="АгроФорма" style={{ width: 44, height: 44, borderRadius: 10, flexShrink: 0 }} />
        <div style={{ flex: 1 }}>
          <p style={{ fontWeight: 600, fontSize: 14, margin: '0 0 2px', color: 'var(--color-neutral-900)' }}>Встановити АгроФорму</p>
          <p style={{ fontSize: 12, margin: '0 0 10px', color: 'var(--color-neutral-500)' }}>Швидкий доступ з робочого столу</p>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              onClick={onInstall}
              style={{
                padding: '5px 14px', borderRadius: 7,
                background: 'var(--color-primary-600)', color: '#fff',
                border: 0, fontWeight: 600, fontSize: 12, cursor: 'pointer',
              }}
            >Встановити</button>
            <button
              onClick={onDismiss}
              style={{
                padding: '5px 12px', borderRadius: 7,
                background: 'var(--color-neutral-100)', color: 'var(--color-neutral-600)',
                border: 0, fontSize: 12, cursor: 'pointer',
              }}
            >Не зараз</button>
          </div>
        </div>
        <button
          onClick={onDismiss}
          style={{
            alignSelf: 'flex-start', width: 24, height: 24, borderRadius: '50%',
            background: 'var(--color-neutral-100)', border: 0,
            fontSize: 14, cursor: 'pointer', color: 'var(--color-neutral-400)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
          }}
          aria-label="Закрити"
        >×</button>
      </div>

      <style>{`
        @keyframes slide-down-banner { from { transform: translateY(-100%); opacity: 0 } to { transform: translateY(0); opacity: 1 } }
        @keyframes slide-up-card     { from { transform: translateY(20px);  opacity: 0 } to { transform: translateY(0); opacity: 1 } }
      `}</style>
    </>
  )
}

// ── Main component ──────────────────────────────────────────────────────────

export function InstallBanner() {
  const [platform] = useState(() => detectPlatform())
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [show, setShow] = useState(false)
  const [showIOSSheet, setShowIOSSheet] = useState(false)

  useEffect(() => {
    if (platform === 'none') return

    if (platform === 'ios') {
      // Show iOS hint after 4 seconds
      const t = setTimeout(() => setShow(true), 4000)
      return () => clearTimeout(t)
    }

    // prompt-based
    const handler = (e: Event) => {
      e.preventDefault()
      setDeferredPrompt(e as BeforeInstallPromptEvent)
      setTimeout(() => setShow(true), 3000)
    }
    window.addEventListener('beforeinstallprompt', handler)
    window.addEventListener('appinstalled', () => { setShow(false); setDeferredPrompt(null) })
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [platform])

  const dismiss = () => {
    setShow(false)
    setShowIOSSheet(false)
  }

  const handleInstall = async () => {
    if (!deferredPrompt) return
    await deferredPrompt.prompt()
    const { outcome } = await deferredPrompt.userChoice
    if (outcome === 'accepted') { setShow(false); setDeferredPrompt(null) }
  }

  if (!show) return null

  if (platform === 'ios') {
    // Mobile: tap on banner → open full instruction sheet
    return showIOSSheet
      ? <IOSSheet onDismiss={dismiss} />
      : (
        <div
          style={{
            position: 'fixed', bottom: 80, left: 12, right: 12, zIndex: 9997,
            background: '#fff', borderRadius: 14, padding: '12px 14px',
            border: '1px solid var(--color-neutral-200)',
            boxShadow: 'var(--shadow-medium)',
            display: 'flex', alignItems: 'center', gap: 12,
            animation: 'slide-up-ios 0.3s ease-out',
          }}
          onClick={() => setShowIOSSheet(true)}
        >
          <img src="/icons/icon-192.png" alt="" style={{ width: 40, height: 40, borderRadius: 10, flexShrink: 0 }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ fontWeight: 600, fontSize: 14, margin: 0, color: 'var(--color-neutral-900)' }}>Встановити АгроФорму</p>
            <p style={{ fontSize: 12, margin: 0, color: 'var(--color-neutral-500)' }}>Натисніть, щоб дізнатися як →</p>
          </div>
          <button
            onClick={e => { e.stopPropagation(); dismiss() }}
            style={{
              flexShrink: 0, width: 26, height: 26, borderRadius: '50%',
              background: 'var(--color-neutral-100)', border: 0,
              fontSize: 16, cursor: 'pointer', color: 'var(--color-neutral-400)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}
            aria-label="Закрити"
          >×</button>
          <style>{`@keyframes slide-up-ios { from { transform: translateY(20px); opacity: 0 } to { transform: translateY(0); opacity: 1 } }`}</style>
        </div>
      )
  }

  return (
    <PromptBanner
      onInstall={handleInstall}
      onDismiss={dismiss}
    />
  )
}
