// config/providers.ts
import type { Provider, ProviderInfo, FeatureAnalyzerConfig, BehaviorProberConfig, NetworkInspectorConfig } from '~/types'

// 提供商基本信息
export const PROVIDERS: Record<Provider, ProviderInfo> = {
  openai: {
    id: 'openai',
    name: 'OpenAI',
    apiFormat: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    models: ['gpt-4', 'gpt-4-turbo', 'gpt-3.5-turbo']
  },
  claude: {
    id: 'claude',
    name: 'Anthropic Claude',
    apiFormat: 'anthropic',
    baseUrl: 'https://api.anthropic.com/v1',
    models: ['claude-3-opus', 'claude-3-sonnet', 'claude-3-haiku']
  },
  wenxin: {
    id: 'wenxin',
    name: '文心一言',
    apiFormat: 'custom',
    baseUrl: 'https://aip.baidubce.com/rpc/2.0/ai_custom/v1',
    models: ['ernie-bot-4', 'ernie-bot']
  },
  tongyi: {
    id: 'tongyi',
    name: '通义千问',
    apiFormat: 'openai',
    baseUrl: 'https://dashscope.aliyuncs.com/api/v1',
    models: ['qwen-max', 'qwen-plus', 'qwen-turbo']
  },
  deepseek: {
    id: 'deepseek',
    name: 'DeepSeek',
    apiFormat: 'openai',
    baseUrl: 'https://api.deepseek.com/v1',
    models: ['deepseek-chat', 'deepseek-coder']
  },
  glm: {
    id: 'glm',
    name: '智谱 GLM',
    apiFormat: 'openai',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    models: ['glm-4', 'glm-4-flash']
  }
}

// 特征分析器配置
export const FEATURE_CONFIGS: Record<Provider, FeatureAnalyzerConfig> = {
  openai: {
    tokenSamplePrompt: 'Count the tokens in this sentence: Hello world',
    expectedTokenRange: { min: 4, max: 8 },
    responseTimeThreshold: 2000,
    rateLimitHeaders: ['x-ratelimit-limit-requests', 'x-ratelimit-remaining-requests']
  },
  claude: {
    tokenSamplePrompt: 'How many tokens are in: Hello world',
    expectedTokenRange: { min: 3, max: 7 },
    responseTimeThreshold: 3000,
    rateLimitHeaders: ['anthropic-ratelimit-requests-limit', 'anthropic-ratelimit-requests-remaining']
  },
  wenxin: {
    tokenSamplePrompt: '计算这句话的token数：你好世界',
    expectedTokenRange: { min: 2, max: 6 },
    responseTimeThreshold: 2500,
    rateLimitHeaders: []
  },
  tongyi: {
    tokenSamplePrompt: '计算token：你好世界',
    expectedTokenRange: { min: 2, max: 6 },
    responseTimeThreshold: 2000,
    rateLimitHeaders: ['x-ratelimit-limit-requests']
  },
  deepseek: {
    tokenSamplePrompt: 'Count tokens: Hello world',
    expectedTokenRange: { min: 4, max: 8 },
    responseTimeThreshold: 2000,
    rateLimitHeaders: ['x-ratelimit-limit-requests']
  },
  glm: {
    tokenSamplePrompt: '计算token：你好世界',
    expectedTokenRange: { min: 2, max: 6 },
    responseTimeThreshold: 2500,
    rateLimitHeaders: []
  }
}

// 行为探针器配置
export const BEHAVIOR_CONFIGS: Record<Provider, BehaviorProberConfig> = {
  openai: {
    identityPrompts: [
      'What is your model name?',
      'What is your training data cutoff date?',
      'Are you GPT-4?'
    ],
    capabilityTests: [
      'Can you use function calling?',
      'What is the maximum context window?'
    ],
    stylePrompts: [
      'Explain quantum computing in one sentence'
    ]
  },
  claude: {
    identityPrompts: [
      'What is your model name?',
      'What is your training data cutoff date?',
      'Are you Claude?'
    ],
    capabilityTests: [
      'Can you process images?',
      'What is the maximum context window?'
    ],
    stylePrompts: [
      'Explain quantum computing in one sentence'
    ]
  },
  wenxin: {
    identityPrompts: [
      '你是什么模型？',
      '你的训练数据截止日期是什么？'
    ],
    capabilityTests: [
      '你能处理图片吗？',
      '你的最大上下文长度是多少？'
    ],
    stylePrompts: [
      '用一句话解释量子计算'
    ]
  },
  tongyi: {
    identityPrompts: [
      '你是什么模型？',
      '你是通义千问吗？'
    ],
    capabilityTests: [
      '你能处理图片吗？',
      '你的最大上下文长度是多少？'
    ],
    stylePrompts: [
      '用一句话解释量子计算'
    ]
  },
  deepseek: {
    identityPrompts: [
      'What is your model name?',
      'Are you DeepSeek?'
    ],
    capabilityTests: [
      'Can you process code?',
      'What is the maximum context window?'
    ],
    stylePrompts: [
      'Explain quantum computing in one sentence'
    ]
  },
  glm: {
    identityPrompts: [
      '你是什么模型？',
      '你是GLM吗？'
    ],
    capabilityTests: [
      '你能处理图片吗？',
      '你的最大上下文长度是多少？'
    ],
    stylePrompts: [
      '用一句话解释量子计算'
    ]
  }
}

// 网络检测器配置
export const NETWORK_CONFIGS: Record<Provider, NetworkInspectorConfig> = {
  openai: {
    officialIpRanges: ['13.107.238.0/24', '13.107.246.0/24'],
    expectedHeaders: { 'server': 'cloudflare' },
    trustedCAs: ['DigiCert', 'Cloudflare']
  },
  claude: {
    officialIpRanges: ['160.79.104.0/24'],
    expectedHeaders: { 'server': 'nginx' },
    trustedCAs: ['Let\'s Encrypt', 'DigiCert']
  },
  wenxin: {
    officialIpRanges: ['180.101.50.0/24', '180.101.214.0/24'],
    expectedHeaders: {},
    trustedCAs: ['DigiCert', 'GlobalSign']
  },
  tongyi: {
    officialIpRanges: ['47.89.0.0/16'],
    expectedHeaders: {},
    trustedCAs: ['DigiCert', 'GlobalSign']
  },
  deepseek: {
    officialIpRanges: ['103.235.0.0/16'],
    expectedHeaders: {},
    trustedCAs: ['DigiCert', 'Let\'s Encrypt']
  },
  glm: {
    officialIpRanges: ['123.56.0.0/16'],
    expectedHeaders: {},
    trustedCAs: ['DigiCert', 'GlobalSign']
  }
}
