// server/api/status.get.ts
export default defineEventHandler(() => {
  return {
    status: 'ok',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  }
})
