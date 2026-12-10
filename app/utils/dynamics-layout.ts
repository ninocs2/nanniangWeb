/**
 * 动态广场瀑布流的列数与间距策略。
 *
 * 列数只由动态容器的真实宽度决定，而不是浏览器窗口宽度：
 * 站点在宽屏下带有 260px 侧边栏，同一窗口宽度下容器宽度可能相差很多。
 * 目标是卡片宽度落在 300～340px，最多 5 列，最小不低于 260px。
 */

export const DYNAMIC_GRID_MAX_COLUMNS = 5

/** 卡片的目标宽度：按这个宽度估算初始列数。 */
export const DYNAMIC_GRID_TARGET_CARD_WIDTH = 320

/** 卡片最大宽度：超过这个值就优先增加列数，而不是把卡片拉宽。 */
export const DYNAMIC_GRID_MAX_CARD_WIDTH = 360

/** 桌面与平板的卡片最小宽度。 */
export const DYNAMIC_GRID_MIN_CARD_WIDTH = 260

/**
 * 手机两列时的最小宽度。560px 设备宽度下容器约 528px，
 * 两列各 256px，再窄就退回单列，避免正文被挤到无法阅读。
 */
export const DYNAMIC_GRID_COMPACT_MIN_CARD_WIDTH = 255

export function resolveDynamicGridGap(containerWidth: number): number {
  if (!Number.isFinite(containerWidth) || containerWidth <= 0) return 18
  if (containerWidth < 560) return 12
  if (containerWidth < 900) return 16
  return 18
}

export function resolveDynamicGridColumns(containerWidth: number): number {
  if (!Number.isFinite(containerWidth) || containerWidth <= 0) return 1

  const gap = resolveDynamicGridGap(containerWidth)
  const cardWidth = (columns: number) => (
    (containerWidth - gap * (columns - 1)) / columns
  )

  let columns = Math.max(
    1,
    Math.min(
      DYNAMIC_GRID_MAX_COLUMNS,
      Math.floor(
        (containerWidth + gap) / (DYNAMIC_GRID_TARGET_CARD_WIDTH + gap)
      )
    )
  )

  /* 卡片过宽时优先加列，但不会为了加列把卡片压到最小宽度以下。 */
  while (
    columns < DYNAMIC_GRID_MAX_COLUMNS
    && cardWidth(columns) > DYNAMIC_GRID_MAX_CARD_WIDTH
    && cardWidth(columns + 1) >= (
      containerWidth < 560
        ? DYNAMIC_GRID_COMPACT_MIN_CARD_WIDTH
        : DYNAMIC_GRID_MIN_CARD_WIDTH
    )
  ) {
    columns += 1
  }

  const minCardWidth = containerWidth < 560
    ? DYNAMIC_GRID_COMPACT_MIN_CARD_WIDTH
    : DYNAMIC_GRID_MIN_CARD_WIDTH

  while (columns > 1 && cardWidth(columns) < minCardWidth) {
    columns -= 1
  }

  return columns
}
