// tests/feature-analyzer.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { analyzeFeatures } from '~/server/utils/feature-analyzer'

describe('Feature Analyzer', () => {
  const mockFetch = vi.fn()
  const mockFetchRaw = vi.fn()

  beforeEach(() => {
    vi.stubGlobal('$fetch', Object.assign(mockFetch, { raw: mockFetchRaw }))
    mockFetch.mockReset()
    mockFetchRaw.mockReset()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('should return normal score for OpenAI API', async () => {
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

    mockFetchRaw.mockResolvedValueOnce({
      headers: new Headers({ 'x-ratelimit-limit-requests': '100' })
    })

    const result = await analyzeFeatures(
      'https://api.openai.com/v1/chat/completions',
      'openai',
      'sk-test'
    )

    expect(result.score).toBe(100)
    expect(result.findings).toHaveLength(4)
  })

  it('should return normal score for Claude API', async () => {
    mockFetch
      .mockResolvedValueOnce({
        content: [{ type: 'text', text: '4 tokens' }],
        usage: { input_tokens: 5, output_tokens: 2 }
      })
      .mockResolvedValueOnce({
        content: [{ type: 'text', text: 'Hello' }],
        usage: { input_tokens: 1, output_tokens: 1 }
      })
      .mockRejectedValueOnce({
        statusCode: 404,
        data: { error: { message: 'Model not found' } }
      })

    mockFetchRaw.mockResolvedValueOnce({
      headers: new Headers({
        'anthropic-ratelimit-requests-limit': '100'
      })
    })

    const result = await analyzeFeatures(
      'https://api.anthropic.com/v1/messages',
      'claude',
      'sk-test'
    )

    expect(result.score).toBe(100)
    expect(result.findings).toHaveLength(4)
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

    expect(result.findings.every(f => f.status === 'warning')).toBe(true)
    expect(result.score).toBe(50)
  })
})
