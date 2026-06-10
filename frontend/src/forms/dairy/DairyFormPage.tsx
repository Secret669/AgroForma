import { GenericModuleFormPage, type FieldDef } from '../components/GenericModuleFormPage'

const FIELDS: FieldDef[] = [
  { name: 'cows_count', label: 'Кількість корів (гол)', required: true, defaultValue: '100' },
  { name: 'milk_yield_kg', label: 'Удій на корову (кг/рік)', required: true, defaultValue: '6000' },
  { name: 'milk_fat_pct', label: 'Жирність молока (%)', defaultValue: '3.6' },
  { name: 'milk_price_kg', label: 'Ціна молока (грн/кг)', required: true, defaultValue: '12' },
  { name: 'cull_cows_head', label: 'Вибракування корів (гол)', defaultValue: '0', group: 'Додаткова виручка' },
  { name: 'cull_price_head', label: 'Ціна вибракуваної корови (грн)', defaultValue: '0', group: 'Додаткова виручка' },
  { name: 'calves_head', label: 'Телята (гол)', defaultValue: '0', group: 'Додаткова виручка' },
  { name: 'calves_price_head', label: 'Ціна теляти (грн)', defaultValue: '0', group: 'Додаткова виручка' },
  { name: 'feed_cost_cow', label: 'Корми (грн/корова)', defaultValue: '0', group: 'Змінні витрати' },
  { name: 'vet_cost_cow', label: 'Ветеринарія (грн/корова)', defaultValue: '0', group: 'Змінні витрати' },
  { name: 'insemination_cost_cow', label: 'Осіменіння (грн/корова)', defaultValue: '0', group: 'Змінні витрати' },
  { name: 'milk_processing_cost_cow', label: 'Переробка молока (грн/корова)', defaultValue: '0', group: 'Змінні витрати' },
  { name: 'other_variable_cost_cow', label: 'Інші змінні витрати (грн/корова)', defaultValue: '0', group: 'Змінні витрати' },
  { name: 'labor_cost_cow', label: 'Праця (грн/корова)', defaultValue: '0', group: 'Постійні витрати' },
  { name: 'depreciation_cow', label: 'Амортизація (грн/корова)', defaultValue: '0', group: 'Постійні витрати' },
  { name: 'land_cost_cow', label: 'Оренда землі (грн/корова)', defaultValue: '0', group: 'Постійні витрати' },
  { name: 'tax_cow', label: 'Податки (грн/корова)', defaultValue: '0', group: 'Постійні витрати' },
]

export function DairyFormPage() {
  return <GenericModuleFormPage moduleName="Молочна ВРХ" fields={FIELDS} />
}
