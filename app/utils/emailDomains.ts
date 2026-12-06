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

export const registrationEmailHint
  = '仅支持 QQ、Gmail、163/126、Outlook/Hotmail、iCloud 等常见邮箱'

export function isAllowedRegistrationEmail(email: string) {
  const normalized = email.trim().toLowerCase()
  const at = normalized.lastIndexOf('@')
  if (at <= 0 || at === normalized.length - 1) return false
  return ALLOWED_REGISTRATION_EMAIL_DOMAINS.has(normalized.slice(at + 1))
}
