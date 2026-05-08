// server/utils/feature-analyzer.ts
import type { DimensionResult, Finding, Provider } from '~/types'
import { FEATURE_CONFIGS } from '~/config/providers'

interface TokenResponse {
  choices: Array<{ message: { content: string } }>
  usage?: { prompt_tokens: number; completion_tokens: number }
}

export async function analyzeFeatures(
  endpoint: string,
  provider: Provider,
  apiKey: string
): Promise<DimensionResult> {
  const findings: Finding[] = []
  const config = FEATURE_CONFIGS[provider]

  // 1. Token 分布分析
  const tokenResult = await analyzeTokenDistribution(endpoint, apiKey, config)
  findings.push(tokenResult)

  // 2. 响应时间分析
  const timeResult = await analyzeResponseTime(endpoint, apiKey, config)
  findings.push(timeResult)

  // 3. 错误模式分析
  const errorResult = await analyzeErrorPatterns(endpoint, apiKey)
  findings.push(errorResult)

  // 4. Rate Limit 分析
  const rateLimitResult = await analyzeRateLimits(endpoint, apiKey, config)
  findings.push(rateLimitResult)

  // 计算综合分数
  const score = calculateScore(findings)

  return { score, findings }
}

async function analyzeTokenDistribution(
  endpoint: string,
  apiKey: string,
  config: typeof FEATURE_CONFIGS[Provider]
): Promise<Finding> {
  try {
    const response = await $fetch<TokenResponse>(endpoint, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: {
        model: 'gpt-3.5-turbo',
        messages: [{ role: 'user', content: config.tokenSamplePrompt }],
        max_tokens: 10
      }
    })

    const tokenCount = response.usage?.prompt_tokens ?? 0
    const isNormal = tokenCount >= config.expectedTokenRange.min &&
                     tokenCount <= config.expectedTokenRange.max

    return {
      metric: 'token_count',
      status: isNormal ? 'normal' : 'abnormal',
      detail: `Token count: ${tokenCount}, expected: ${config.expectedTokenRange.min}-${config.expectedTokenRange.max}`,
      raw: { tokenCount, expected: config.expectedTokenRange }
    }
  } catch (error) {
    return {
      metric: 'token_count',
      status: 'warning',
      detail: `Failed to analyze tokens: ${error instanceof Error ? error.message : 'Unknown error'}`
    }
  }
}

async function analyzeResponseTime(
  endpoint: string,
  apiKey: string,
  config: typeof FEATURE_CONFIGS[Provider]
): Promise<Finding> {
  try {
    const startTime = Date.now()
    await $fetch<TokenResponse>(endpoint, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: {
        model: 'gpt-3.5-turbo',
        messages: [{ role: 'user', content: 'Hello' }],
        max_tokens: 5
      }
    })
    const responseTime = Date.now() - startTime

    const isNormal = responseTime <= config.responseTimeThreshold

    return {
      metric: 'response_time',
      status: isNormal ? 'normal' : 'warning',
      detail: `Response time: ${responseTime}ms, threshold: ${config.responseTimeThreshold}ms`,
      raw: { responseTime, threshold: config.responseTimeThreshold }
    }
  } catch (error) {
    return {
      metric: 'response_time',
      status: 'warning',
      detail: `Failed to measure response time: ${error instanceof Error ? error.message : 'Unknown error'}`
    }
  }
}

async function analyzeErrorPatterns(
  endpoint: string,
  apiKey: string
): Promise<Finding> {
  try {
    // 发送无效请求测试错误格式
    await $fetch(endpoint, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: {
        model: 'invalid-model-12345',
        messages: []
      }
    })

    return {
      metric: 'error_pattern',
      status: 'normal',
      detail: 'API responded without error to invalid request'
    }
  } catch (error: any) {
    const statusCode = error?.statusCode || error?.status
    const errorMessage = error?.data?.error?.message || error?.message || ''

    // 检查错误格式是否符合官方规范
    const isStandardFormat = typeof statusCode === 'number' && errorMessage.length > 0

    return {
      metric: 'error_pattern',
      status: isStandardFormat ? 'normal' : 'warning',
      detail: `Status: ${statusCode}, Message: ${errorMessage.substring(0, 100)}`,
      raw: { statusCode, errorMessage }
    }
  }
}

async function analyzeRateLimits(
  endpoint: string,
  apiKey: string,
  config: typeof FEATURE_CONFIGS[Provider]
): Promise<Finding> {
  try {
    const response = await $fetch.raw(endpoint, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: {
        model: 'gpt-3.5-turbo',
        messages: [{ role: 'user', content: 'test' }],
        max_tokens: 5
      }
    })

    const headers = response.headers
    const hasRateLimit = config.rateLimitHeaders.some(
      header => headers.get(header) !== null
    )

    return {
      metric: 'rate_limit',
      status: hasRateLimit ? 'normal' : 'warning',
      detail: hasRateLimit ? 'Rate limit headers present' : 'Rate limit headers missing',
      raw: Object.fromEntries(
        config.rateLimitHeaders.map(h => [h, headers.get(h)])
      )
    }
  } catch (error) {
    return {
      metric: 'rate_limit',
      status: 'warning',
      detail: `Failed to check rate limits: ${error instanceof Error ? error.message : 'Unknown error'}`
    }
  }
}

function calculateScore(findings: Finding[]): number {
  const weights: Record<string, number> = {
    token_count: 0.3,
    response_time: 0.3,
    error_pattern: 0.2,
    rate_limit: 0.2
  }

  let totalWeight = 0
  let weightedScore = 0

  for (const finding of findings) {
    const weight = weights[finding.metric] || 0.25
    totalWeight += weight

    let score: number
    switch (finding.status) {
      case 'normal':
        score = 100
        break
      case 'warning':
        score = 50
        break
      case 'abnormal':
        score = 0
        break
    }

    weightedScore += score * weight
  }

  return Math.round(weightedScore / totalWeight)
}
