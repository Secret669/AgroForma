import { useFormContext } from 'react-hook-form'
import { NumberField } from '@/components/fields/NumberField'
import { CROP_TOOLTIPS } from '../tooltips'
import type { CropFormValues } from '../schema'

export function GeneralTab() {
  const { register, formState: { errors }, watch, setValue } = useFormContext<CropFormValues>()

  return (
    <div className="space-y-6 p-4">
      <h3 className="text-h4 font-semibold text-neutral-800">Загальні дані</h3>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-neutral-700">
            Культура
          </label>
          <input
            {...register('crop_name')}
            placeholder="Пшениця озима"
            className="min-h-[44px] rounded-md border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-agro-primary"
          />
          {errors.crop_name && <p className="text-xs text-red-600">{errors.crop_name.message}</p>}
        </div>

        <NumberField
          label="Площа"
          tooltip={CROP_TOOLTIPS['area_ha']}
          value={watch('area_ha') ?? ''}
          onChange={(v) => setValue('area_ha', v)}
          unit="га"
          error={errors.area_ha?.message}
        />

        <NumberField
          label="Врожайність основної продукції"
          tooltip={CROP_TOOLTIPS['yield_main_qha']}
          value={watch('yield_main_qha') ?? ''}
          onChange={(v) => setValue('yield_main_qha', v)}
          unit="ц/га"
          error={errors.yield_main_qha?.message}
        />

        <NumberField
          label="Ціна основної продукції"
          tooltip={CROP_TOOLTIPS['price_main']}
          value={watch('price_main') ?? ''}
          onChange={(v) => setValue('price_main', v)}
          unit="грн/ц"
          error={errors.price_main?.message}
        />

        <NumberField
          label="Врожайність побічної продукції"
          tooltip={CROP_TOOLTIPS['yield_by_product']}
          value={watch('yield_by_product') ?? '0'}
          onChange={(v) => setValue('yield_by_product', v)}
          unit="ц/га"
        />

        <NumberField
          label="Ціна побічної продукції"
          tooltip={CROP_TOOLTIPS['price_by_product']}
          value={watch('price_by_product') ?? '0'}
          onChange={(v) => setValue('price_by_product', v)}
          unit="грн/ц"
        />
      </div>
    </div>
  )
}
