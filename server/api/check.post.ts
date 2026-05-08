// server/api/check.post.ts
import { analyzeFeatures } from '~/server/utils/feature-analyzer'
import { probeBehavior } from '~/server/utils/behavior-prober'
import { inspectNetwork } from '~/server/utils/network-inspector'
import { aggregateResults } from '~/server/utils/result-aggregator'
import type { CheckRequest, CheckResponse } from '~/types'

export default defineEventHandler(async (event): Promise<CheckResponse> => {
  const body = await readBody<CheckRequest>(event)

  // 验证请求参数
  if (!body.endpoint || !body.provider || !body.api_key) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Missing required fields: endpoint, provider, api_key'
    })
  }

  // 验证 endpoint 格式
  try {
    new URL(body.endpoint)
  } catch {
    throw createError({
      statusCode: 400,
      statusMessage: 'Invalid endpoint URL'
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
