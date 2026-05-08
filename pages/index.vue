<!-- pages/index.vue -->
<script setup lang="ts">
import type { CheckRequest } from '~/types'

const { isLoading, error, result, check, reset } = useCheck()
const showDetailed = ref(false)

async function handleCheck(request: CheckRequest) {
  showDetailed.value = false
  await check(request)
}
</script>

<template>
  <div class="min-h-screen bg-gray-50">
    <AppHeader />

    <main class="max-w-4xl mx-auto px-4 py-8">
      <!-- 检测表单 -->
      <CheckForm @submit="handleCheck" />

      <!-- 加载状态 -->
      <div v-if="isLoading" class="mt-8 text-center">
        <div class="inline-flex items-center space-x-2 text-primary">
          <svg class="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          <span>正在检测中，请稍候...</span>
        </div>
        <p class="text-sm text-gray-500 mt-2">检测可能需要几秒到十几秒</p>
      </div>

      <!-- 错误提示 -->
      <div v-if="error" class="mt-8 bg-red-50 border border-red-200 rounded-md p-4">
        <div class="flex">
          <div class="flex-shrink-0">
            <svg class="h-5 w-5 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div class="ml-3">
            <h3 class="text-sm font-medium text-red-800">检测失败</h3>
            <p class="text-sm text-red-700 mt-1">{{ error }}</p>
          </div>
        </div>
      </div>

      <!-- 检测结果 -->
      <div v-if="result" class="mt-8 space-y-6">
        <ResultCard :result="result" />

        <div class="text-center">
          <button
            @click="showDetailed = !showDetailed"
            class="text-primary hover:text-blue-600 text-sm font-medium"
          >
            {{ showDetailed ? '收起详细报告' : '查看详细报告' }}
          </button>
        </div>

        <DetailedReport v-if="showDetailed" :result="result" />

        <div class="text-center">
          <button
            @click="reset"
            class="text-gray-500 hover:text-gray-700 text-sm"
          >
            重新检测
          </button>
        </div>
      </div>
    </main>

    <!-- Footer -->
    <footer class="max-w-4xl mx-auto px-4 py-8 text-center text-sm text-gray-400">
      <p>检测结果仅供参考，不构成任何保证。用户应自行判断 API 的可信度。</p>
    </footer>
  </div>
</template>
