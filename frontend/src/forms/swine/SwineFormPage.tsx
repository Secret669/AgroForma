import { GenericModuleFormPage, type FieldDef } from '../components/GenericModuleFormPage'

const FIELDS: FieldDef[] = [
  { name: 'sows_count', label: 'Кількість свиноматок (гол)', required: true, defaultValue: '20', type: 'integer' },
  { name: 'piglets_per_sow', label: 'Поросят на свиноматку (гол)', required: true, defaultValue: '20' },
  { name: 'avg_weight_end_kg', label: 'Кінцева жива маса (кг)', required: true, defaultValue: '110' },
  { name: 'pork_price_kg', label: 'Ціна свинини (грн/кг)', required: true, defaultValue: '70' },
  { name: 'feed_cost_sow', label: 'Корми (грн/свиноматка)', defaultValue: '0', group: 'Змінні витрати' },
  { name: 'vet_cost_sow', label: 'Ветеринарія (грн/свиноматка)', defaultValue: '0', group: 'Змінні витрати' },
  { name: 'piglet_purchase_cost_sow', label: 'Закупівля поросят (грн/свиноматка)', defaultValue: '0', group: 'Змінні витрати' },
  { name: 'other_variable_cost_sow', label: 'Інші змінні витрати (грн/свиноматка)', defaultValue: '0', group: 'Змінні витрати' },
  { name: 'labor_cost_sow', label: 'Праця (грн/свиноматка)', defaultValue: '0', group: 'Постійні витрати' },
  { name: 'depreciation_sow', label: 'Амортизація (грн/свиноматка)', defaultValue: '0', group: 'Постійні витрати' },
  { name: 'land_cost_sow', label: 'Оренда землі (грн/свиноматка)', defaultValue: '0', group: 'Постійні витрати' },
  { name: 'tax_sow', label: 'Податки (грн/свиноматка)', defaultValue: '0', group: 'Постійні витрати' },
]

const RESULT_KEYS = ['total_pigs', 'revenue', 'variable_costs', 'gm', 'gm1', 'gm2', 'gm3', 'profit']

export function SwineFormPage() {
  return <GenericModuleFormPage moduleName="Свинарство" fields={FIELDS} resultKeys={RESULT_KEYS} />
}
