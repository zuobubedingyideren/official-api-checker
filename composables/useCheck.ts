// composables/useCheck.ts
import type { CheckRequest, CheckResponse } from '~/types'

interface UseCheckReturn {
  isLoading: Ref<boolean>
  error: Ref<string | null>
  result: Ref<CheckResponse | null>
  check: (request: CheckRequest) => Promise<void>
  reset: () => void
}

export function useCheck(): UseCheckReturn {
  const isLoading = ref(false)
  const error = ref<string | null>(null)
  const result = ref<CheckResponse | null>(null)

  async function check(request: CheckRequest) {
    isLoading.value = true
    error.value = null
    result.value = null

    try {
      const response = await $fetch<CheckResponse>('/api/check', {
        method: 'POST',
        body: request
      })

      result.value = response
    } catch (err: any) {
      error.value = err.data?.statusMessage || err.message || '检测失败，请重试'
    } finally {
      isLoading.value = false
    }
  }

  function reset() {
    error.value = null
    result.value = null
  }

  return {
    isLoading,
    error,
    result,
    check,
    reset
  }
}
