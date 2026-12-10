/**
 * 共享的 body 滚动锁。
 *
 * 各弹窗原先各自保存/清空 `document.body.style.overflow`，两层弹窗叠加时
 * 后关闭的一方会把先关闭一方的锁清掉（或反过来把页面永久锁死）。
 * 这里用一个模块级计数器统一管理：第一个锁保存原始值，最后一个锁负责还原。
 *
 * 两种用法：
 * - 传入取值函数（推荐给由 `show/open` 驱动的弹窗）：
 *     useBodyScrollLock(() => props.show)
 * - 不传参，手动 lock/unlock（给在动作里显式开关的组件）：
 *     const bodyScroll = useBodyScrollLock()
 *     bodyScroll.lock() / bodyScroll.unlock()
 */
let lockCount = 0
let savedOverflow = ''

export function useBodyScrollLock(isLocked?: () => boolean) {
  let locked = false

  const lock = () => {
    if (!import.meta.client || locked) return
    locked = true
    lockCount += 1
    if (lockCount === 1) {
      savedOverflow = document.body.style.overflow
      document.body.style.overflow = 'hidden'
    }
  }

  const unlock = () => {
    if (!import.meta.client || !locked) return
    locked = false
    if (lockCount === 0) return
    lockCount -= 1
    if (lockCount === 0) {
      document.body.style.overflow = savedOverflow
      savedOverflow = ''
    }
  }

  if (isLocked) {
    watch(() => Boolean(isLocked()), (active) => {
      if (active) lock()
      else unlock()
    })
  }

  onBeforeUnmount(unlock)

  return { lock, unlock }
}
