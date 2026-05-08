// tests/network-inspector.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { inspectNetwork } from '~/server/utils/network-inspector'

// Mock dns/promises
vi.mock('dns/promises', () => ({
  default: {
    resolve4: vi.fn()
  }
}))

// Mock https
vi.mock('https', () => ({
  default: {
    request: vi.fn()
  }
}))

describe('Network Inspector', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('should return normal score for official API with correct DNS', async () => {
    // Mock DNS resolution to return an IP in the expected range
    const dns = await import('dns/promises')
    vi.mocked(dns.default.resolve4).mockResolvedValue(['104.18.0.1'])

    // Mock fetch for HTTP headers
    const mockFetch = vi.fn().mockResolvedValue({
      headers: new Headers({ server: 'cloudflare' })
    })
    vi.stubGlobal('fetch', mockFetch)

    // Mock https.request for TLS
    const https = await import('https')
    const mockReq = {
      on: vi.fn(),
      setTimeout: vi.fn(),
      end: vi.fn()
    }
    vi.mocked(https.default.request).mockImplementation((options: any, callback: any) => {
      // Simulate a response with certificate info
      const mockSocket = {
        getPeerCertificate: () => ({
          issuer: { O: 'DigiCert Inc' },
          valid_to: 'Dec 31 23:59:59 2027 GMT',
          subject: { CN: 'api.openai.com' }
        })
      }
      const mockRes = { socket: mockSocket }
      setTimeout(() => callback(mockRes), 0)
      return mockReq as any
    })

    const result = await inspectNetwork(
      'https://api.openai.com/v1/chat/completions',
      'openai'
    )

    expect(result.score).toBeGreaterThanOrEqual(50)
    expect(result.findings).toHaveLength(4)
  })

  it('should detect non-HTTPS endpoint', async () => {
    const result = await inspectNetwork(
      'http://api.example.com/v1/chat/completions',
      'openai'
    )

    const tlsFinding = result.findings.find(f => f.metric === 'tls_certificate')
    expect(tlsFinding?.status).toBe('abnormal')
  })

  it('should handle DNS resolution failure', async () => {
    const dns = await import('dns/promises')
    vi.mocked(dns.default.resolve4).mockRejectedValue(new Error('ENOTFOUND'))

    const result = await inspectNetwork(
      'https://nonexistent.example.com/v1/chat/completions',
      'openai'
    )

    const dnsFinding = result.findings.find(f => f.metric === 'dns_resolution')
    expect(dnsFinding?.status).toBe('abnormal')
  })
})
