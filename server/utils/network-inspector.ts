// server/utils/network-inspector.ts
import type { DimensionResult, Finding, Provider, NetworkInspectorConfig } from '~/types'
import { NETWORK_CONFIGS } from '~/config/providers'
import { calculateScore } from '~/server/utils/scoring'
import dns from 'dns/promises'
import https from 'https'

const NETWORK_WEIGHTS: Record<string, number> = {
  dns_resolution: 0.3,
  tls_certificate: 0.3,
  http_headers: 0.2,
  ip_ownership: 0.2
}

export async function inspectNetwork(
  endpoint: string,
  provider: Provider
): Promise<DimensionResult> {
  const config = NETWORK_CONFIGS[provider]
  const url = new URL(endpoint)

  // Resolve DNS once
  let addresses: string[] = []
  try {
    addresses = await dns.resolve4(url.hostname)
  } catch {
    // DNS failed, both checks will handle this
  }

  // Run all checks in parallel
  const [dnsResult, tlsResult, headerResult, ipResult] = await Promise.all([
    checkDnsResolution(endpoint, config, addresses),
    checkTlsCertificate(endpoint, config),
    checkHttpHeaders(endpoint, config),
    checkIpOwnership(endpoint, config, addresses),
  ])

  const findings = [dnsResult, tlsResult, headerResult, ipResult]
  const score = calculateScore(findings, NETWORK_WEIGHTS)

  return { score, findings }
}

async function checkDnsResolution(
  endpoint: string,
  config: NetworkInspectorConfig,
  addresses: string[]
): Promise<Finding> {
  try {
    if (addresses.length === 0) {
      return {
        metric: 'dns_resolution',
        status: 'abnormal',
        detail: 'DNS resolution failed: no addresses resolved'
      }
    }

    const isOfficial = config.officialIpRanges.length > 0
      ? addresses.some(ip => config.officialIpRanges.some(range => isIpInRange(ip, range)))
      : true // No ranges to check = can't determine

    return {
      metric: 'dns_resolution',
      status: isOfficial ? 'normal' : 'warning',
      detail: `Resolved to: ${addresses.join(', ')}`,
      raw: { addresses, expectedRanges: config.officialIpRanges }
    }
  } catch (error) {
    return {
      metric: 'dns_resolution',
      status: 'abnormal',
      detail: `DNS resolution failed: ${error instanceof Error ? error.message : 'Unknown error'}`
    }
  }
}

async function checkTlsCertificate(
  endpoint: string,
  config: NetworkInspectorConfig
): Promise<Finding> {
  try {
    const url = new URL(endpoint)

    if (url.protocol !== 'https:') {
      return {
        metric: 'tls_certificate',
        status: 'abnormal',
        detail: 'Endpoint does not use HTTPS'
      }
    }

    const certInfo = await getCertificateInfo(url.hostname)

    const isTrusted = config.trustedCAs.some(ca =>
      certInfo.issuer.toLowerCase().includes(ca.toLowerCase())
    )

    return {
      metric: 'tls_certificate',
      status: isTrusted ? 'normal' : 'warning',
      detail: `Issuer: ${certInfo.issuer}, Valid until: ${certInfo.validTo}`,
      raw: certInfo
    }
  } catch (error) {
    return {
      metric: 'tls_certificate',
      status: 'warning',
      detail: `TLS check failed: ${error instanceof Error ? error.message : 'Unknown error'}`
    }
  }
}

async function checkHttpHeaders(
  endpoint: string,
  config: NetworkInspectorConfig
): Promise<Finding> {
  try {
    const response = await fetch(endpoint, {
      method: 'HEAD',
      signal: AbortSignal.timeout(5000)
    })

    const headers = response.headers
    const expectedHeaders = config.expectedHeaders

    if (Object.keys(expectedHeaders).length === 0) {
      return {
        metric: 'http_headers',
        status: 'normal',
        detail: 'No expected headers configured for this provider',
        raw: {}
      }
    }

    const matches: string[] = []
    const mismatches: string[] = []

    for (const [key, expectedValue] of Object.entries(expectedHeaders)) {
      const actualValue = headers.get(key)
      if (actualValue?.toLowerCase().includes(expectedValue.toLowerCase())) {
        matches.push(key)
      } else {
        mismatches.push(key)
      }
    }

    const matchRate = matches.length / Object.keys(expectedHeaders).length

    return {
      metric: 'http_headers',
      status: matchRate >= 0.8 ? 'normal' : matchRate >= 0.5 ? 'warning' : 'abnormal',
      detail: `Header match rate: ${Math.round(matchRate * 100)}%`,
      raw: { matches, mismatches }
    }
  } catch (error) {
    return {
      metric: 'http_headers',
      status: 'warning',
      detail: `Header check failed: ${error instanceof Error ? error.message : 'Unknown error'}`
    }
  }
}

async function checkIpOwnership(
  endpoint: string,
  config: NetworkInspectorConfig,
  addresses: string[]
): Promise<Finding> {
  try {
    if (addresses.length === 0) {
      return {
        metric: 'ip_ownership',
        status: 'warning',
        detail: 'IP check failed: no addresses resolved'
      }
    }

    const isOfficial = config.officialIpRanges.length > 0
      ? addresses.some(ip => config.officialIpRanges.some(range => isIpInRange(ip, range)))
      : true

    const cloudProvider = detectCloudProvider(addresses[0])

    return {
      metric: 'ip_ownership',
      status: isOfficial ? 'normal' : 'warning',
      detail: `IP: ${addresses[0]}, Cloud: ${cloudProvider || 'Unknown'}`,
      raw: { ip: addresses[0], cloudProvider, expectedRanges: config.officialIpRanges }
    }
  } catch (error) {
    return {
      metric: 'ip_ownership',
      status: 'warning',
      detail: `IP check failed: ${error instanceof Error ? error.message : 'Unknown error'}`
    }
  }
}

// Helper: Check if IP is in CIDR range
function isIpInRange(ip: string, cidr: string): boolean {
  const [range, bits] = cidr.split('/')
  const mask = ~(2 ** (32 - parseInt(bits)) - 1)
  const ipNum = ipToNumber(ip)
  const rangeNum = ipToNumber(range)
  return (ipNum & mask) === (rangeNum & mask)
}

function ipToNumber(ip: string): number {
  return ip.split('.').reduce((acc, octet) => (acc << 8) + parseInt(octet), 0) >>> 0
}

// Helper: Get TLS certificate info
async function getCertificateInfo(hostname: string): Promise<{
  issuer: string
  validTo: string
  subject: string
}> {
  return new Promise((resolve, reject) => {
    const options = {
      hostname,
      port: 443,
      method: 'GET',
      rejectUnauthorized: true
    }

    const req = https.request(options, (res) => {
      const cert = (res.socket as import('tls').TLSSocket).getPeerCertificate()
      resolve({
        issuer: String(cert.issuer?.O || 'Unknown'),
        validTo: cert.valid_to || 'Unknown',
        subject: String(cert.subject?.CN || 'Unknown')
      })
    })

    req.on('error', reject)
    req.setTimeout(5000, () => reject(new Error('Timeout')))
    req.end()
  })
}

// Helper: Detect cloud provider from IP
function detectCloudProvider(ip: string): string | null {
  const cloudRanges: Record<string, string[]> = {
    'AWS': ['3.0.0.0/8', '52.0.0.0/8', '54.0.0.0/8'],
    'Azure': ['13.0.0.0/8', '40.0.0.0/8', '52.0.0.0/8'],
    'Google Cloud': ['34.0.0.0/8', '35.0.0.0/8'],
    'Alibaba Cloud': ['47.0.0.0/8', '106.0.0.0/8'],
    'Tencent Cloud': ['162.0.0.0/8', '163.0.0.0/8']
  }

  for (const [provider, ranges] of Object.entries(cloudRanges)) {
    if (ranges.some(range => isIpInRange(ip, range))) {
      return provider
    }
  }

  return null
}
