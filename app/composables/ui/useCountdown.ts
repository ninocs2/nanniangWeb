/**
 * 秒级倒计时（发送验证码后的重发冷却）。
 *
 * 此前 4 处各自维护 `setInterval` + `clearInterval` + 卸载清理，
 * 这里统一：重复 `start` 会先停掉上一个计时器，卸载时自动清理。
 */
export function useCountdown() {
  const remaining = ref(0)
  let timer: number | undefined

  const stop = () => {
    if (timer === undefined) return
    window.clearInterval(timer)
    timer = undefined
  }

  const start = (seconds: number) => {
    stop()
    remaining.value = Math.max(0, seconds)
    if (remaining.value === 0) return
    timer = window.setInterval(() => {
      remaining.value = Math.max(0, remaining.value - 1)
      if (remaining.value === 0) stop()
    }, 1000)
  }

  onUnmounted(stop)

  return { remaining, start, stop }
}
