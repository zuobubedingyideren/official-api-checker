// tests/feature-analyzer.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { analyzeFeatures } from '~/server/utils/feature-analyzer'

describe('Feature Analyzer', () => {
  const mockFetch = vi.fn()
  const mockFetchRaw = vi.fn()

  beforeEach(() => {
    vi.stubGlobal('$fetch', Object.assign(mockFetch, { raw: mockFetchRaw }))
    mockFetch.mockReset()
    mockFetchRaw.mockReset()
  })

  it('should return normal score for official API', async () => {
    // Mock all 3 $fetch calls (token, time, error)
    mockFetch
      .mockResolvedValueOnce({
        choices: [{ message: { content: '4 tokens' } }],
        usage: { prompt_tokens: 5, completion_tokens: 2 }
      })
      .mockResolvedValueOnce({
        choices: [{ message: { content: 'Hello' } }],
        usage: { prompt_tokens: 1, completion_tokens: 1 }
      })
      .mockRejectedValueOnce({
        statusCode: 404,
        data: { error: { message: 'Model not found' } }
      })

    // Mock $fetch.raw for rate limits
    mockFetchRaw.mockResolvedValueOnce({
      headers: new Headers({
        'x-ratelimit-limit-requests': '100'
      })
    })

    const result = await analyzeFeatures(
      'https://api.openai.com/v1/chat/completions',
      'openai',
      'sk-test'
    )

    expect(result.score).toBeGreaterThanOrEqual(70)
    expect(result.findings).toHaveLength(4)
    expect(result.findings.every(f => f.metric)).toBe(true)
  })

  it('should detect abnormal token distribution', async () => {
    mockFetch
      .mockResolvedValueOnce({
        choices: [{ message: { content: '100 tokens' } }],
        usage: { prompt_tokens: 50, completion_tokens: 50 }
      })
      .mockResolvedValueOnce({
        choices: [{ message: { content: 'Hello' } }],
        usage: { prompt_tokens: 1, completion_tokens: 1 }
      })
      .mockRejectedValueOnce({
        statusCode: 404,
        data: { error: { message: 'Model not found' } }
      })

    mockFetchRaw.mockResolvedValueOnce({
      headers: new Headers()
    })

    const result = await analyzeFeatures(
      'https://api.example.com/v1/chat/completions',
      'openai',
      'sk-test'
    )

    const tokenFinding = result.findings.find(f => f.metric === 'token_count')
    expect(tokenFinding?.status).toBe('abnormal')
  })

  it('should return warning when API call fails', async () => {
    mockFetch.mockRejectedValue(new Error('Network error'))
    mockFetchRaw.mockRejectedValue(new Error('Network error'))

    const result = await analyzeFeatures(
      'https://api.example.com/v1/chat/completions',
      'openai',
      'sk-test'
    )

    // All findings should be 'warning' due to errors
    expect(result.findings.every(f => f.status === 'warning')).toBe(true)
    expect(result.score).toBe(50)
  })
})
