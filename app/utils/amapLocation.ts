export interface ClientAmapLocation {
  province: string
  city: string
  adcode: string
}

interface ClientLocationResponse {
  code?: string | number
  data?: ClientAmapLocation | null
}

interface PublicIpResponse {
  ip?: string
}

const PUBLIC_IP_TTL_MS = 10 * 60 * 1000
let cachedPublicIp = ''
let publicIpExpiresAt = 0
let pendingPublicIp: Promise<string | null> | null = null

async function fetchPublicIp() {
  if (!import.meta.client) return null
  if (cachedPublicIp && Date.now() < publicIpExpiresAt) return cachedPublicIp
  if (pendingPublicIp) return pendingPublicIp

  pendingPublicIp = fetch('https://api.ipify.org?format=json', {
    cache: 'no-store',
    credentials: 'omit',
    headers: { accept: 'application/json' }
  }).then(async (response) => {
    if (!response.ok) throw new Error('Public IP request failed')
    const payload = await response.json() as PublicIpResponse
    const ip = payload.ip?.trim() || ''
    if (!ip) return null
    cachedPublicIp = ip
    publicIpExpiresAt = Date.now() + PUBLIC_IP_TTL_MS
    return ip
  }).catch(() => null).finally(() => {
    pendingPublicIp = null
  })
  return pendingPublicIp
}

export async function fetchClientAmapLocation(signal?: AbortSignal) {
  const load = async (ip?: string) => {
    const url = new URL('/api/system/amap/ip-location', location.origin)
    if (ip) url.searchParams.set('ip', ip)
    const response = await fetch(url, {
      signal,
      cache: 'no-store',
      credentials: 'same-origin',
      headers: { accept: 'application/json' }
    })
    if (!response.ok) throw new Error('AMap location request failed')
    const payload = await response.json() as ClientLocationResponse
    if (!['0', '200'].includes(String(payload.code))) return null
    const data = payload.data
    if (!data?.province && !data?.city && !data?.adcode) return null
    return {
      province: data.province?.trim() || '',
      city: data.city?.trim() || '',
      adcode: data.adcode?.trim() || ''
    }
  }

  const direct = await load()
  if (direct) return direct
  const publicIp = await fetchPublicIp()
  return publicIp ? load(publicIp) : null
}
