import type { ApiResponse } from './types'

interface VoteStatistics {
  total: number
  agree?: number
  disagree?: number
  userVote?: {
    voteType: number
    opinion?: string
    createTime?: string
  } | null
}

export type VoteResponse = ApiResponse<VoteStatistics>

export function useVoteStatistics() {
  const { $api } = useNuxtApp()
  return useFetch<VoteResponse>('/api/vote/statistics', {
    key: 'vote-statistics',
    server: true,
    timeout: 15000,
    retry: 0,
    $fetch: $api
  })
}

export function submitVoteRequest(
  request: typeof $fetch,
  voteType: number,
  opinion: string,
  turnstileToken: string
) {
  return request<VoteResponse>('/api/vote/submit', {
    method: 'POST',
    retry: 0,
    query: {
      voteType,
      opinion,
      'cf-turnstile-response': turnstileToken
    }
  })
}
