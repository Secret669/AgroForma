import { GenericModuleFormPage, type FieldDef } from '../components/GenericModuleFormPage'

const FIELDS: FieldDef[] = [
  { name: 'bulls_count', label: 'Кількість бичків (гол)', required: true, defaultValue: '50', type: 'integer' },
  { name: 'avg_weight_start_kg', label: 'Початкова вага (кг)', required: true, defaultValue: '200' },
  { name: 'avg_weight_end_kg', label: 'Кінцева вага (кг)', required: true, defaultValue: '500' },
  { name: 'days_on_feed', label: 'Днів на відгодівлі', defaultValue: '180', type: 'integer' },
  { name: 'beef_price_kg', label: 'Ціна яловичини (грн/кг)', required: true, defaultValue: '90' },
  { name: 'purchase_cost_head', label: 'Закупівля (грн/гол)', defaultValue: '0', group: 'Змінні витрати' },
  { name: 'feed_cost_head', label: 'Корми (грн/гол)', defaultValue: '0', group: 'Змінні витрати' },
  { name: 'vet_cost_head', label: 'Ветеринарія (грн/гол)', defaultValue: '0', group: 'Змінні витрати' },
  { name: 'other_variable_cost_head', label: 'Інші змінні витрати (грн/гол)', defaultValue: '0', group: 'Змінні витрати' },
  { name: 'labor_cost_head', label: 'Праця (грн/гол)', defaultValue: '0', group: 'Постійні витрати' },
  { name: 'depreciation_head', label: 'Амортизація (грн/гол)', defaultValue: '0', group: 'Постійні витрати' },
  { name: 'land_cost_head', label: 'Оренда землі (грн/гол)', defaultValue: '0', group: 'Постійні витрати' },
  { name: 'tax_head', label: 'Податки (грн/гол)', defaultValue: '0', group: 'Постійні витрати' },
]

const RESULT_KEYS = ['total_gain_kg', 'revenue', 'variable_costs', 'gm', 'gm1', 'gm2', 'gm3', 'profit']

export function BullsFormPage() {
  return <GenericModuleFormPage moduleName="Бички (відгодівля)" fields={FIELDS} resultKeys={RESULT_KEYS} />
}
