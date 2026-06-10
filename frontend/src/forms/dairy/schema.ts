import { z } from 'zod'

const pos = z.string().regex(/^\d+([.,]\d+)?$/, 'Введіть число').refine((v) => parseFloat(v.replace(',', '.')) > 0, { message: 'Має бути > 0' })
const nn = z.string().regex(/^\d+([.,]\d+)?$/, 'Введіть число').refine((v) => parseFloat(v.replace(',', '.')) >= 0, { message: 'Має бути >= 0' })

export const dairySchema = z.object({
  cows_count: pos,
  milk_yield_kg: pos,
  milk_fat_pct: nn,
  milk_price_kg: pos,
  cull_cows_head: nn,
  cull_price_head: nn,
  calves_head: nn,
  calves_price_head: nn,
  feed_cost_cow: nn,
  vet_cost_cow: nn,
  insemination_cost_cow: nn,
  milk_processing_cost_cow: nn,
  other_variable_cost_cow: nn,
  labor_cost_cow: nn,
  depreciation_cow: nn,
  land_cost_cow: nn,
  tax_cow: nn,
})

export type DairyFormValues = z.infer<typeof dairySchema>
