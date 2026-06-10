import { z } from 'zod'

const pos = z.string().regex(/^\d+([.,]\d+)?$/, 'Введіть число').refine((v) => parseFloat(v.replace(',', '.')) > 0, { message: 'Має бути > 0' })
const nn = z.string().regex(/^\d+([.,]\d+)?$/, 'Введіть число').refine((v) => parseFloat(v.replace(',', '.')) >= 0, { message: 'Має бути >= 0' })

export const poultrySchema = z.object({
  birds_count: pos,
  production_cycle_days: pos,
  avg_weight_end_kg: pos,
  meat_price_kg: pos,
  eggs_per_hen: nn,
  egg_price_unit: nn,
  chick_cost_bird: nn,
  feed_cost_bird: nn,
  vet_cost_bird: nn,
  other_variable_cost_bird: nn,
  labor_cost_bird: nn,
  depreciation_bird: nn,
  land_cost_bird: nn,
  tax_bird: nn,
})

export type PoultryFormValues = z.infer<typeof poultrySchema>
