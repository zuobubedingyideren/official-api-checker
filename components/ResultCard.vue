<!-- components/ResultCard.vue -->
<script setup lang="ts">
import type { CheckResponse, Verdict } from '~/types'

const props = defineProps<{
  result: CheckResponse
}>()

const verdictConfig: Record<Verdict, { icon: string; color: string; label: string }> = {
  official: {
    icon: '✅',
    color: 'text-success',
    label: '官方 API'
  },
  suspicious: {
    icon: '⚠️',
    color: 'text-warning',
    label: '疑似非官方'
  },
  unofficial: {
    icon: '❌',
    color: 'text-danger',
    label: '非官方 API'
  }
}

const config = computed(() => verdictConfig[props.result.verdict])
const confidenceColor = computed(() => {
  if (props.result.confidence >= 70) return 'bg-success'
  if (props.result.confidence >= 40) return 'bg-warning'
  return 'bg-danger'
})
</script>

<template>
  <div class="bg-white rounded-lg shadow-md p-6">
    <div class="text-center mb-6">
      <div class="text-4xl mb-2">{{ config.icon }}</div>
      <h3 :class="['text-2xl font-bold', config.color]">
        {{ config.label }}
      </h3>
      <p class="text-gray-600 mt-2">{{ result.summary }}</p>
    </div>

    <div class="mb-6">
      <div class="flex justify-between text-sm text-gray-600 mb-1">
        <span>置信度</span>
        <span>{{ result.confidence }}%</span>
      </div>
      <div class="w-full bg-gray-200 rounded-full h-3">
        <div
          :class="[confidenceColor, 'h-3 rounded-full transition-all duration-500']"
          :style="{ width: `${result.confidence}%` }"
        />
      </div>
    </div>

    <div v-if="result.likely_provider" class="bg-gray-50 rounded-md p-4 mb-4">
      <p class="text-sm text-gray-600">
        <span class="font-medium">实际可能是：</span>
        {{ result.likely_provider }}
      </p>
    </div>

    <div class="text-xs text-gray-400 text-center">
      <p>Request ID: {{ result.request_id }}</p>
      <p>{{ new Date(result.timestamp).toLocaleString() }}</p>
    </div>
  </div>
</template>
