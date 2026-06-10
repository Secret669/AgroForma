import { z } from 'zod'

const pos = z.string().regex(/^\d+([.,]\d+)?$/, 'Введіть число').refine((v) => parseFloat(v.replace(',', '.')) > 0, { message: 'Має бути > 0' })
const nn = z.string().regex(/^\d+([.,]\d+)?$/, 'Введіть число').refine((v) => parseFloat(v.replace(',', '.')) >= 0, { message: 'Має бути >= 0' })

export const bullsSchema = z.object({
  bulls_count: pos,
  avg_weight_start_kg: pos,
  avg_weight_end_kg: pos,
  days_on_feed: pos,
  beef_price_kg: pos,
  purchase_cost_head: nn,
  feed_cost_head: nn,
  vet_cost_head: nn,
  other_variable_cost_head: nn,
  labor_cost_head: nn,
  depreciation_head: nn,
  land_cost_head: nn,
  tax_head: nn,
})

export type BullsFormValues = z.infer<typeof bullsSchema>
