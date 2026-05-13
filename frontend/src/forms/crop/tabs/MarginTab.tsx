import { useFormContext } from 'react-hook-form'
import { NumberField } from '@/components/fields/NumberField'
import { CROP_TOOLTIPS } from '../tooltips'
import type { CropFormValues } from '../schema'

export function MarginTab() {
  const { watch, setValue } = useFormContext<CropFormValues>()

  return (
    <div className="space-y-6 p-4">
      <h3 className="text-h4 font-semibold text-neutral-800">Маржинальний дохід</h3>

      <section className="space-y-3">
        <h4 className="text-sm font-semibold text-neutral-600 uppercase tracking-wide">Насіння</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <NumberField
            label="Насіння"
            tooltip={CROP_TOOLTIPS['seed_cost_ha']}
            value={watch('seed_cost_ha') ?? '0'}
            onChange={(v) => setValue('seed_cost_ha', v)}
            unit="грн/га"
          />
        </div>
      </section>

      <section className="space-y-3">
        <h4 className="text-sm font-semibold text-neutral-600 uppercase tracking-wide">Добрива</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <NumberField label="Добрива N" tooltip={CROP_TOOLTIPS['fertilizer_n_cost_ha']} value={watch('fertilizer_n_cost_ha') ?? '0'} onChange={(v) => setValue('fertilizer_n_cost_ha', v)} unit="грн/га" />
          <NumberField label="Добрива P" tooltip={CROP_TOOLTIPS['fertilizer_p_cost_ha']} value={watch('fertilizer_p_cost_ha') ?? '0'} onChange={(v) => setValue('fertilizer_p_cost_ha', v)} unit="грн/га" />
          <NumberField label="Добрива K" tooltip={CROP_TOOLTIPS['fertilizer_k_cost_ha']} value={watch('fertilizer_k_cost_ha') ?? '0'} onChange={(v) => setValue('fertilizer_k_cost_ha', v)} unit="грн/га" />
        </div>
      </section>

      <section className="space-y-3">
        <h4 className="text-sm font-semibold text-neutral-600 uppercase tracking-wide">ЗЗР та механізація</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <NumberField label="Засоби захисту рослин" tooltip={CROP_TOOLTIPS['pesticide_cost_ha']} value={watch('pesticide_cost_ha') ?? '0'} onChange={(v) => setValue('pesticide_cost_ha', v)} unit="грн/га" />
          <NumberField label="Механізовані роботи" tooltip={CROP_TOOLTIPS['machinery_cost_ha']} value={watch('machinery_cost_ha') ?? '0'} onChange={(v) => setValue('machinery_cost_ha', v)} unit="грн/га" />
          <NumberField label="Сушіння та доробка" tooltip={CROP_TOOLTIPS['drying_cost_ha']} value={watch('drying_cost_ha') ?? '0'} onChange={(v) => setValue('drying_cost_ha', v)} unit="грн/га" />
          <NumberField label="Інші змінні витрати" tooltip={CROP_TOOLTIPS['other_variable_cost_ha']} value={watch('other_variable_cost_ha') ?? '0'} onChange={(v) => setValue('other_variable_cost_ha', v)} unit="грн/га" />
        </div>
      </section>
    </div>
  )
}
