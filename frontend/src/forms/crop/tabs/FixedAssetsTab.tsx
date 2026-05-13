import { useFormContext } from 'react-hook-form'
import { NumberField } from '@/components/fields/NumberField'
import { CROP_TOOLTIPS } from '../tooltips'
import type { CropFormValues } from '../schema'

export function FixedAssetsTab() {
  const { watch, setValue } = useFormContext<CropFormValues>()

  return (
    <div className="space-y-6 p-4">
      <h3 className="text-h4 font-semibold text-neutral-800">Основні засоби та фіксовані витрати</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <NumberField label="Амортизація" tooltip={CROP_TOOLTIPS['depreciation_ha']} value={watch('depreciation_ha') ?? '0'} onChange={(v) => setValue('depreciation_ha', v)} unit="грн/га" />
        <NumberField label="Оренда землі" tooltip={CROP_TOOLTIPS['land_rent_ha']} value={watch('land_rent_ha') ?? '0'} onChange={(v) => setValue('land_rent_ha', v)} unit="грн/га" />
        <NumberField label="Оплата праці" tooltip={CROP_TOOLTIPS['labor_cost_ha']} value={watch('labor_cost_ha') ?? '0'} onChange={(v) => setValue('labor_cost_ha', v)} unit="грн/га" />
        <NumberField label="Податки і збори" tooltip={CROP_TOOLTIPS['tax_ha']} value={watch('tax_ha') ?? '0'} onChange={(v) => setValue('tax_ha', v)} unit="грн/га" />
      </div>
    </div>
  )
}
