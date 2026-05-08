// types/index.ts

// 支持的提供商
export type Provider = 'openai' | 'claude' | 'wenxin' | 'tongyi' | 'deepseek' | 'glm'

// 检测状态
export type MetricStatus = 'normal' | 'warning' | 'abnormal'

// 判定结果
export type Verdict = 'official' | 'suspicious' | 'unofficial'

// 检测项发现
export interface Finding {
  metric: string
  status: MetricStatus
  detail: string
  raw?: unknown
}

// 维度检测结果
export interface DimensionResult {
  score: number
  findings: Finding[]
}

// 检测响应
export interface CheckResponse {
  request_id: string
  timestamp: string
  claimed_provider: Provider
  verdict: Verdict
  confidence: number
  likely_provider: Provider | null
  summary: string
  details: {
    feature_analysis: DimensionResult
    behavior_probing: DimensionResult
    network_inspection: DimensionResult
  }
  disclaimer: string
}

// 检测请求
export interface CheckRequest {
  endpoint: string
  provider: Provider
  api_key: string
  // TODO: Implement timeout propagation to network calls, or remove if unused
  options?: {
    detailed?: boolean
    timeout?: number
  }
}

// 提供商信息
export interface ProviderInfo {
  id: Provider
  name: string
  apiFormat: 'openai' | 'anthropic' | 'custom'
  baseUrl: string
  models: string[]
}

// 特征分析器配置
export interface FeatureAnalyzerConfig {
  probeModel: string
  tokenSamplePrompt: string
  expectedTokenRange: { min: number; max: number }
  responseTimeThreshold: number
  rateLimitHeaders: string[]
}

// 行为探针器配置
export interface BehaviorProberConfig {
  identityPrompts: string[]
  capabilityTests: string[]
  stylePrompts: string[]
}

// 网络检测器配置
export interface NetworkInspectorConfig {
  officialIpRanges: string[]
  expectedHeaders: Record<string, string>
  trustedCAs: string[]
}
