/* eslint-disable @typescript-eslint/no-explicit-any */
import { gcj02ToWgs84 } from './geo'

declare global {
  interface Window {
    AMap?: any
    _AMapSecurityConfig?: { securityJsCode?: string }
  }
}

export type AmapDistrictLevel = 'country' | 'province' | 'city' | 'district'

export interface AmapRegionBoundary {
  level: Exclude<AmapDistrictLevel, 'country'>
  name: string
  adcode: string
  polygons: Array<Array<[number, number]>>
}

export interface AmapDistrictOption {
  name: string
  adcode: string
  level: Exclude<AmapDistrictLevel, 'country'>
}

export interface AmapAdministrativeLocation {
  country: string
  province: string
  city: string
  district: string
  formattedAddress: string
}

let amapPromise: Promise<any> | null = null

export function loadAmap(amapKey: string, securityCode = ''): Promise<any> {
  if (window.AMap) return Promise.resolve(window.AMap)
  if (!amapKey) return Promise.reject(new Error('NO_KEY'))
  if (!amapPromise) {
    amapPromise = new Promise((resolve, reject) => {
      if (securityCode) {
        window._AMapSecurityConfig = { securityJsCode: securityCode }
      }
      const script = document.createElement('script')
      script.src = `https://webapi.amap.com/maps?v=2.0&key=${encodeURIComponent(amapKey)}`
      script.async = true
      script.onload = () => {
        if (window.AMap) resolve(window.AMap)
        else reject(new Error('AMAP_MISSING'))
      }
      script.onerror = () => reject(new Error('AMAP_SCRIPT'))
      document.head.appendChild(script)
    })
  }
  return amapPromise
}

function text(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function coordinate(value: any): [number, number] | null {
  const longitude = Number(value?.getLng?.() ?? value?.lng ?? value?.[0])
  const latitude = Number(value?.getLat?.() ?? value?.lat ?? value?.[1])
  if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) return null
  return [longitude, latitude]
}

function addressText(value: any): string {
  if (Array.isArray(value)) return value.length ? text(value[0]) : ''
  return text(value)
}

export async function resolveAmapAdministrativeLocation(
  amapKey: string,
  securityCode: string,
  longitude: number,
  latitude: number
): Promise<AmapAdministrativeLocation> {
  await loadAmap(amapKey, securityCode)
  const [gcjLongitude, gcjLatitude] = wgs84ToGcj02(longitude, latitude)
  return new Promise((resolve) => {
    window.AMap.plugin(['AMap.Geocoder'], () => {
      try {
        const geocoder = new window.AMap.Geocoder({ extensions: 'base' })
        geocoder.getAddress([gcjLongitude, gcjLatitude], (status: string, result: any) => {
          if (status !== 'complete') {
            resolve({ country: '', province: '', city: '', district: '', formattedAddress: '' })
            return
          }
          const component = result?.regeocode?.addressComponent ?? {}
          resolve({
            country: addressText(component.country),
            province: addressText(component.province),
            city: addressText(component.city),
            district: addressText(component.district),
            formattedAddress: addressText(result?.regeocode?.formattedAddress)
          })
        })
      } catch {
        resolve({ country: '', province: '', city: '', district: '', formattedAddress: '' })
      }
    })
  })
}

export async function resolveAmapRegionBoundary(
  amapKey: string,
  securityCode: string,
  keyword: string,
  level: Exclude<AmapDistrictLevel, 'country'>
): Promise<AmapRegionBoundary | null> {
  await loadAmap(amapKey, securityCode)
  return new Promise((resolve) => {
    window.AMap.plugin(['AMap.DistrictSearch'], () => {
      try {
        const search = new window.AMap.DistrictSearch({
          level,
          subdistrict: 0,
          extensions: 'all'
        })
        search.search(keyword, (status: string, result: any) => {
          if (status !== 'complete') {
            resolve(null)
            return
          }
          const district = result?.districtList?.[0]
          const boundaries = district?.boundaries
          if (!district || !Array.isArray(boundaries)) {
            resolve(null)
            return
          }
          const polygons = boundaries
            .map((boundary: any[]) => boundary
              .map(coordinate)
              .filter((point: [number, number] | null): point is [number, number] => Boolean(point))
              .map(([longitude, latitude]: [number, number]) => gcj02ToWgs84(longitude, latitude)))
            .filter((polygon: Array<[number, number]>) => polygon.length >= 3)
          resolve(polygons.length
            ? {
                level,
                name: text(district.name),
                adcode: text(district.adcode),
                polygons
              }
            : null)
        })
      } catch {
        resolve(null)
      }
    })
  })
}

export async function searchAmapSubdistricts(
  amapKey: string,
  securityCode: string,
  keyword: string,
  level: AmapDistrictLevel
): Promise<AmapDistrictOption[]> {
  await loadAmap(amapKey, securityCode)
  return new Promise((resolve) => {
    window.AMap.plugin(['AMap.DistrictSearch'], () => {
      try {
        const search = new window.AMap.DistrictSearch({
          level,
          subdistrict: 1,
          extensions: 'base'
        })
        search.search(keyword, (status: string, result: any) => {
          if (status !== 'complete') {
            resolve([])
            return
          }
          const parent = result?.districtList?.[0]
          const children = Array.isArray(parent?.districtList)
            ? parent.districtList
            : []
          resolve(children.flatMap((district: any) => {
            const name = text(district?.name)
            const adcode = text(district?.adcode)
            const childLevel = text(district?.level)
            if (!name || !adcode
              || !['province', 'city', 'district'].includes(childLevel)) {
              return []
            }
            return [{
              name,
              adcode,
              level: childLevel as AmapDistrictOption['level']
            }]
          }))
        })
      } catch {
        resolve([])
      }
    })
  })
}
