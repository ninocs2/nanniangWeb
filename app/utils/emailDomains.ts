const ALLOWED_REGISTRATION_EMAIL_DOMAINS = new Set([
  'qq.com',
  'vip.qq.com',
  'foxmail.com',
  'gmail.com',
  'googlemail.com',
  '163.com',
  'vip.163.com',
  '126.com',
  'yeah.net',
  '188.com',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'msn.com',
  'outlook.cn',
  'live.cn',
  'icloud.com',
  'me.com',
  'mac.com'
])

/**
 * 注册邮箱限制说明的 i18n 键，文案在各语言 `auth.json` 的 `register.emailHint` 里。
 * 调用方用 `t(registrationEmailHintKey)` 渲染，语言切换时文案随之更新。
 */
export const registrationEmailHintKey = 'auth.register.emailHint'

export function isAllowedRegistrationEmail(email: string) {
  const normalized = email.trim().toLowerCase()
  const at = normalized.lastIndexOf('@')
  if (at <= 0 || at === normalized.length - 1) return false
  return ALLOWED_REGISTRATION_EMAIL_DOMAINS.has(normalized.slice(at + 1))
}
