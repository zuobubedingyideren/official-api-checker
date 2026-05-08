// server/utils/result-aggregator.ts
import type { DimensionResult, Verdict, Provider, CheckResponse } from '~/types'
import { PROVIDERS } from '~/config/providers'

// 权重配置
const WEIGHTS = {
  feature_analysis: 0.4,
  behavior_probing: 0.4,
  network_inspection: 0.2
}

// 置信度阈值
const CONFIDENCE_THRESHOLDS = {
  official: 70,
  suspicious: 40,
  unofficial: 0
}

export function aggregateResults(
  claimedProvider: Provider,
  featureResult: DimensionResult,
  behaviorResult: DimensionResult,
  networkResult: DimensionResult
): Omit<CheckResponse, 'request_id' | 'timestamp' | 'disclaimer'> {
  // 计算综合置信度
  const confidence = calculateConfidence(featureResult, behaviorResult, networkResult)

  // 判定结果
  const verdict = determineVerdict(confidence)

  // 检测可能的真实提供商
  const likely_provider = detectLikelyProvider(behaviorResult, claimedProvider)

  // 生成摘要
  const summary = generateSummary(verdict, confidence, claimedProvider, likely_provider)

  return {
    claimed_provider: claimedProvider,
    verdict,
    confidence,
    likely_provider,
    summary,
    details: {
      feature_analysis: featureResult,
      behavior_probing: behaviorResult,
      network_inspection: networkResult
    }
  }
}

function calculateConfidence(
  featureResult: DimensionResult,
  behaviorResult: DimensionResult,
  networkResult: DimensionResult
): number {
  const weightedScore =
    featureResult.score * WEIGHTS.feature_analysis +
    behaviorResult.score * WEIGHTS.behavior_probing +
    networkResult.score * WEIGHTS.network_inspection

  return Math.round(weightedScore)
}

function determineVerdict(confidence: number): Verdict {
  if (confidence >= CONFIDENCE_THRESHOLDS.official) {
    return 'official'
  } else if (confidence >= CONFIDENCE_THRESHOLDS.suspicious) {
    return 'suspicious'
  } else {
    return 'unofficial'
  }
}

function detectLikelyProvider(
  behaviorResult: DimensionResult,
  claimedProvider: Provider
): Provider | null {
  // Look through all findings for detectedProvider hints
  for (const finding of behaviorResult.findings) {
    if (finding.raw && typeof finding.raw === 'object') {
      const raw = finding.raw as Record<string, unknown>
      if (raw.detectedProvider && raw.detectedProvider !== claimedProvider) {
        return raw.detectedProvider as Provider
      }
    }
  }

  return null
}

function generateSummary(
  verdict: Verdict,
  confidence: number,
  claimedProvider: Provider,
  likelyProvider: Provider | null
): string {
  const providerName = PROVIDERS[claimedProvider].name

  switch (verdict) {
    case 'official':
      return `检测结果表明该 API 很可能是官方 ${providerName} API，置信度 ${confidence}%`

    case 'suspicious': {
      const suspectInfo = likelyProvider
        ? `，可能是 ${PROVIDERS[likelyProvider].name}`
        : ''
      return `检测到异常指标，该 API 可能不是官方 ${providerName} API${suspectInfo}，置信度 ${confidence}%`
    }

    case 'unofficial': {
      const fakeInfo = likelyProvider
        ? `，实际可能是 ${PROVIDERS[likelyProvider].name}`
        : ''
      return `该 API 很可能不是官方 ${providerName} API${fakeInfo}，置信度 ${confidence}%`
    }
  }
}
