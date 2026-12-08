/**
 * OAuth 返回地址安全工具。
 *
 * 该文件同时被浏览器端和 Nitro 服务端引用，因此不能依赖 window、document
 * 或服务端事件对象等只存在于单一运行环境的 API。
 */
export const DEFAULT_AUTH_RETURN_TO = '/dynamics'

/** 使用固定本站域名解析相对路径，用于识别外部重定向目标。 */
const INTERNAL_ORIGIN = 'https://nanniang.internal'

/** 防止异常超长参数进入 URL 解析和后续日志。 */
const MAX_RETURN_TO_LENGTH = 2048

const INTERNAL_BASE = new URL(INTERNAL_ORIGIN)

/** 兼容 query 参数在运行时可能是数组的情况，只取第一个字符串。 */
function firstString(value: unknown) {
  const current = Array.isArray(value) ? value[0] : value
  return typeof current === 'string' ? current.trim() : ''
}

/**
 * 拒绝反斜杠和控制字符。
 *
 * 部分浏览器会把 `/\evil.example` 解释为协议相对地址；换行、制表符和
 * 空字节也可能被用于绕过简单的字符串检查。
 */
function hasUnsafeCharacter(value: string) {
  return value.includes('\\') || Array.from(value).some((character) => {
    const code = character.charCodeAt(0)
    return code < 0x20 || code === 0x7F
  })
}

/**
 * 只接受本站相对路径，不接受绝对 URL、协议相对 URL、反斜杠或编码分隔符。
 * 返回 null 表示参数缺失或不可信，调用方必须使用自己的默认页面。
 *
 * 服务端必须再次调用此函数，不能信任客户端已经校验过的 return_to。
 */
export function sanitizeReturnTo(value: unknown): string | null {
  const raw = firstString(value)
  if (!raw
    || raw.length > MAX_RETURN_TO_LENGTH
    || !raw.startsWith('/')
    || raw.startsWith('//')
    || hasUnsafeCharacter(raw)) {
    return null
  }

  const pathPart = raw.split(/[?#]/, 1)[0] || ''

  // 在 URL 解析前拦截可能被解释为路径分隔符的危险编码序列。
  if (/%2f|%5c|%00|%09|%0a|%0b|%0c|%0d|%7f/i.test(pathPart)) return null

  let target: URL
  try {
    // 通过固定 origin 解析，可以规范化路径并识别协议相对地址绕过。
    target = new URL(raw, INTERNAL_BASE)
  } catch {
    return null
  }

  // 登录页自身不能作为返回目标，否则可能产生重复登录跳转。
  if (target.origin !== INTERNAL_ORIGIN
    || target.username
    || target.password
    || target.pathname.toLowerCase() === '/taffy'
    || !target.pathname.startsWith('/')
    || target.pathname.startsWith('//')) {
    return null
  }

  return `${target.pathname}${target.search}${target.hash}`
}

/**
 * 返回安全的站内地址；参数和 fallback 都不可信时使用统一默认页面。
 *
 * fallback 仍会经过一次安全校验，避免调用方传入外部地址绕过限制。
 */
export function safeReturnTo(
  value: unknown,
  fallback: string = DEFAULT_AUTH_RETURN_TO
) {
  return sanitizeReturnTo(value)
    ?? sanitizeReturnTo(fallback)
    ?? DEFAULT_AUTH_RETURN_TO
}
