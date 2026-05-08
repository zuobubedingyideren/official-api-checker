<!-- components/CheckForm.vue -->
<script setup lang="ts">
import type { Provider, CheckRequest } from '~/types'

const emit = defineEmits<{
  submit: [request: CheckRequest]
}>()

const providers: { id: Provider; name: string }[] = [
  { id: 'openai', name: 'OpenAI (GPT)' },
  { id: 'claude', name: 'Anthropic Claude' },
  { id: 'wenxin', name: '文心一言' },
  { id: 'tongyi', name: '通义千问' },
  { id: 'deepseek', name: 'DeepSeek' },
  { id: 'glm', name: '智谱 GLM' }
]

const form = reactive<CheckRequest>({
  endpoint: '',
  provider: 'openai',
  api_key: '',
  options: {
    detailed: true,
    timeout: 30000
  }
})

const isValid = computed(() => {
  return form.endpoint && form.api_key && form.provider
})

function handleSubmit() {
  if (!isValid.value) return
  emit('submit', { ...form })
}
</script>

<template>
  <div class="bg-white rounded-lg shadow-md p-6">
    <h2 class="text-lg font-semibold text-gray-900 mb-4">API 检测</h2>

    <form @submit.prevent="handleSubmit" class="space-y-4">
      <div>
        <label class="block text-sm font-medium text-gray-700 mb-1">
          API Endpoint
        </label>
        <input
          v-model="form.endpoint"
          type="url"
          placeholder="https://api.example.com/v1/chat/completions"
          class="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
          required
        />
      </div>

      <div>
        <label class="block text-sm font-medium text-gray-700 mb-1">
          声称的模型提供商
        </label>
        <select
          v-model="form.provider"
          class="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
        >
          <option v-for="p in providers" :key="p.id" :value="p.id">
            {{ p.name }}
          </option>
        </select>
      </div>

      <div>
        <label class="block text-sm font-medium text-gray-700 mb-1">
          API Key
        </label>
        <input
          v-model="form.api_key"
          type="password"
          placeholder="sk-..."
          class="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
          required
        />
        <p class="mt-1 text-xs text-gray-500">
          API Key 仅用于检测，不会被存储
        </p>
      </div>

      <button
        type="submit"
        :disabled="!isValid"
        class="w-full py-2 px-4 bg-primary text-white rounded-md hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        开始检测
      </button>
    </form>
  </div>
</template>
