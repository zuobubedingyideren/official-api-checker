// tests/feature-analyzer.test.ts
import { describe, it, expect, vi } from 'vitest'
import { analyzeFeatures } from '~/server/utils/feature-analyzer'

// Mock $fetch
const mockFetch = vi.fn()
vi.stubGlobal('$fetch', mockFetch)

describe('Feature Analyzer', () => {
  it('should return normal score for official API', async () => {
    mockFetch.mockResolvedValueOnce({
      choices: [{ message: { content: '4 tokens' } }],
      usage: { prompt_tokens: 5, completion_tokens: 2 }
    })

    const result = await analyzeFeatures(
      'https://api.openai.com/v1/chat/completions',
      'openai',
      'sk-test'
    )

    expect(result.score).toBeGreaterThanOrEqual(70)
    expect(result.findings).toBeDefined()
  })

  it('should detect abnormal token distribution', async () => {
    mockFetch.mockResolvedValueOnce({
      choices: [{ message: { content: '100 tokens' } }],
      usage: { prompt_tokens: 50, completion_tokens: 50 }
    })

    const result = await analyzeFeatures(
      'https://api.example.com/v1/chat/completions',
      'openai',
      'sk-test'
    )

    const tokenFinding = result.findings.find(f => f.metric === 'token_count')
    expect(tokenFinding?.status).toBe('abnormal')
  })
})
