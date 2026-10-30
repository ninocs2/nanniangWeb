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
  return useFetch<VoteResponse>('/api/vote/statistics', {
    key: 'vote-statistics',
    server: true,
    timeout: 15000,
    retry: 0
  })
}

export function submitVoteRequest(voteType: number, opinion: string, turnstileToken: string) {
  return $fetch<VoteResponse>('/api/vote/submit', {
    method: 'POST',
    retry: 0,
    query: {
      voteType,
      opinion,
      'cf-turnstile-response': turnstileToken
    }
  })
}
