// server/api/check.post.ts
import { analyzeFeatures } from '~/server/utils/feature-analyzer'
import { probeBehavior } from '~/server/utils/behavior-prober'
import { inspectNetwork } from '~/server/utils/network-inspector'
import { aggregateResults } from '~/server/utils/result-aggregator'
import type { CheckRequest, CheckResponse, Provider } from '~/types'

const VALID_PROVIDERS: Provider[] = ['openai', 'claude', 'wenxin', 'tongyi', 'deepseek', 'glm']

function isPrivateOrReservedIP(hostname: string): boolean {
  // Block localhost, private IPs, and cloud metadata
  const blocked = [
    'localhost',
    '127.0.0.1',
    '0.0.0.0',
    '169.254.169.254', // AWS/GCP/Azure metadata
    '::1',
    'fe80::1',
  ]

  if (blocked.includes(hostname)) return true

  // Check private IP ranges
  const ip = hostname.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/)
  if (ip) {
    const [, a, b] = ip.map(Number)
    // 10.0.0.0/8
    if (a === 10) return true
    // 172.16.0.0/12
    if (a === 172 && b >= 16 && b <= 31) return true
    // 192.168.0.0/16
    if (a === 192 && b === 168) return true
  }

  return false
}

export default defineEventHandler(async (event): Promise<CheckResponse> => {
  const body = await readBody<CheckRequest>(event)

  // 验证请求参数
  if (!body.endpoint || !body.provider || !body.api_key) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Missing required fields: endpoint, provider, api_key'
    })
  }

  // 验证 provider 值
  if (!VALID_PROVIDERS.includes(body.provider)) {
    throw createError({
      statusCode: 400,
      statusMessage: `Invalid provider. Must be one of: ${VALID_PROVIDERS.join(', ')}`
    })
  }

  // 验证 endpoint 格式
  let url: URL
  try {
    url = new URL(body.endpoint)
  } catch {
    throw createError({
      statusCode: 400,
      statusMessage: 'Invalid endpoint URL'
    })
  }

  // SSRF protection: block private/reserved IPs
  if (isPrivateOrReservedIP(url.hostname)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Endpoint hostname is not allowed'
    })
  }

  const requestId = `req_${Date.now()}_${Math.random().toString(36).substring(7)}`

  try {
    // 并行运行三个检测器
    const [featureResult, behaviorResult, networkResult] = await Promise.all([
      analyzeFeatures(body.endpoint, body.provider, body.api_key),
      probeBehavior(body.endpoint, body.provider, body.api_key),
      inspectNetwork(body.endpoint, body.provider)
    ])

    // 聚合结果
    const result = aggregateResults(
      body.provider,
      featureResult,
      behaviorResult,
      networkResult
    )

    return {
      ...result,
      request_id: requestId,
      timestamp: new Date().toISOString(),
      disclaimer: '本检测结果仅供参考，不构成任何保证。用户应自行判断 API 的可信度。'
    }
  } catch (error) {
    throw createError({
      statusCode: 500,
      statusMessage: `Detection failed: ${error instanceof Error ? error.message : 'Unknown error'}`
    })
  }
})
