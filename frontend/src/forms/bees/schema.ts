import { z } from 'zod'

const pos = z.string().regex(/^\d+([.,]\d+)?$/, 'Введіть число').refine((v) => parseFloat(v.replace(',', '.')) > 0, { message: 'Має бути > 0' })
const nn = z.string().regex(/^\d+([.,]\d+)?$/, 'Введіть число').refine((v) => parseFloat(v.replace(',', '.')) >= 0, { message: 'Має бути >= 0' })

export const beesSchema = z.object({
  colonies_count: pos,
  honey_yield_kg_colony: pos,
  honey_price_kg: pos,
  wax_yield_kg_colony: nn,
  wax_price_kg: nn,
  propolis_yield_g_colony: nn,
  propolis_price_kg: nn,
  swarms_sold: nn,
  swarm_price: nn,
  sugar_cost_colony: nn,
  vet_cost_colony: nn,
  packaging_cost_colony: nn,
  other_variable_cost_colony: nn,
  labor_cost_colony: nn,
  depreciation_colony: nn,
  land_cost_colony: nn,
  tax_colony: nn,
})

export type BeesFormValues = z.infer<typeof beesSchema>
