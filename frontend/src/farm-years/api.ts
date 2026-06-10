import apiClient from '@/api/client'

export interface FarmYear {
  id: string
  farm_id: string
  year: number
  status: 'draft' | 'final'
  methodology_version: string
  current_version_id: string | null
  created_by: string
  user_role: 'owner' | 'editor' | 'viewer'
}

export interface FarmYearVersion {
  id: string
  farm_year_id: string
  version_number: number
  created_by: string
  comment: string | null
  validation_issues: ValidationIssues | null
}

export interface ValidationIssue {
  rule_id: number
  severity: 'warning' | 'error'
  message_uk: string
  affected_tabs: string[]
}

export interface ValidationIssues {
  issues: ValidationIssue[]
  is_blocking: boolean
}

export interface Specialization {
  id: string
  module: string
  is_active: boolean
  sort_order: number
}

export interface SpecializationUpdate {
  module: 'crop' | 'dairy' | 'bulls' | 'swine' | 'poultry' | 'bees'
  is_active: boolean
  sort_order?: number
}

export interface SavePayload {
  general?: Record<string, unknown>
  crop?: Record<string, unknown>
  dairy?: Record<string, unknown>
  bulls?: Record<string, unknown>
  swine?: Record<string, unknown>
  poultry?: Record<string, unknown>
  bees?: Record<string, unknown>
  comment?: string
}

export interface SaveResult {
  version_id: string
  version_number: number
  validation_issues: ValidationIssues
}

export interface ModuleMargin {
  module: string
  revenue: string | null
  variable_costs: string | null
  gm: string | null
  gm1: string | null
  gm2: string | null
  gm3: string | null
  profit: string | null
}

export interface MarginSummary {
  by_module: ModuleMargin[]
  total_revenue: string
  total_gm: string
  total_profit: string
}

export interface YearCompareModule {
  module: string
  year_a: ModuleMargin | null
  year_b: ModuleMargin | null
  delta_gm: string | null
  delta_profit: string | null
}

export interface YearCompare {
  year_a: number
  year_b: number
  by_module: YearCompareModule[]
  delta_total_gm: string
  delta_total_profit: string
}

export const farmYearsApi = {
  list: (farmId: string) =>
    apiClient.get<FarmYear[]>(`/api/v1/farms/${farmId}/years`).then((r) => r.data),

  create: (farmId: string, year: number) =>
    apiClient.post<FarmYear>(`/api/v1/farms/${farmId}/years`, { year }).then((r) => r.data),

  get: (farmYearId: string) =>
    apiClient.get<FarmYear>(`/api/v1/farm-years/${farmYearId}`).then((r) => r.data),

  delete: (farmYearId: string) =>
    apiClient.delete(`/api/v1/farm-years/${farmYearId}`),

  save: (farmYearId: string, payload: SavePayload) =>
    apiClient.post<SaveResult>(`/api/v1/farm-years/${farmYearId}/save`, payload).then((r) => r.data),

  versions: (farmYearId: string) =>
    apiClient.get<FarmYearVersion[]>(`/api/v1/farm-years/${farmYearId}/versions`).then((r) => r.data),


  specializations: (farmYearId: string) =>
    apiClient.get<Specialization[]>(`/api/v1/farm-years/${farmYearId}/specializations`).then((r) => r.data),

  updateSpecializations: (farmYearId: string, specs: SpecializationUpdate[]) =>
    apiClient.put<Specialization[]>(`/api/v1/farm-years/${farmYearId}/specializations`, specs).then((r) => r.data),

  data: (farmYearId: string) =>
    apiClient.get<Record<string, Record<string, string | null>>>(`/api/v1/farm-years/${farmYearId}/data`).then((r) => r.data),

  marginSummary: (farmYearId: string) =>
    apiClient.get<MarginSummary>(`/api/v1/farm-years/${farmYearId}/margin-summary`).then((r) => r.data),

  compareYears: (farmId: string, yearA: number, yearB: number) =>
    apiClient
      .get<YearCompare>(`/api/v1/farms/${farmId}/years/compare`, { params: { year_a: yearA, year_b: yearB } })
      .then((r) => r.data),
}
