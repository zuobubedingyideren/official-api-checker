// tests/result-aggregator.test.ts
import { describe, it, expect } from 'vitest'
import { aggregateResults } from '~/server/utils/result-aggregator'
import type { DimensionResult, Provider } from '~/types'

describe('Result Aggregator', () => {
  it('should return official verdict for high scores', () => {
    const featureResult: DimensionResult = {
      score: 95,
      findings: [{ metric: 'test', status: 'normal', detail: 'ok' }]
    }
    const behaviorResult: DimensionResult = {
      score: 90,
      findings: [{ metric: 'test', status: 'normal', detail: 'ok' }]
    }
    const networkResult: DimensionResult = {
      score: 85,
      findings: [{ metric: 'test', status: 'normal', detail: 'ok' }]
    }

    const result = aggregateResults(
      'openai',
      featureResult,
      behaviorResult,
      networkResult
    )

    expect(result.verdict).toBe('official')
    expect(result.confidence).toBeGreaterThanOrEqual(80)
  })

  it('should return unofficial verdict for low scores', () => {
    const featureResult: DimensionResult = {
      score: 20,
      findings: [{ metric: 'test', status: 'abnormal', detail: 'wrong' }]
    }
    const behaviorResult: DimensionResult = {
      score: 10,
      findings: [{ metric: 'test', status: 'abnormal', detail: 'wrong' }]
    }
    const networkResult: DimensionResult = {
      score: 30,
      findings: [{ metric: 'test', status: 'warning', detail: 'suspicious' }]
    }

    const result = aggregateResults(
      'openai',
      featureResult,
      behaviorResult,
      networkResult
    )

    expect(result.verdict).toBe('unofficial')
    expect(result.confidence).toBeLessThan(40)
  })

  it('should return suspicious verdict for medium scores', () => {
    const featureResult: DimensionResult = {
      score: 50,
      findings: [{ metric: 'test', status: 'warning', detail: 'unclear' }]
    }
    const behaviorResult: DimensionResult = {
      score: 60,
      findings: [{ metric: 'test', status: 'warning', detail: 'unclear' }]
    }
    const networkResult: DimensionResult = {
      score: 70,
      findings: [{ metric: 'test', status: 'normal', detail: 'ok' }]
    }

    const result = aggregateResults(
      'openai',
      featureResult,
      behaviorResult,
      networkResult
    )

    expect(result.verdict).toBe('suspicious')
    expect(result.confidence).toBeGreaterThanOrEqual(40)
    expect(result.confidence).toBeLessThan(70)
  })

  it('should detect likely provider from behavior', () => {
    const featureResult: DimensionResult = {
      score: 50,
      findings: [{ metric: 'test', status: 'warning', detail: 'unclear' }]
    }
    const behaviorResult: DimensionResult = {
      score: 30,
      findings: [
        {
          metric: 'identity_probe',
          status: 'abnormal',
          detail: 'Model identified as DeepSeek',
          raw: { detectedProvider: 'deepseek' }
        }
      ]
    }
    const networkResult: DimensionResult = {
      score: 60,
      findings: [{ metric: 'test', status: 'warning', detail: 'ok' }]
    }

    const result = aggregateResults(
      'openai',
      featureResult,
      behaviorResult,
      networkResult
    )

    expect(result.likely_provider).toBe('deepseek')
  })

  it('should include correct metadata', () => {
    const featureResult: DimensionResult = { score: 80, findings: [] }
    const behaviorResult: DimensionResult = { score: 80, findings: [] }
    const networkResult: DimensionResult = { score: 80, findings: [] }

    const result = aggregateResults(
      'claude',
      featureResult,
      behaviorResult,
      networkResult
    )

    expect(result.claimed_provider).toBe('claude')
    expect(result.summary).toBeTruthy()
    expect(result.details.feature_analysis).toBe(featureResult)
    expect(result.details.behavior_probing).toBe(behaviorResult)
    expect(result.details.network_inspection).toBe(networkResult)
  })
})
