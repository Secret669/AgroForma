import { GenericModuleFormPage, type FieldDef } from '../components/GenericModuleFormPage'

const FIELDS: FieldDef[] = [
  { name: 'birds_count', label: 'Кількість птиці (гол)', required: true, defaultValue: '1000', type: 'integer' },
  { name: 'production_cycle_days', label: 'Тривалість циклу (днів)', defaultValue: '42', type: 'integer' },
  { name: 'avg_weight_end_kg', label: 'Кінцева вага (кг)', required: true, defaultValue: '2' },
  { name: 'meat_price_kg', label: 'Ціна м\'яса (грн/кг)', required: true, defaultValue: '80' },
  { name: 'eggs_per_hen', label: 'Яєць на несучку (шт)', defaultValue: '0', group: 'Яєчний напрямок' },
  { name: 'egg_price_unit', label: 'Ціна яйця (грн/шт)', defaultValue: '0', group: 'Яєчний напрямок' },
  { name: 'chick_cost_bird', label: 'Добовий курчати (грн/гол)', defaultValue: '0', group: 'Змінні витрати' },
  { name: 'feed_cost_bird', label: 'Корми (грн/гол)', defaultValue: '0', group: 'Змінні витрати' },
  { name: 'vet_cost_bird', label: 'Ветеринарія (грн/гол)', defaultValue: '0', group: 'Змінні витрати' },
  { name: 'other_variable_cost_bird', label: 'Інші змінні витрати (грн/гол)', defaultValue: '0', group: 'Змінні витрати' },
  { name: 'labor_cost_bird', label: 'Праця (грн/гол)', defaultValue: '0', group: 'Постійні витрати' },
  { name: 'depreciation_bird', label: 'Амортизація (грн/гол)', defaultValue: '0', group: 'Постійні витрати' },
  { name: 'land_cost_bird', label: 'Оренда землі (грн/гол)', defaultValue: '0', group: 'Постійні витрати' },
  { name: 'tax_bird', label: 'Податки (грн/гол)', defaultValue: '0', group: 'Постійні витрати' },
]

export function PoultryFormPage() {
  return <GenericModuleFormPage moduleName="Птахівництво" fields={FIELDS} />
}
