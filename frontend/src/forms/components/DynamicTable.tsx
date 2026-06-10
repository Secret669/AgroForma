import { SuggestInput } from './SuggestInput'

export interface ColDef {
  key: string
  label: string
  type: 'text' | 'number' | 'select'
  width?: string
  options?: string[]
  suggestions?: string[]
  placeholder?: string
  readOnly?: boolean
  compute?: (row: Record<string, string>) => string
}

interface DynamicTableProps {
  columns: ColDef[]
  rows: Record<string, string>[]
  onChange: (rows: Record<string, string>[]) => void
  addLabel?: string
  defaultRow?: Record<string, string>
  readOnly?: boolean
}

function stripComputed(columns: ColDef[], row: Record<string, string>): Record<string, string> {
  const result = { ...row }
  for (const col of columns) {
    if (col.compute) delete result[col.key]
  }
  return result
}

export function DynamicTable({
  columns,
  rows,
  onChange,
  addLabel = '+ Додати рядок',
  defaultRow,
  readOnly,
}: DynamicTableProps) {
  const def = defaultRow ?? Object.fromEntries(
    columns.filter(c => !c.compute).map(c => [c.key, ''])
  )

  function updateCell(rowIdx: number, key: string, value: string) {
    const next = rows.map((r, i) =>
      i === rowIdx ? stripComputed(columns, { ...r, [key]: value }) : stripComputed(columns, r)
    )
    onChange(next)
  }

  function addRow() {
    onChange([...rows.map(r => stripComputed(columns, r)), { ...def }])
  }

  function removeRow(idx: number) {
    onChange(rows.filter((_, i) => i !== idx).map(r => stripComputed(columns, r)))
  }

  return (
    <div className="space-y-2">
      <div className="overflow-x-auto">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="bg-neutral-50">
              {columns.map(c => (
                <th
                  key={c.key}
                  className="px-2 py-1.5 text-left font-medium text-neutral-500 border border-neutral-200"
                  style={c.width ? { width: c.width } : undefined}
                >
                  {c.label}
                </th>
              ))}
              {!readOnly && <th className="w-7 border border-neutral-200" />}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td
                  colSpan={columns.length + (readOnly ? 0 : 1)}
                  className="px-2 py-3 text-center text-neutral-400 border border-neutral-200"
                >
                  Немає рядків
                </td>
              </tr>
            )}
            {rows.map((row, ri) => (
              <tr key={ri} className="hover:bg-neutral-50">
                {columns.map(c => {
                  const isComputed = !!c.compute
                  const value = isComputed ? c.compute!(row) : (row[c.key] ?? '')
                  return (
                    <td key={c.key} className="border border-neutral-200 p-0">
                      {c.type === 'select' ? (
                        <select
                          value={row[c.key] ?? ''}
                          onChange={e => updateCell(ri, c.key, e.target.value)}
                          disabled={readOnly}
                          className="w-full px-2 py-1 text-xs border-none bg-transparent focus:outline-none focus:ring-1 focus:ring-blue-400 disabled:text-neutral-400"
                        >
                          {c.options?.map(o => (
                            <option key={o} value={o}>{o}</option>
                          ))}
                        </select>
                      ) : c.suggestions && !isComputed && !c.readOnly ? (
                        <SuggestInput
                          value={value}
                          suggestions={c.suggestions}
                          placeholder={c.placeholder}
                          disabled={readOnly}
                          onChange={v => updateCell(ri, c.key, v)}
                          className={`w-full px-2 py-1 text-xs border-none focus:outline-none focus:ring-1 focus:ring-blue-400 disabled:text-neutral-400 bg-transparent`}
                        />
                      ) : (
                        <input
                          type="text"
                          value={value}
                          placeholder={c.placeholder}
                          onKeyDown={(!isComputed && !c.readOnly && !readOnly && c.type === 'number')
                            ? (e) => { if (e.key === '-') e.preventDefault() }
                            : undefined}
                          onChange={e => {
                            if (isComputed || c.readOnly) return
                            let v = e.target.value
                            if (c.type === 'number') {
                              if (v.startsWith('-')) v = v.slice(1)
                              v = v.replace(',', '.')
                            }
                            updateCell(ri, c.key, v)
                          }}
                          disabled={readOnly || isComputed || c.readOnly}
                          className={`w-full px-2 py-1 text-xs border-none focus:outline-none focus:ring-1 focus:ring-blue-400 disabled:text-neutral-400 ${
                            (isComputed || c.readOnly) ? 'bg-neutral-50 text-neutral-600 italic' : 'bg-transparent'
                          }`}
                        />
                      )}
                    </td>
                  )
                })}
                {!readOnly && (
                  <td className="border border-neutral-200 text-center">
                    <button
                      type="button"
                      onClick={() => removeRow(ri)}
                      className="text-red-400 hover:text-red-600 px-1"
                      title="Видалити рядок"
                    >
                      ✕
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!readOnly && (
        <button
          type="button"
          onClick={addRow}
          className="text-xs border border-dashed border-neutral-300 rounded px-3 py-1 text-neutral-500 hover:border-blue-400 hover:text-blue-600 transition-colors"
        >
          {addLabel}
        </button>
      )}
    </div>
  )
}
