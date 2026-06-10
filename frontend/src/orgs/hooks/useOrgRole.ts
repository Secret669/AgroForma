import { useQuery } from '@tanstack/react-query'
import apiClient from '../../api/client'

export function useOrgRole(orgId: string | undefined) {
  const { data } = useQuery({
    queryKey: ['org-role', orgId],
    queryFn: async () => {
      const res = await apiClient.get<{ role: string | null }>(`/api/v1/orgs/${orgId}/my-role`)
      return res.data.role
    },
    enabled: !!orgId,
    staleTime: 60_000,
  })
  return data ?? null
}
