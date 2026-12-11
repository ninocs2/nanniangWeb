/**
 * 站点地址工具：canonical / hreflang 只接受真实可用的 http(s) 根地址。
 *
 * 这是全站唯一的地址拼接入口，人物志 SEO 与多语言 head 共用，
 * 避免各处分别实现导致 canonical 与 hreflang 指向不同格式。
 */

/** 归一化站点根地址：只保留协议与主机，去掉路径与末尾斜杠。 */
export function normalizeSiteBase(value?: string | null): string {
  const raw = typeof value === 'string' ? value.trim() : ''
  if (!raw) return ''
  try {
    const url = new URL(raw)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return ''
    return `${url.protocol}//${url.host}`
  } catch {
    return ''
  }
}

/** 拼接绝对地址；base 为空时返回空字符串，避免输出相对 canonical。 */
export function absoluteUrl(baseUrl: string, path: string): string {
  if (!baseUrl) return ''
  const cleanPath = path.startsWith('/') ? path : `/${path}`
  return `${baseUrl.replace(/\/+$/, '')}${cleanPath}`
}
