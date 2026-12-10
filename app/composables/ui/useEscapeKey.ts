/**
 * 统一的 Esc 关闭监听。
 *
 * 弹窗此前各自 `window.addEventListener('keydown', ...)` / `removeEventListener`，
 * 这里收敛成一处：传 `isActive` 时按可见状态挂载与卸载，不传则跟随组件生命周期。
 */
export function useEscapeKey(
  handler: (event: KeyboardEvent) => void,
  isActive?: () => boolean
) {
  let listening = false

  const listener = (event: KeyboardEvent) => {
    if (event.key === 'Escape') handler(event)
  }

  const attach = () => {
    if (!import.meta.client || listening) return
    listening = true
    window.addEventListener('keydown', listener)
  }

  const detach = () => {
    if (!import.meta.client || !listening) return
    listening = false
    window.removeEventListener('keydown', listener)
  }

  if (isActive) {
    watch(() => Boolean(isActive()), (active) => {
      if (active) attach()
      else detach()
    })
  } else {
    onMounted(attach)
  }

  onBeforeUnmount(detach)

  return { attach, detach }
}
