<!-- components/DetailedReport.vue -->
<script setup lang="ts">
import type { CheckResponse, MetricStatus } from '~/types'

const props = defineProps<{
  result: CheckResponse
}>()

const statusIcons: Record<MetricStatus, string> = {
  normal: '✅',
  warning: '⚠️',
  abnormal: '❌'
}

const statusColors: Record<MetricStatus, string> = {
  normal: 'text-success',
  warning: 'text-warning',
  abnormal: 'text-danger'
}

const dimensions = computed(() => [
  { key: 'feature_analysis', label: '特征分析', data: props.result.details.feature_analysis },
  { key: 'behavior_probing', label: '行为探针', data: props.result.details.behavior_probing },
  { key: 'network_inspection', label: '网络检测', data: props.result.details.network_inspection }
])
</script>

<template>
  <div class="bg-white rounded-lg shadow-md p-6">
    <h3 class="text-lg font-semibold text-gray-900 mb-4">详细报告</h3>

    <div class="space-y-6">
      <div v-for="dim in dimensions" :key="dim.key">
        <div class="flex items-center justify-between mb-3">
          <h4 class="font-medium text-gray-700">{{ dim.label }}</h4>
          <span class="text-sm font-semibold" :class="dim.data.score >= 70 ? 'text-success' : dim.data.score >= 40 ? 'text-warning' : 'text-danger'">
            {{ dim.data.score }}/100
          </span>
        </div>

        <div class="space-y-2">
          <div
            v-for="finding in dim.data.findings"
            :key="finding.metric"
            class="flex items-start space-x-2 text-sm"
          >
            <span class="flex-shrink-0">{{ statusIcons[finding.status] }}</span>
            <div>
              <span class="font-medium text-gray-700">{{ finding.metric }}:</span>
              <span :class="statusColors[finding.status]" class="ml-1">
                {{ finding.detail }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="mt-6 pt-4 border-t border-gray-200">
      <p class="text-xs text-gray-400">{{ result.disclaimer }}</p>
    </div>
  </div>
</template>
