import { z } from 'zod'

const decimalStr = z
  .string()
  .regex(/^-?\d+([.,]\d+)?$/, 'Введіть числове значення')
  .transform((v) => v.replace(',', '.'))

const positiveDecimal = decimalStr.refine((v) => parseFloat(v) > 0, { message: 'Значення має бути більше 0' })
const nonNegativeDecimal = decimalStr.refine((v) => parseFloat(v) >= 0, { message: 'Значення має бути >= 0' })

export const cropSchema = z.object({
  crop_name: z.string().min(1, "Обов'язкове поле"),
  area_ha: positiveDecimal,
  yield_main_qha: nonNegativeDecimal,
  price_main: positiveDecimal,
  yield_by_product: nonNegativeDecimal.optional().default('0'),
  price_by_product: nonNegativeDecimal.optional().default('0'),
  seed_cost_ha: nonNegativeDecimal.optional().default('0'),
  fertilizer_n_cost_ha: nonNegativeDecimal.optional().default('0'),
  fertilizer_p_cost_ha: nonNegativeDecimal.optional().default('0'),
  fertilizer_k_cost_ha: nonNegativeDecimal.optional().default('0'),
  pesticide_cost_ha: nonNegativeDecimal.optional().default('0'),
  machinery_cost_ha: nonNegativeDecimal.optional().default('0'),
  drying_cost_ha: nonNegativeDecimal.optional().default('0'),
  other_variable_cost_ha: nonNegativeDecimal.optional().default('0'),
  land_rent_ha: nonNegativeDecimal.optional().default('0'),
  depreciation_ha: nonNegativeDecimal.optional().default('0'),
  labor_cost_ha: nonNegativeDecimal.optional().default('0'),
  tax_ha: nonNegativeDecimal.optional().default('0'),
})

export type CropFormValues = z.infer<typeof cropSchema>
