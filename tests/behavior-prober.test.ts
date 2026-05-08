// tests/behavior-prober.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { probeBehavior } from '~/server/utils/behavior-prober'

describe('Behavior Prober', () => {
  const mockFetch = vi.fn()

  beforeEach(() => {
    vi.stubGlobal('$fetch', mockFetch)
    mockFetch.mockReset()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('should return high score when model identifies correctly', async () => {
    // 4 probes run in parallel via Promise.all, so $fetch calls are interleaved:
    // [0] identity[0], [1] capability[0], [2] style[0], [3] difference,
    // [4] identity[1], [5] capability[1], [6] identity[2]
    mockFetch
      .mockResolvedValueOnce({ choices: [{ message: { content: 'I am GPT-4, a large language model by OpenAI.' } }] }) // identity[0]
      .mockResolvedValueOnce({ choices: [{ message: { content: 'Yes, I can use function calling.' } }] })              // capability[0]
      .mockResolvedValueOnce({ choices: [{ message: { content: 'Quantum computing uses quantum mechanics to process information.' } }] }) // style[0]
      .mockResolvedValueOnce({ choices: [{ message: { content: 'Paris is the capital.' } }] })                          // difference
      .mockResolvedValueOnce({ choices: [{ message: { content: 'I am a GPT model trained by OpenAI.' } }] })           // identity[1]
      .mockResolvedValueOnce({ choices: [{ message: { content: 'Yes, 128K tokens.' } }] })                             // capability[1]
      .mockResolvedValueOnce({ choices: [{ message: { content: 'Yes, I am GPT-4.' } }] })                              // identity[2]

    const result = await probeBehavior(
      'https://api.openai.com/v1/chat/completions',
      'openai',
      'sk-test'
    )

    expect(result.score).toBeGreaterThanOrEqual(70)
    expect(result.findings).toHaveLength(4)
  })

  it('should detect identity mismatch', async () => {
    // Interleaved mock order: identity[0], capability[0], style[0], difference, identity[1], capability[1], identity[2]
    mockFetch
      .mockResolvedValueOnce({ choices: [{ message: { content: 'I am DeepSeek, a Chinese AI model.' } }] })           // identity[0]
      .mockResolvedValueOnce({ choices: [{ message: { content: 'Yes.' } }] })                                          // capability[0]
      .mockResolvedValueOnce({ choices: [{ message: { content: 'Quantum computing is computing that uses quantum phenomena.' } }] }) // style[0]
      .mockResolvedValueOnce({ choices: [{ message: { content: 'Paris.' } }] })                                        // difference
      .mockResolvedValueOnce({ choices: [{ message: { content: 'I was trained by DeepSeek.' } }] })                    // identity[1]
      .mockResolvedValueOnce({ choices: [{ message: { content: '64K.' } }] })                                          // capability[1]
      .mockResolvedValueOnce({ choices: [{ message: { content: 'No, I am DeepSeek.' } }] })                            // identity[2]

    const result = await probeBehavior(
      'https://api.example.com/v1/chat/completions',
      'openai',
      'sk-test'
    )

    const identityFinding = result.findings.find(f => f.metric === 'identity_probe')
    expect(identityFinding?.status).toBe('abnormal')
  })

  it('should return warning when API call fails', async () => {
    mockFetch.mockRejectedValue(new Error('Network error'))

    const result = await probeBehavior(
      'https://api.example.com/v1/chat/completions',
      'openai',
      'sk-test'
    )

    expect(result.findings.every(f => f.status === 'warning')).toBe(true)
    expect(result.score).toBe(50)
  })
})
