/**
 * 为动态卡片提供最短列优先的瀑布流布局，并监听容器尺寸、
 * 卡片高度和子元素变化，在窗口缩放或图片加载后自动重新排列。
 */
import {
  nextTick,
  onBeforeUnmount,
  type Ref,
  watch
} from 'vue'

const CARD_SELECTOR = '.dynamic-card'

export const useMasonryLayout = (
  container: Readonly<Ref<HTMLElement | null>>
) => {
  let resizeObserver: ResizeObserver | null = null
  let mutationObserver: MutationObserver | null = null
  let frameId = 0

  const getCards = (element: HTMLElement) => (
    Array.from(element.children).filter(
      (child): child is HTMLElement => (
        child instanceof HTMLElement
        && child.matches(CARD_SELECTOR)
      )
    )
  )

  const observeCards = (element: HTMLElement) => {
    if (!resizeObserver) return

    resizeObserver.disconnect()
    resizeObserver.observe(element)
    getCards(element).forEach(card => resizeObserver?.observe(card))
  }

  const layout = () => {
    frameId = 0
    const element = container.value
    if (!element?.isConnected) return

    const cards = getCards(element)
    if (!cards.length) {
      element.style.removeProperty('height')
      element.classList.remove('masonry-measuring', 'masonry-ready')
      return
    }

    const isFirstLayout = !element.classList.contains('masonry-ready')
    if (isFirstLayout) {
      element.classList.add('masonry-measuring')
    }

    const styles = getComputedStyle(element)
    const columns = Math.max(
      1,
      Math.floor(Number.parseFloat(
        styles.getPropertyValue('--masonry-columns')
      ) || 1)
    )
    /* --masonry-gap 带单位（如 0.75rem），必须读解析后的 column-gap 才是像素值。 */
    const gap = Number.parseFloat(styles.columnGap)
      || Number.parseFloat(styles.getPropertyValue('--masonry-gap'))
      || 0
    const columnWidth = Math.max(
      0,
      (element.clientWidth - gap * (columns - 1)) / columns
    )
    const columnHeights = Array<number>(columns).fill(0)

    cards.forEach((card) => {
      const shortestColumn = columnHeights.indexOf(
        Math.min(...columnHeights)
      )
      const x = shortestColumn * (columnWidth + gap)
      const y = columnHeights[shortestColumn] ?? 0

      card.style.width = `${columnWidth}px`
      card.style.transform = `translate3d(${x}px, ${y}px, 0)`
      columnHeights[shortestColumn] = y + card.offsetHeight + gap
    })

    element.style.height = `${Math.max(...columnHeights) - gap}px`

    if (isFirstLayout) {
      element.classList.remove('masonry-measuring')
      element.classList.add('masonry-ready')
    }
  }

  const scheduleLayout = () => {
    if (frameId) return
    frameId = window.requestAnimationFrame(layout)
  }

  const disconnect = () => {
    resizeObserver?.disconnect()
    mutationObserver?.disconnect()
    resizeObserver = null
    mutationObserver = null

    if (frameId) {
      window.cancelAnimationFrame(frameId)
      frameId = 0
    }
  }

  const connect = async () => {
    disconnect()
    await nextTick()

    const element = container.value
    if (!element) return

    resizeObserver = new ResizeObserver(scheduleLayout)
    resizeObserver.observe(element)
    getCards(element).forEach(card => resizeObserver?.observe(card))

    mutationObserver = new MutationObserver(() => {
      observeCards(element)
      scheduleLayout()
    })
    mutationObserver.observe(element, { childList: true })
    scheduleLayout()
  }

  watch(container, connect, { flush: 'post' })
  onBeforeUnmount(disconnect)
}
