/**
 * 让文本域在移动端根据输入内容自动增高，
 * 在桌面端恢复默认高度，并在组件卸载时移除媒体查询监听。
 */
import type { Ref } from 'vue'

export const useMobileAutoGrowTextarea = (
  textarea: Ref<HTMLTextAreaElement | null>,
  value: () => string
) => {
  let mediaQuery: MediaQueryList | null = null

  const resize = () => {
    if (!import.meta.client || !textarea.value) return
    if (!mediaQuery?.matches) {
      textarea.value.style.removeProperty('height')
      return
    }
    textarea.value.style.height = 'auto'
    textarea.value.style.height = `${textarea.value.scrollHeight}px`
  }

  watch(value, () => {
    void nextTick(resize)
  })

  onMounted(() => {
    mediaQuery = window.matchMedia('(max-width: 720px)')
    mediaQuery.addEventListener('change', resize)
    void nextTick(resize)
  })

  onBeforeUnmount(() => {
    mediaQuery?.removeEventListener('change', resize)
  })

  return resize
}
