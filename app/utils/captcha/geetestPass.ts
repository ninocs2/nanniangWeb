const CAPTCHA_PASS_COOKIE = 'nanniang.captcha.geetest.pass'

export function useGeetestPassCookie() {
  return useCookie<string | null>(CAPTCHA_PASS_COOKIE, {
    default: () => null,
    path: '/',
    sameSite: 'lax',
    secure: import.meta.env.PROD,
    maxAge: 600
  })
}

export function setGeetestPass(
  cookie: ReturnType<typeof useGeetestPassCookie>,
  passToken: string
) {
  cookie.value = passToken
}

export function clearGeetestPass(
  cookie: ReturnType<typeof useGeetestPassCookie>
) {
  cookie.value = null
}
