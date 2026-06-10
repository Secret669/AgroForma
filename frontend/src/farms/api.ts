import apiClient from '@/api/client'

export interface Farm {
  id: string
  org_id: string
  name: string
  region: string | null
  org_form: string | null
  created_by: string
}

export interface FarmCreate {
  name: string
  region?: string
  org_form?: string
}

export interface FarmUpdate {
  name?: string
  region?: string
  org_form?: string
}

export const farmsApi = {
  list: (orgId: string) =>
    apiClient.get<Farm[]>(`/api/v1/orgs/${orgId}/farms`).then((r) => r.data),

  create: (orgId: string, body: FarmCreate) =>
    apiClient.post<Farm>(`/api/v1/orgs/${orgId}/farms`, body).then((r) => r.data),

  get: (farmId: string) =>
    apiClient.get<Farm>(`/api/v1/farms/${farmId}`).then((r) => r.data),

  update: (farmId: string, body: FarmUpdate) =>
    apiClient.patch<Farm>(`/api/v1/farms/${farmId}`, body).then((r) => r.data),

  delete: (farmId: string) =>
    apiClient.delete(`/api/v1/farms/${farmId}`),
}
