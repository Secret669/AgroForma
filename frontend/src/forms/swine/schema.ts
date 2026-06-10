import { z } from 'zod'

const pos = z.string().regex(/^\d+([.,]\d+)?$/, 'Введіть число').refine((v) => parseFloat(v.replace(',', '.')) > 0, { message: 'Має бути > 0' })
const nn = z.string().regex(/^\d+([.,]\d+)?$/, 'Введіть число').refine((v) => parseFloat(v.replace(',', '.')) >= 0, { message: 'Має бути >= 0' })

export const swineSchema = z.object({
  sows_count: pos,
  piglets_per_sow: pos,
  avg_weight_end_kg: pos,
  pork_price_kg: pos,
  feed_cost_sow: nn,
  vet_cost_sow: nn,
  piglet_purchase_cost_sow: nn,
  other_variable_cost_sow: nn,
  labor_cost_sow: nn,
  depreciation_sow: nn,
  land_cost_sow: nn,
  tax_sow: nn,
})

export type SwineFormValues = z.infer<typeof swineSchema>
