import { useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '@/auth/useAuth'

const MODULES = [
  { icon: '🌾', title: 'Рослинництво',  desc: 'Зернові, олійні, технічні культури' },
  { icon: '🐄', title: 'Молочна ВРХ',   desc: 'Дійне стадо, надої, корми' },
  { icon: '🐂', title: 'Бички',          desc: "М'ясне скотарство, відгодівля" },
  { icon: '🐷', title: 'Свинарство',     desc: "Маточне поголів'я, опорос, відгодівля" },
  { icon: '🐔', title: 'Птахівництво',   desc: 'Яйце, бройлер, обладнання' },
  { icon: '🐝', title: 'Бджільництво',   desc: 'Пасіки, мед, віск, прополіс' },
]

const STEPS = [
  { n: 1, title: 'Створіть господарство', desc: 'Заведіть організацію, додайте господарство і відкрийте звітний рік за пару хвилин.' },
  { n: 2, title: 'Заповніть дані по галузях', desc: 'Форми за методологією UFMD/DAAD 2024. Автоматичне успадкування загальних параметрів.' },
  { n: 3, title: 'Отримайте аналіз', desc: 'Маржинальний дохід по культурах, голові, гектарі — порівняйте роки і галузі.' },
]

const FEATURES = [
  { icon: '💾', title: 'Автозбереження',       desc: 'Кожне поле — миттєво в хмарі. Не втрачайте дані навіть у полі.' },
  { icon: '💱', title: 'Мультивалютність',      desc: 'грн, USD, EUR, PLN. Власний курс або НБУ — на вибір.' },
  { icon: '🔌', title: 'API для інтеграцій',    desc: 'REST API з Bearer-токеном. Тягніть дані у Telegram-бота або власні системи.' },
  { icon: '👥', title: 'Команда та ролі',       desc: 'Кілька користувачів, ролі доступу, аудит дій.' },
  { icon: '☁️', title: 'Хмарне зберігання',     desc: 'Дані у захищеному ЦОД. Доступ з будь-якого пристрою.' },
  { icon: '📊', title: 'Глибока аналітика',     desc: 'МД на га / гол., порівняння років, експорт у PDF та Excel.' },
]

export function HomePage() {
  const { user, isLoading } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (!isLoading && user) {
      navigate('/dashboard', { replace: true })
    }
  }, [user, isLoading, navigate])

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-agro-neutral-25">
        <div className="text-agro-primary-600 animate-pulse text-sm font-medium">АгроФорма</div>
      </div>
    )
  }

  if (user) return null

  return (
    <div className="min-h-screen" style={{ background: 'var(--color-neutral-25)', fontFamily: 'var(--font-sans)' }}>

      {/* ── Nav ── */}
      <nav style={{
        display: 'flex', alignItems: 'center', gap: 24,
        padding: '18px 5vw',
        background: 'rgba(250,250,248,0.9)',
        backdropFilter: 'blur(8px)',
        borderBottom: '1px solid var(--color-neutral-200)',
        position: 'sticky', top: 0, zIndex: 100,
      }}>
        <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 18, color: 'var(--color-primary-700)', letterSpacing: '-0.02em' }}>
          АгроФорма
        </span>
        <span style={{ flex: 1 }} />
        <div style={{ display: 'flex', gap: 8 }}>
          <Link to="/login" style={{
            fontSize: 14, color: 'var(--color-neutral-700)', fontWeight: 500,
            padding: '8px 14px', borderRadius: 6, textDecoration: 'none',
          }}>Увійти</Link>
          <Link to="/register" style={{
            fontSize: 14, background: 'var(--color-primary-600)', color: '#fff',
            fontWeight: 600, padding: '8px 16px', borderRadius: 6, textDecoration: 'none',
          }}>Зареєструватися</Link>
        </div>
      </nav>

      {/* ── Hero ── */}
      <section style={{
        padding: 'clamp(48px, 8vw, 96px) 5vw clamp(56px, 10vw, 112px)',
        background: 'radial-gradient(1200px 600px at 10% -10%, rgba(212,162,63,0.07), transparent 60%), radial-gradient(1200px 600px at 110% 10%, rgba(27,94,55,0.06), transparent 60%), #FAFAF8',
        position: 'relative', overflow: 'hidden',
      }}>
        <div style={{
          position: 'absolute', inset: 0,
          backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(27,94,55,0.05) 1px, transparent 0)',
          backgroundSize: '24px 24px', pointerEvents: 'none',
        }} />

        <div style={{ maxWidth: 780, margin: '0 auto', position: 'relative', textAlign: 'center' }}>
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            padding: '5px 12px', borderRadius: 999,
            background: 'rgba(27,94,55,0.08)', border: '1px solid rgba(27,94,55,0.15)',
            fontSize: 12, fontWeight: 500, color: 'var(--color-primary-700)',
            marginBottom: 28,
          }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--color-primary-600)' }} />
            UFMD / DAAD 2024 · 
          </div>

          <h1 style={{
            fontFamily: 'var(--font-display)',
            fontSize: 'clamp(36px, 6vw, 64px)',
            lineHeight: 1.04, fontWeight: 800, letterSpacing: '-0.025em',
            color: 'var(--color-neutral-900)', marginBottom: 22,
          }}>
            Розраховуйте{' '}
            <span style={{ color: 'var(--color-primary-700)' }}>маржинальний дохід</span>{' '}
            точно і швидко.
          </h1>

          <p style={{
            fontSize: 'clamp(15px, 2vw, 18px)', lineHeight: 1.6,
            color: 'var(--color-neutral-600)', maxWidth: 580, margin: '0 auto 36px',
          }}>
            Платформа для розрахунку маржинального доходу за методологією{' '}
            <strong style={{ color: 'var(--color-neutral-800)' }}>UFMD/DAAD 2024</strong>.
            Шість галузей, автозбереження, мультивалютність — без таблиць Excel.
          </p>

          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap', marginBottom: 40 }}>
            <Link to="/register" style={{
              display: 'inline-flex', alignItems: 'center', gap: 8,
              height: 48, padding: '0 24px', borderRadius: 6,
              background: 'var(--color-primary-600)', color: '#fff',
              fontSize: 15, fontWeight: 600, textDecoration: 'none',
              boxShadow: '0 4px 12px rgba(27,94,55,0.25)',
            }}>
              Зареєструватися →
            </Link>
            <Link to="/login" style={{
              display: 'inline-flex', alignItems: 'center',
              height: 48, padding: '0 24px', borderRadius: 6,
              border: '1px solid var(--color-neutral-300)', color: 'var(--color-neutral-700)',
              fontSize: 15, fontWeight: 500, textDecoration: 'none',
              background: '#fff',
            }}>
              Увійти в акаунт
            </Link>
          </div>

          <div style={{ display: 'flex', gap: 24, justifyContent: 'center', flexWrap: 'wrap', fontSize: 13, color: 'var(--color-neutral-500)' }}>
            {['Безкоштовно для 1 господарства', 'Без банківської картки', 'Доступ з телефону'].map(t => (
              <span key={t} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span style={{ color: 'var(--color-primary-600)', fontWeight: 700 }}>✓</span> {t}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ── Modules ── */}
      <section style={{ padding: 'clamp(56px, 8vw, 100px) 5vw', background: '#fff' }}>
        <div style={{ maxWidth: 1200, margin: '0 auto' }}>
          <div style={{ marginBottom: 48 }}>
            <span style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--color-primary-600)' }}>
              Шість галузей
            </span>
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(28px, 4vw, 44px)', fontWeight: 700, letterSpacing: '-0.02em', marginTop: 10 }}>
              Усі галузі — під одним дахом
            </h2>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
            {MODULES.map((m, i) => (
              <div key={i} style={{
                padding: '24px 24px 22px',
                background: '#fff', border: '1px solid var(--color-neutral-200)',
                borderRadius: 12, boxShadow: 'var(--shadow-card)',
                position: 'relative',
              }}>
                <span style={{ fontSize: 28, marginBottom: 14, display: 'block' }}>{m.icon}</span>
                <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 17, fontWeight: 700, marginBottom: 6 }}>{m.title}</h3>
                <p style={{ fontSize: 14, lineHeight: 1.55, color: 'var(--color-neutral-500)' }}>{m.desc}</p>
                <span style={{
                  position: 'absolute', top: 16, right: 16,
                  fontSize: 11, fontWeight: 700, color: 'var(--color-neutral-300)',
                  fontFamily: 'var(--font-mono)',
                }}>0{i + 1}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── How it works ── */}
      <section style={{ padding: 'clamp(56px, 8vw, 100px) 5vw', background: 'var(--color-neutral-25)' }}>
        <div style={{ maxWidth: 1200, margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: 56 }}>
            <span style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--color-primary-600)' }}>
              Як це працює
            </span>
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(28px, 4vw, 44px)', fontWeight: 700, letterSpacing: '-0.02em', marginTop: 10 }}>
              Три кроки до маржинальності
            </h2>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 20 }}>
            {STEPS.map(s => (
              <div key={s.n} style={{
                background: '#fff', padding: '28px 28px 24px',
                border: '1px solid var(--color-neutral-200)', borderRadius: 14,
              }}>
                <div style={{
                  width: 48, height: 48, borderRadius: '50%',
                  background: 'var(--color-primary-600)', color: '#fff',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontFamily: 'var(--font-display)', fontSize: 20, fontWeight: 800,
                  marginBottom: 20,
                  boxShadow: '0 0 0 5px var(--color-primary-50)',
                }}>{s.n}</div>
                <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 19, fontWeight: 700, marginBottom: 8 }}>{s.title}</h3>
                <p style={{ fontSize: 14, lineHeight: 1.6, color: 'var(--color-neutral-500)' }}>{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Features ── */}
      <section style={{ padding: 'clamp(56px, 8vw, 100px) 5vw', background: '#fff' }}>
        <div style={{ maxWidth: 1200, margin: '0 auto' }}>
          <div style={{ marginBottom: 48 }}>
            <span style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--color-primary-600)' }}>
              Можливості
            </span>
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(28px, 4vw, 44px)', fontWeight: 700, letterSpacing: '-0.02em', marginTop: 10, maxWidth: 600 }}>
              Усе що потрібно агрономії-фінансисту
            </h2>
          </div>
          <div style={{
            display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
            gap: 1, background: 'var(--color-neutral-200)',
            border: '1px solid var(--color-neutral-200)', borderRadius: 14, overflow: 'hidden',
          }}>
            {FEATURES.map((f, i) => (
              <div key={i} style={{ padding: '28px 28px 24px', background: '#fff' }}>
                <span style={{ fontSize: 24, marginBottom: 14, display: 'block' }}>{f.icon}</span>
                <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 16, fontWeight: 700, marginBottom: 6 }}>{f.title}</h3>
                <p style={{ fontSize: 14, lineHeight: 1.55, color: 'var(--color-neutral-500)' }}>{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section style={{
        padding: 'clamp(56px, 8vw, 88px) 5vw',
        background: 'var(--color-primary-700)',
        position: 'relative', overflow: 'hidden',
      }}>
        <div style={{
          position: 'absolute', inset: 0, opacity: 0.12,
          backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.4) 1px, transparent 0)',
          backgroundSize: '20px 20px', pointerEvents: 'none',
        }} />
        <div style={{ maxWidth: 860, margin: '0 auto', position: 'relative', textAlign: 'center' }}>
          <h2 style={{
            fontFamily: 'var(--font-display)',
            fontSize: 'clamp(28px, 4vw, 44px)', fontWeight: 700, letterSpacing: '-0.02em',
            color: '#fff', marginBottom: 14,
          }}>
            Готові порахувати свій маржинальний дохід?
          </h2>
          <p style={{ fontSize: 16, color: 'rgba(255,255,255,0.75)', marginBottom: 32 }}>
            Безкоштовно для одного господарства. Без банківської картки.
          </p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to="/register" style={{
              display: 'inline-flex', alignItems: 'center', gap: 8,
              height: 48, padding: '0 24px', borderRadius: 6,
              background: 'var(--color-accent-400)', color: 'var(--color-neutral-900)',
              fontSize: 15, fontWeight: 700, textDecoration: 'none',
            }}>
              Створити акаунт →
            </Link>
            <Link to="/login" style={{
              display: 'inline-flex', alignItems: 'center',
              height: 48, padding: '0 24px', borderRadius: 6,
              border: '1px solid rgba(255,255,255,0.3)', color: '#fff',
              fontSize: 15, fontWeight: 600, textDecoration: 'none',
            }}>
              Увійти
            </Link>
          </div>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer style={{ padding: '32px 5vw 24px', background: '#fff', borderTop: '1px solid var(--color-neutral-200)' }}>
        <div style={{ maxWidth: 1200, margin: '0 auto', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
          <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 16, color: 'var(--color-primary-700)' }}>АгроФорма</span>
          <span style={{ flex: 1 }} />
          <div style={{ display: 'flex', gap: 20, fontSize: 13, color: 'var(--color-neutral-500)', flexWrap: 'wrap' }}>
            <Link to="/legal/privacy" style={{ color: 'inherit', textDecoration: 'none' }}>Конфіденційність</Link>
            <Link to="/legal/terms" style={{ color: 'inherit', textDecoration: 'none' }}>Умови використання</Link>
            <a href="/api/docs" style={{ color: 'inherit', textDecoration: 'none' }}>API документація</a>
          </div>
          <span style={{ fontSize: 12, color: 'var(--color-neutral-400)' }}>© 2026 АгроФорма · </span>
        </div>
      </footer>
    </div>
  )
}
