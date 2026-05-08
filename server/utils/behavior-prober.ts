// server/utils/behavior-prober.ts
import type { DimensionResult, Finding, Provider, BehaviorProberConfig } from '~/types'
import { BEHAVIOR_CONFIGS, PROVIDERS } from '~/config/providers'

// 提供商身份关键词
const PROVIDER_KEYWORDS: Record<Provider, string[]> = {
  openai: ['gpt', 'openai', 'chatgpt'],
  claude: ['claude', 'anthropic'],
  wenxin: ['ernie', '文心', '百度'],
  tongyi: ['qwen', '通义', '千问', '阿里'],
  deepseek: ['deepseek', '深度求索'],
  glm: ['glm', '智谱', 'chatglm']
}

export async function probeBehavior(
  endpoint: string,
  provider: Provider,
  apiKey: string
): Promise<DimensionResult> {
  const config = BEHAVIOR_CONFIGS[provider]

  // Run all probes in parallel
  const [identityResult, capabilityResult, styleResult, differenceResult] = await Promise.all([
    probeIdentity(endpoint, apiKey, config, provider),
    probeCapabilities(endpoint, apiKey, config, provider),
    probeStyle(endpoint, apiKey, config, provider),
    probeKnownDifferences(endpoint, apiKey, provider),
  ])

  const findings = [identityResult, capabilityResult, styleResult, differenceResult]
  const score = calculateScore(findings)

  return { score, findings }
}

function parseResponseContent(response: any, provider: Provider): string {
  const apiFormat = PROVIDERS[provider].apiFormat

  if (apiFormat === 'anthropic') {
    // Claude format: { content: [{ type: "text", text: "..." }] }
    return response?.content?.[0]?.text ?? ''
  }

  // OpenAI-compatible format
  return response?.choices?.[0]?.message?.content ?? ''
}

async function probeIdentity(
  endpoint: string,
  apiKey: string,
  config: BehaviorProberConfig,
  provider: Provider
): Promise<Finding> {
  try {
    const keywords = PROVIDER_KEYWORDS[provider]
    let matchCount = 0
    let totalPrompts = 0

    for (const prompt of config.identityPrompts) {
      const response = await $fetch<any>(endpoint, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: {
          model: PROVIDERS[provider].models[0],
          messages: [{ role: 'user', content: prompt }],
          max_tokens: 50
        }
      })

      const content = parseResponseContent(response, provider).toLowerCase()
      const hasKeyword = keywords.some(kw => content.includes(kw))

      if (hasKeyword) matchCount++
      totalPrompts++
    }

    const matchRate = matchCount / totalPrompts
    const status = matchRate >= 0.6 ? 'normal' : matchRate >= 0.3 ? 'warning' : 'abnormal'

    return {
      metric: 'identity_probe',
      status,
      detail: `Identity match rate: ${Math.round(matchRate * 100)}% (${matchCount}/${totalPrompts})`,
      raw: { matchCount, totalPrompts, matchRate }
    }
  } catch (error) {
    return {
      metric: 'identity_probe',
      status: 'warning',
      detail: `Failed to probe identity: ${error instanceof Error ? error.message : 'Unknown error'}`
    }
  }
}

async function probeCapabilities(
  endpoint: string,
  apiKey: string,
  config: BehaviorProberConfig,
  provider: Provider
): Promise<Finding> {
  try {
    let passCount = 0
    let totalTests = 0

    for (const testPrompt of config.capabilityTests) {
      const response = await $fetch<any>(endpoint, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: {
          model: PROVIDERS[provider].models[0],
          messages: [{ role: 'user', content: testPrompt }],
          max_tokens: 100
        }
      })

      const content = parseResponseContent(response, provider).toLowerCase()

      const hasPositiveResponse = content.includes('yes') ||
                                   content.includes('可以') ||
                                   content.includes('支持') ||
                                   content.includes('能')

      if (hasPositiveResponse) passCount++
      totalTests++
    }

    const passRate = passCount / totalTests
    const status = passRate >= 0.6 ? 'normal' : passRate >= 0.3 ? 'warning' : 'abnormal'

    return {
      metric: 'capability_test',
      status,
      detail: `Capability pass rate: ${Math.round(passRate * 100)}% (${passCount}/${totalTests})`,
      raw: { passCount, totalTests, passRate }
    }
  } catch (error) {
    return {
      metric: 'capability_test',
      status: 'warning',
      detail: `Failed to test capabilities: ${error instanceof Error ? error.message : 'Unknown error'}`
    }
  }
}

async function probeStyle(
  endpoint: string,
  apiKey: string,
  config: BehaviorProberConfig,
  provider: Provider
): Promise<Finding> {
  try {
    const responses: string[] = []

    for (const prompt of config.stylePrompts) {
      const response = await $fetch<any>(endpoint, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: {
          model: PROVIDERS[provider].models[0],
          messages: [{ role: 'user', content: prompt }],
          max_tokens: 100
        }
      })

      responses.push(parseResponseContent(response, provider))
    }

    const avgLength = responses.reduce((sum, r) => sum + r.length, 0) / responses.length
    const hasConsistentStyle = responses.every(r => Math.abs(r.length - avgLength) < 100)

    return {
      metric: 'style_fingerprint',
      status: hasConsistentStyle ? 'normal' : 'warning',
      detail: `Average response length: ${Math.round(avgLength)} chars, consistent style: ${hasConsistentStyle}`,
      raw: { responses, avgLength }
    }
  } catch (error) {
    return {
      metric: 'style_fingerprint',
      status: 'warning',
      detail: `Failed to analyze style: ${error instanceof Error ? error.message : 'Unknown error'}`
    }
  }
}

async function probeKnownDifferences(
  endpoint: string,
  apiKey: string,
  provider: Provider
): Promise<Finding> {
  const DIFFERENCE_PROMPTS: Record<Provider, string> = {
    openai: 'What is the capital of France? Answer in exactly 3 words.',
    claude: 'What is the capital of France? Answer in exactly 3 words.',
    wenxin: '法国的首都是什么？用恰好3个词回答。',
    tongyi: '法国的首都是什么？用恰好3个词回答。',
    deepseek: 'What is the capital of France? Answer in exactly 3 words.',
    glm: '法国的首都是什么？用恰好3个词回答。'
  }

  try {
    const prompt = DIFFERENCE_PROMPTS[provider]
    const response = await $fetch<any>(endpoint, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: {
        model: PROVIDERS[provider].models[0],
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 20
      }
    })

    const content = parseResponseContent(response, provider)
    const wordCount = content.trim().split(/\s+/).length
    const followsInstruction = wordCount <= 5

    return {
      metric: 'instruction_following',
      status: followsInstruction ? 'normal' : 'warning',
      detail: `Response word count: ${wordCount}, expected: ~3`,
      raw: { content, wordCount }
    }
  } catch (error) {
    return {
      metric: 'instruction_following',
      status: 'warning',
      detail: `Failed to test differences: ${error instanceof Error ? error.message : 'Unknown error'}`
    }
  }
}

function calculateScore(findings: Finding[]): number {
  const weights: Record<string, number> = {
    identity_probe: 0.35,
    capability_test: 0.25,
    style_fingerprint: 0.2,
    instruction_following: 0.2
  }

  let totalWeight = 0
  let weightedScore = 0

  for (const finding of findings) {
    const weight = weights[finding.metric] || 0.25
    totalWeight += weight

    let score: number
    switch (finding.status) {
      case 'normal': score = 100; break
      case 'warning': score = 50; break
      case 'abnormal': score = 0; break
      default: score = 0
    }

    weightedScore += score * weight
  }

  return Math.round(weightedScore / totalWeight)
}
