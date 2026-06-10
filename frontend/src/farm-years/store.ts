import { create } from 'zustand'
import { useMemo } from 'react'
import type { FarmYear, Specialization, ValidationIssues } from './api'

export type ActiveTab =
  | 'general'
  | 'crop'
  | 'dairy'
  | 'bulls'
  | 'swine'
  | 'poultry'
  | 'bees'
  | 'margin'
  | 'analysis'

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

interface FarmYearState {
  farmYear: FarmYear | null
  specializations: Specialization[]
  activeTab: ActiveTab
  validationIssues: ValidationIssues | null
  isDirty: boolean
  saveStatus: SaveStatus
  currency: string
  exchangeRate: number

  setFarmYear: (fy: FarmYear) => void
  setSpecializations: (specs: Specialization[]) => void
  setActiveTab: (tab: ActiveTab) => void
  setValidationIssues: (issues: ValidationIssues | null) => void
  setDirty: (dirty: boolean) => void
  setSaveStatus: (status: SaveStatus) => void
  setCurrency: (currency: string) => void
  setExchangeRate: (rate: number) => void
  reset: () => void
}

const initialState = {
  farmYear: null,
  specializations: [],
  activeTab: 'general' as ActiveTab,
  validationIssues: null,
  isDirty: false,
  saveStatus: 'idle' as SaveStatus,
  currency: 'грн',
  exchangeRate: 1,
}

export const useFarmYearStore = create<FarmYearState>((set) => ({
  ...initialState,

  setFarmYear: (farmYear) => set({ farmYear }),
  setSpecializations: (specializations) => set({ specializations }),
  setActiveTab: (activeTab) => set({ activeTab }),
  setValidationIssues: (validationIssues) => set({ validationIssues }),
  setDirty: (isDirty) => set({ isDirty }),
  setSaveStatus: (saveStatus) => set({ saveStatus }),
  setCurrency: (currency) => set({ currency }),
  setExchangeRate: (exchangeRate) => set({ exchangeRate }),
  reset: () => set(initialState),
}))

export function useIsReadonly(): boolean {
  const farmYear = useFarmYearStore((s) => s.farmYear)
  return farmYear?.user_role === 'viewer'
}

export function useActiveModules(): string[] {
  const specializations = useFarmYearStore((s) => s.specializations)
  return useMemo(
    () =>
      specializations
        .filter((sp) => sp.is_active)
        .sort((a, b) => a.sort_order - b.sort_order)
        .map((sp) => sp.module),
    [specializations],
  )
}

export function useCurrency(): string {
  return useFarmYearStore((s) => s.currency)
}

export function useExchangeRate(): number {
  return useFarmYearStore((s) => s.exchangeRate)
}

export function useValidationIssuesForTab(tab: string) {
  const validationIssues = useFarmYearStore((s) => s.validationIssues)
  return useMemo(
    () => validationIssues?.issues.filter((i) => i.affected_tabs.includes(tab)) ?? [],
    [validationIssues, tab],
  )
}
