import { GenericModuleFormPage, type FieldDef } from '../components/GenericModuleFormPage'

const FIELDS: FieldDef[] = [
  { name: 'colonies_count', label: 'Кількість сімей (вуликів)', required: true, defaultValue: '30', type: 'integer' },
  { name: 'honey_yield_kg_colony', label: 'Мед з вулика (кг)', required: true, defaultValue: '30' },
  { name: 'honey_price_kg', label: 'Ціна меду (грн/кг)', required: true, defaultValue: '150' },
  { name: 'wax_yield_kg_colony', label: 'Віск з вулика (кг)', defaultValue: '0', group: 'Продукти бджільництва' },
  { name: 'wax_price_kg', label: 'Ціна воску (грн/кг)', defaultValue: '0', group: 'Продукти бджільництва' },
  { name: 'propolis_yield_g_colony', label: 'Прополіс з вулика (г)', defaultValue: '0', group: 'Продукти бджільництва' },
  { name: 'propolis_price_kg', label: 'Ціна прополісу (грн/кг)', defaultValue: '0', group: 'Продукти бджільництва' },
  { name: 'swarms_sold', label: 'Продано роїв (шт)', defaultValue: '0', group: 'Продукти бджільництва' },
  { name: 'swarm_price', label: 'Ціна рою (грн/шт)', defaultValue: '0', group: 'Продукти бджільництва' },
  { name: 'sugar_cost_colony', label: 'Цукор (грн/вулик)', defaultValue: '0', group: 'Змінні витрати' },
  { name: 'vet_cost_colony', label: 'Ветеринарія (грн/вулик)', defaultValue: '0', group: 'Змінні витрати' },
  { name: 'packaging_cost_colony', label: 'Пакування (грн/вулик)', defaultValue: '0', group: 'Змінні витрати' },
  { name: 'other_variable_cost_colony', label: 'Інші змінні витрати (грн/вулик)', defaultValue: '0', group: 'Змінні витрати' },
  { name: 'labor_cost_colony', label: 'Праця (грн/вулик)', defaultValue: '0', group: 'Постійні витрати' },
  { name: 'depreciation_colony', label: 'Амортизація (грн/вулик)', defaultValue: '0', group: 'Постійні витрати' },
  { name: 'land_cost_colony', label: 'Оренда землі (грн/вулик)', defaultValue: '0', group: 'Постійні витрати' },
  { name: 'tax_colony', label: 'Податки (грн/вулик)', defaultValue: '0', group: 'Постійні витрати' },
]

const RESULT_KEYS = ['honey_revenue', 'wax_revenue', 'propolis_revenue', 'swarm_revenue', 'revenue', 'variable_costs', 'gm', 'gm1', 'gm2', 'gm3', 'profit']

export function BeesFormPage() {
  return <GenericModuleFormPage moduleName="Бджільництво" fields={FIELDS} resultKeys={RESULT_KEYS} />
}
