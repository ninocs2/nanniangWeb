import { describe, expect, it } from 'vitest'
import {
  DEFAULT_AUTH_RETURN_TO,
  safeReturnTo,
  sanitizeReturnTo
} from './safeRedirect'

/**
 * 验证前后端共用的开放重定向防护规则，避免两端行为逐渐不一致。
 */
describe('sanitizeReturnTo', () => {
  // 正常站内路径必须保留 query 和 hash，登录后才能恢复原页面状态。
  it('accepts internal app paths', () => {
    expect(sanitizeReturnTo('/dynamics')).toBe('/dynamics')
    expect(sanitizeReturnTo('/notifications?filter=COMMENT#latest'))
      .toBe('/notifications?filter=COMMENT#latest')
    expect(sanitizeReturnTo('/settings/account')).toBe('/settings/account')
  })

  it.each([
    // 绝对 URL、协议相对 URL、反斜杠和编码分隔符等绕过形式。
    'https://evil.example',
    '//evil.example/path',
    '///evil.example/path',
    '/\\evil.example',
    '/%2f%2fevil.example',
    '/%5cevil.example',
    '/%00evil.example',
    '/%09/evil.example',
    '/%2e%2e//evil.example',
    'javascript:alert(1)',
    'dynamics',
    // 登录页自身不作为回跳目标，防止重复登录流程。
    '/taffy?return_to=/dynamics'
  ])('rejects unsafe target %s', (value) => {
    expect(sanitizeReturnTo(value)).toBeNull()
  })

  // fallback 同样要经过校验，不能成为绕过安全限制的第二个入口。
  it('uses the configured fallback for unsafe values', () => {
    expect(safeReturnTo('https://evil.example')).toBe(DEFAULT_AUTH_RETURN_TO)
    expect(safeReturnTo(undefined, '/')).toBe('/')
    expect(safeReturnTo(undefined, 'https://evil.example')).toBe(DEFAULT_AUTH_RETURN_TO)
  })
})
