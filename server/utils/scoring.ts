import type { Finding } from '~/types'

export function calculateScore(findings: Finding[], weights: Record<string, number>): number {
  let totalWeight = 0
  let weightedScore = 0

  for (const finding of findings) {
    const weight = weights[finding.metric] || 0.25
    totalWeight += weight

    let score: number
    switch (finding.status) {
      case 'normal': score = 100; break
      case 'warning': score = 50; break
      case 'abnormal': score = 0; break
      default: score = 0
    }

    weightedScore += score * weight
  }

  return Math.round(weightedScore / totalWeight)
}
