// server/api/providers.get.ts
import { PROVIDERS } from '~/config/providers'

export default defineEventHandler(() => {
  return Object.values(PROVIDERS).map(provider => ({
    id: provider.id,
    name: provider.name,
    apiFormat: provider.apiFormat,
    models: provider.models
  }))
})
