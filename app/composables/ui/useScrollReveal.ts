/**
 * 首页滚动进入动画：整个页面共用一个 IntersectionObserver。
 *
 * - 元素自带 data-reveal，首次进入可视范围后加上 is-revealed 并停止观察；
 * - 只有 JS 可用时才给 <html> 加 nn-reveal-ready，避免无脚本环境整页透明；
 * - 支持异步插入的内容（懒加载动态），通过 MutationObserver 增量扫描；
 * - 减少动态效果或浏览器不支持时直接跳过，内容保持可见。
 */
import type { Ref } from 'vue'

const READY_CLASS = 'nn-reveal-ready'
const REVEALED_CLASS = 'is-revealed'
const SELECTOR = '[data-reveal]'

let sharedObserver: IntersectionObserver | null = null
const observedElements = new WeakSet<Element>()

function getSharedObserver(): IntersectionObserver {
  if (!sharedObserver) {
    sharedObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entry.target.classList.add(REVEALED_CLASS)
        sharedObserver?.unobserve(entry.target)
      }
    }, {
      threshold: 0.12,
      rootMargin: '0px 0px -6% 0px'
    })
  }
  return sharedObserver
}

export function useScrollReveal(root: Ref<HTMLElement | null>) {
  if (!import.meta.client) return

  let mutationObserver: MutationObserver | null = null
  let frame = 0
  const tracked: HTMLElement[] = []

  const scan = () => {
    const node = root.value
    if (!node) return
    for (const element of node.querySelectorAll<HTMLElement>(SELECTOR)) {
      if (element.classList.contains(REVEALED_CLASS) || observedElements.has(element)) continue
      // 已经在视口上方的块（锚点跳转、前进后退）直接显示，避免停留在隐藏状态。
      if (element.getBoundingClientRect().bottom <= 0) {
        element.classList.add(REVEALED_CLASS)
        continue
      }
      observedElements.add(element)
      tracked.push(element)
      getSharedObserver().observe(element)
    }
  }

  const scheduleScan = () => {
    if (frame) return
    frame = requestAnimationFrame(() => {
      frame = 0
      scan()
    })
  }

  onMounted(() => {
    if (typeof IntersectionObserver === 'undefined') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    document.documentElement.classList.add(READY_CLASS)
    scan()
    nextTick(scheduleScan)

    mutationObserver = new MutationObserver(scheduleScan)
    const node = root.value
    if (node) {
      mutationObserver.observe(node, { childList: true, subtree: true })
    }
  })

  onBeforeUnmount(() => {
    mutationObserver?.disconnect()
    mutationObserver = null
    if (frame) cancelAnimationFrame(frame)
    frame = 0
    for (const element of tracked) {
      sharedObserver?.unobserve(element)
      observedElements.delete(element)
    }
    tracked.length = 0
    document.documentElement.classList.remove(READY_CLASS)
  })
}
