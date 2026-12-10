/**
 * 为卡片列表提供最短列优先的瀑布流布局，并监听容器尺寸、
 * 卡片高度和子元素变化，在窗口缩放或图片加载后自动重新排列。
 *
 * 默认行为与旧版保持一致：列数来自容器的 `--masonry-columns`，
 * 间距来自计算后的 `column-gap`。调用方可以通过第二个参数覆盖这两项，
 * 例如按容器真实宽度计算列数，避免不同页面互相影响。
 */
import {
  nextTick,
  onBeforeUnmount,
  type Ref,
  watch
} from 'vue'

const DEFAULT_CARD_SELECTOR = '.dynamic-card'
const MEASURING_CLASS = 'masonry-measuring'
const READY_CLASS = 'masonry-ready'

export type MasonryValue = number | ((containerWidth: number) => number)

export interface MasonryLayoutOptions {
  /** 参与瀑布流的直接子元素选择器，默认 `.dynamic-card`。 */
  cardSelector?: string
  /** 固定列数，或按容器宽度计算列数的函数。默认读取 `--masonry-columns`。 */
  columns?: MasonryValue
  /** 固定间距（px），或按容器宽度计算间距的函数。默认读取计算后的 `column-gap`。 */
  gap?: MasonryValue
}

interface MasonryMetrics {
  columns: number
  gap: number
}

export const useMasonryLayout = (
  container: Readonly<Ref<HTMLElement | null>>,
  options: MasonryLayoutOptions = {}
) => {
  const cardSelector = options.cardSelector || DEFAULT_CARD_SELECTOR
  let resizeObserver: ResizeObserver | null = null
  let mutationObserver: MutationObserver | null = null
  let frameId = 0
  let observedElement: HTMLElement | null = null

  const getCards = (element: HTMLElement) => (
    Array.from(element.children).filter(
      (child): child is HTMLElement => (
        child instanceof HTMLElement
        && child.matches(cardSelector)
      )
    )
  )

  const resolveValue = (
    value: MasonryValue | undefined,
    containerWidth: number,
    fallback: number
  ) => {
    if (typeof value === 'number' && Number.isFinite(value)) return value
    if (typeof value === 'function') {
      const resolved = value(containerWidth)
      return Number.isFinite(resolved) ? resolved : fallback
    }
    return fallback
  }

  const readMetrics = (element: HTMLElement): MasonryMetrics => {
    const styles = getComputedStyle(element)
    const width = element.clientWidth
    const cssColumns = Math.floor(Number.parseFloat(
      styles.getPropertyValue('--masonry-columns')
    ) || 1)
    /* --masonry-gap 带单位（如 0.75rem），必须读解析后的 column-gap 才是像素值。 */
    const cssGap = Number.parseFloat(styles.columnGap)
      || Number.parseFloat(styles.getPropertyValue('--masonry-gap'))
      || 0

    return {
      columns: Math.max(1, Math.floor(resolveValue(options.columns, width, cssColumns))),
      gap: Math.max(0, resolveValue(options.gap, width, cssGap))
    }
  }

  /** 清掉一次布局留下的内联尺寸与类名，避免容器被复用后残留旧状态。 */
  const resetElement = (element: HTMLElement | null) => {
    if (!element?.isConnected) return
    element.classList.remove(MEASURING_CLASS, READY_CLASS)
    element.style.removeProperty('height')
    getCards(element).forEach((card) => {
      card.style.removeProperty('width')
      card.style.removeProperty('transform')
    })
  }

  const layout = () => {
    frameId = 0
    const element = container.value
    if (!element?.isConnected) return

    const cards = getCards(element)
    if (!cards.length) {
      element.style.removeProperty('height')
      element.classList.remove(MEASURING_CLASS, READY_CLASS)
      return
    }

    const isFirstLayout = !element.classList.contains(READY_CLASS)
    if (isFirstLayout) element.classList.add(MEASURING_CLASS)

    const { columns, gap } = readMetrics(element)
    const columnWidth = Math.max(
      0,
      (element.clientWidth - gap * (columns - 1)) / columns
    )

    /* 第一趟只写宽度，第二趟再读高度：避免逐张卡片触发多次强制重排。 */
    cards.forEach((card) => {
      card.style.width = `${columnWidth}px`
    })

    const heights = cards.map(card => card.offsetHeight)
    const columnHeights = Array<number>(columns).fill(0)

    cards.forEach((card, index) => {
      let shortestColumn = 0
      for (let column = 1; column < columns; column += 1) {
        if ((columnHeights[column] ?? 0) < (columnHeights[shortestColumn] ?? 0)) {
          shortestColumn = column
        }
      }

      const x = shortestColumn * (columnWidth + gap)
      const y = columnHeights[shortestColumn] ?? 0

      card.style.transform = `translate3d(${x}px, ${y}px, 0)`
      columnHeights[shortestColumn] = y + (heights[index] ?? 0) + gap
    })

    element.style.height = `${Math.max(...columnHeights) - gap}px`

    if (isFirstLayout) {
      element.classList.remove(MEASURING_CLASS)
      element.classList.add(READY_CLASS)
    }
  }

  const scheduleLayout = () => {
    if (frameId) return
    frameId = window.requestAnimationFrame(layout)
  }

  const observeCards = (element: HTMLElement) => {
    if (!resizeObserver) return
    resizeObserver.disconnect()
    resizeObserver.observe(element)
    getCards(element).forEach(card => resizeObserver?.observe(card))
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

    /*
     * 只有容器仍然绑定着新元素时才清理旧元素的内联布局。
     * 切换到列表时 DOM 会在离场动画期间保留，此时清理会让卡片瞬间
     * 掉回 CSS 多列布局，出现闪动。
     */
    if (container.value) resetElement(observedElement)
    observedElement = null
  }

  const connect = async () => {
    disconnect()
    await nextTick()

    if (typeof window === 'undefined') return

    const element = container.value
    if (!element?.isConnected) return

    observedElement = element
    resizeObserver = new ResizeObserver(scheduleLayout)
    observeCards(element)

    mutationObserver = new MutationObserver(() => {
      observeCards(element)
      scheduleLayout()
    })
    mutationObserver.observe(element, { childList: true })
    scheduleLayout()
  }

  watch(container, connect, { flush: 'post', immediate: true })
  onBeforeUnmount(disconnect)

  return {
    /** 内容或字体变化后可以手动请求一次重新排列。 */
    refresh: scheduleLayout,
    /** 立即同步排列（需要读取最终尺寸时使用）。 */
    layout
  }
}
