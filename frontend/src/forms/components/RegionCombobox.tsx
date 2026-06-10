import { useState, useRef, useEffect } from 'react'

const STORAGE_KEY = 'agroforma_custom_regions'

function loadCustom(): string[] {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') } catch { return [] }
}
function saveCustom(list: string[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list))
}

const UKRAINE_REGIONS: string[] = [
  // ── Вінницька область ──
  'Вінницький р-н, Вінницька обл.',
  'Гайсинський р-н, Вінницька обл.',
  'Жмеринський р-н, Вінницька обл.',
  'Могилів-Подільський р-н, Вінницька обл.',
  'Тульчинський р-н, Вінницька обл.',
  'Хмільницький р-н, Вінницька обл.',
  // ── Волинська область ──
  'Волинський р-н, Волинська обл.',
  'Володимирський р-н, Волинська обл.',
  'Ковельський р-н, Волинська обл.',
  'Луцький р-н, Волинська обл.',
  // ── Дніпропетровська область ──
  'Дніпровський р-н, Дніпропетровська обл.',
  'Кам\'янський р-н, Дніпропетровська обл.',
  'Криворізький р-н, Дніпропетровська обл.',
  'Нікопольський р-н, Дніпропетровська обл.',
  'Новомосковський р-н, Дніпропетровська обл.',
  'Павлоградський р-н, Дніпропетровська обл.',
  'Синельниківський р-н, Дніпропетровська обл.',
  // ── Донецька область ──
  'Бахмутський р-н, Донецька обл.',
  'Волноваський р-н, Донецька обл.',
  'Горлівський р-н, Донецька обл.',
  'Донецький р-н, Донецька обл.',
  'Краматорський р-н, Донецька обл.',
  'Маріупольський р-н, Донецька обл.',
  'Покровський р-н, Донецька обл.',
  'Слов\'янський р-н, Донецька обл.',
  // ── Житомирська область ──
  'Бердичівський р-н, Житомирська обл.',
  'Житомирський р-н, Житомирська обл.',
  'Звягельський р-н, Житомирська обл.',
  'Коростенський р-н, Житомирська обл.',
  // ── Закарпатська область ──
  'Берегівський р-н, Закарпатська обл.',
  'Мукачівський р-н, Закарпатська обл.',
  'Рахівський р-н, Закарпатська обл.',
  'Тячівський р-н, Закарпатська обл.',
  'Ужгородський р-н, Закарпатська обл.',
  'Хустський р-н, Закарпатська обл.',
  // ── Запорізька область ──
  'Бердянський р-н, Запорізька обл.',
  'Василівський р-н, Запорізька обл.',
  'Запорізький р-н, Запорізька обл.',
  'Мелітопольський р-н, Запорізька обл.',
  'Пологівський р-н, Запорізька обл.',
  // ── Івано-Франківська область ──
  'Верховинський р-н, Івано-Франківська обл.',
  'Івано-Франківський р-н, Івано-Франківська обл.',
  'Калуський р-н, Івано-Франківська обл.',
  'Коломийський р-н, Івано-Франківська обл.',
  'Косівський р-н, Івано-Франківська обл.',
  'Надвірнянський р-н, Івано-Франківська обл.',
  // ── Київська область ──
  'Білоцерківський р-н, Київська обл.',
  'Бориспільський р-н, Київська обл.',
  'Броварський р-н, Київська обл.',
  'Бучанський р-н, Київська обл.',
  'Вишгородський р-н, Київська обл.',
  'Обухівський р-н, Київська обл.',
  'Фастівський р-н, Київська обл.',
  // ── Кіровоградська область ──
  'Голованівський р-н, Кіровоградська обл.',
  'Кропивницький р-н, Кіровоградська обл.',
  'Новоукраїнський р-н, Кіровоградська обл.',
  'Олександрійський р-н, Кіровоградська обл.',
  // ── Луганська область ──
  'Алчевський р-н, Луганська обл.',
  'Довжанський р-н, Луганська обл.',
  'Луганський р-н, Луганська обл.',
  'Ровеньківський р-н, Луганська обл.',
  'Сватівський р-н, Луганська обл.',
  'Сєвєродонецький р-н, Луганська обл.',
  'Старобільський р-н, Луганська обл.',
  'Щастинський р-н, Луганська обл.',
  // ── Львівська область ──
  'Дрогобицький р-н, Львівська обл.',
  'Золочівський р-н, Львівська обл.',
  'Львівський р-н, Львівська обл.',
  'Самбірський р-н, Львівська обл.',
  'Стрийський р-н, Львівська обл.',
  'Червоноградський р-н, Львівська обл.',
  'Яворівський р-н, Львівська обл.',
  // ── Миколаївська область ──
  'Баштанський р-н, Миколаївська обл.',
  'Вознесенський р-н, Миколаївська обл.',
  'Миколаївський р-н, Миколаївська обл.',
  'Первомайський р-н, Миколаївська обл.',
  // ── Одеська область ──
  'Белгород-Дністровський р-н, Одеська обл.',
  'Березівський р-н, Одеська обл.',
  'Болградський р-н, Одеська обл.',
  'Ізмаїльський р-н, Одеська обл.',
  'Одеський р-н, Одеська обл.',
  'Подільський р-н, Одеська обл.',
  'Роздільнянський р-н, Одеська обл.',
  'Ширяївський р-н, Одеська обл.',
  // ── Полтавська область ──
  'Кременчуцький р-н, Полтавська обл.',
  'Лубенський р-н, Полтавська обл.',
  'Миргородський р-н, Полтавська обл.',
  'Полтавський р-н, Полтавська обл.',
  // ── Рівненська область ──
  'Дубенський р-н, Рівненська обл.',
  'Здолбунівський р-н, Рівненська обл.',
  'Рівненський р-н, Рівненська обл.',
  'Сарненський р-н, Рівненська обл.',
  // ── Сумська область ──
  'Глухівський р-н, Сумська обл.',
  'Конотопський р-н, Сумська обл.',
  'Охтирський р-н, Сумська обл.',
  'Роменський р-н, Сумська обл.',
  'Середина-Будський р-н, Сумська обл.',
  'Сумський р-н, Сумська обл.',
  'Шосткинський р-н, Сумська обл.',
  // ── Тернопільська область ──
  'Кременецький р-н, Тернопільська обл.',
  'Тернопільський р-н, Тернопільська обл.',
  'Чортківський р-н, Тернопільська обл.',
  // ── Харківська область ──
  'Богодухівський р-н, Харківська обл.',
  'Ізюмський р-н, Харківська обл.',
  'Красноградський р-н, Харківська обл.',
  'Куп\'янський р-н, Харківська обл.',
  'Лозівський р-н, Харківська обл.',
  'Харківський р-н, Харківська обл.',
  'Чугуївський р-н, Харківська обл.',
  // ── Херсонська область ──
  'Бериславський р-н, Херсонська обл.',
  'Генічеський р-н, Херсонська обл.',
  'Каховський р-н, Херсонська обл.',
  'Скадовський р-н, Херсонська обл.',
  'Херсонський р-н, Херсонська обл.',
  // ── Хмельницька область ──
  'Кам\'янець-Подільський р-н, Хмельницька обл.',
  'Хмельницький р-н, Хмельницька обл.',
  'Шепетівський р-н, Хмельницька обл.',
  // ── Черкаська область ──
  'Звенигородський р-н, Черкаська обл.',
  'Золотоніський р-н, Черкаська обл.',
  'Уманський р-н, Черкаська обл.',
  'Черкаський р-н, Черкаська обл.',
  // ── Чернівецька область ──
  'Вижницький р-н, Чернівецька обл.',
  'Дністровський р-н, Чернівецька обл.',
  'Чернівецький р-н, Чернівецька обл.',
  // ── Чернігівська область ──
  'Корюківський р-н, Чернігівська обл.',
  'Ніжинський р-н, Чернігівська обл.',
  'Новгород-Сіверський р-н, Чернігівська обл.',
  'Прилуцький р-н, Чернігівська обл.',
  'Чернігівський р-н, Чернігівська обл.',
  // ── Міста з особливим статусом ──
  'м. Київ',
  'м. Харків',
  'м. Дніпро',
  'м. Одеса',
  'м. Запоріжжя',
  'м. Львів',
  'м. Кривий Ріг',
  'м. Миколаїв',
]

interface Props {
  value: string
  onChange: (v: string) => void
  disabled?: boolean
  className?: string
}

export function RegionCombobox({ value, onChange, disabled, className }: Props) {
  const [query, setQuery]   = useState(value)
  const [open, setOpen]     = useState(false)
  const [custom, setCustom] = useState<string[]>(loadCustom)
  const [focused, setFocused] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => { setQuery(value) }, [value])

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const allOptions  = [...UKRAINE_REGIONS, ...custom]
  const q = query.trim().toLowerCase()
  const filtered    = q
    ? allOptions.filter(o => o.toLowerCase().includes(q))
    : allOptions
  const isNew = query.trim().length > 0 &&
    !allOptions.some(o => o.toLowerCase() === query.trim().toLowerCase())

  const select = (v: string) => {
    setQuery(v)
    onChange(v)
    setOpen(false)
  }

  const addNew = () => {
    const v = query.trim()
    if (!v) return
    const updated = [...custom, v]
    setCustom(updated)
    saveCustom(updated)
    select(v)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      if (filtered.length === 1) { select(filtered[0]); return }
      if (isNew) addNew()
    }
    if (e.key === 'Escape') setOpen(false)
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') setOpen(true)
  }

  const showDropdown = open && !disabled && (filtered.length > 0 || isNew)

  return (
    <div ref={ref} className="relative">
      <div className="relative">
        <input
          type="text"
          value={query}
          onChange={e => { setQuery(e.target.value); onChange(e.target.value); setOpen(true) }}
          onFocus={() => { setFocused(true); setOpen(true) }}
          onBlur={() => setFocused(false)}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          placeholder="Полтавський р-н, Полтавська обл."
          className={`${className ?? ''} pr-8`}
        />
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          onMouseDown={e => { e.preventDefault(); setOpen(v => !v) }}
          className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 disabled:hidden"
        >
          <svg className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
          </svg>
        </button>
      </div>

      {showDropdown && (
        <div className="absolute z-50 mt-1 w-full bg-white border border-neutral-200 rounded-lg shadow-lg overflow-hidden">
          <div className="max-h-60 overflow-y-auto">
            {filtered.slice(0, 80).map(o => (
              <button
                key={o}
                type="button"
                onMouseDown={() => select(o)}
                className={`w-full text-left px-3 py-1.5 text-sm hover:bg-agro-primary/10 hover:text-agro-primary transition-colors ${
                  o === value ? 'bg-agro-primary/5 text-agro-primary font-medium' : 'text-neutral-700'
                } ${custom.includes(o) ? 'italic' : ''}`}
              >
                {o}
                {custom.includes(o) && (
                  <span className="ml-1 text-xs text-neutral-400">(власний)</span>
                )}
              </button>
            ))}
            {filtered.length > 80 && (
              <div className="px-3 py-1 text-xs text-neutral-400 border-t border-neutral-100">
                Ще {filtered.length - 80}… введіть точніше
              </div>
            )}
            {filtered.length === 0 && !isNew && (
              <div className="px-3 py-2 text-xs text-neutral-400">Нічого не знайдено</div>
            )}
          </div>
          {isNew && (
            <div className="border-t border-neutral-100">
              <button
                type="button"
                onMouseDown={addNew}
                className="w-full text-left px-3 py-2 text-sm text-blue-600 hover:bg-blue-50 font-medium flex items-center gap-1.5"
              >
                <span className="text-base leading-none">+</span>
                Додати «{query.trim()}» до списку
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
