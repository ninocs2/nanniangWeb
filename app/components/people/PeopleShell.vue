<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
/**
 * 人物志页面外壳：负责统一的页面宽度、左右留白与模块级设计令牌。
 *
 * 设计令牌只挂在 `.people-shell` 下，所有共享原子类都以 `.people-shell` 前缀限定，
 * 因此不会影响站点其他页面；三个页面（首页 / 分类页 / 详情页）共用同一套变量。
 *
 * 外壳同时是滚动进入动画的根节点：页面里带 `data-reveal` 的块进入视口时淡入上移，
 * 与首页共用同一套实现（共享 IntersectionObserver，尊重 prefers-reduced-motion）。
 */
const shell = ref<HTMLElement | null>(null)

useScrollReveal(shell)
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes, better-tailwindcss/no-concatenated-classes -->
<template>
  <div
    ref="shell"
    class="people-shell"
  >
    <div class="people-shell-inner">
      <slot />
    </div>
  </div>
</template>

<style>
/*
 * 人物志设计令牌。
 * 颜色全部映射到站点现有的 --nn-* 令牌，深浅主题自动跟随；
 * 强调色 --people-accent 由每个分类的 accentColor 覆盖。
 */
.people-shell {
  /* 版心与间距（8 级间距，禁止组件里出现随手写的 margin） */
  --people-container: 1120px;
  --people-gutter: clamp(1rem, 3.6vw, 2rem);
  --people-space-1: 0.25rem;
  --people-space-2: 0.5rem;
  --people-space-3: 0.75rem;
  --people-space-4: 1rem;
  --people-space-5: 1.5rem;
  --people-space-6: 2rem;
  --people-space-7: 2.5rem;
  --people-space-8: 3rem;

  /* 颜色 */
  --people-bg: var(--nn-canvas);
  --people-surface: var(--nn-surface);
  --people-surface-2: var(--nn-raised);
  --people-card: color-mix(in srgb, var(--nn-surface) 78%, transparent);
  --people-card-hover: color-mix(in srgb, var(--nn-surface-hover) 92%, transparent);
  --people-text: var(--nn-text);
  --people-text-2: var(--nn-text-soft);
  --people-text-3: var(--nn-text-muted);
  --people-line: var(--nn-line);
  --people-line-2: color-mix(in srgb, var(--nn-text) 15%, transparent);
  --people-accent: var(--nn-sky);
  --people-accent-ink: var(--nn-ink);
  --people-accent-soft: color-mix(in srgb, var(--people-accent) 14%, transparent);
  --people-accent-line: color-mix(in srgb, var(--people-accent) 34%, transparent);
  --people-tag-bg: rgb(255 255 255 / 6%);
  --people-tag-line: var(--people-line);
  --people-ok: #86efac;
  --people-warn: #fbbf24;
  --people-danger: #f87171;

  /* 圆角：只有封面/大卡片用大圆角 */
  --people-r-xs: 6px;
  --people-r-sm: 10px;
  --people-r-md: 14px;
  --people-r-lg: 18px;
  --people-r-pill: 999px;

  /* 字体阶梯 */
  --people-font: var(--font-sans);
  --people-fs-page-title: clamp(2rem, 1.35rem + 2.1vw, 2.75rem);
  --people-fs-hero-title: clamp(1.5rem, 1.15rem + 1.4vw, 2.05rem);
  --people-fs-card-title: 1rem;
  --people-fs-section: 1.05rem;
  --people-fs-body: 0.925rem;
  --people-fs-meta: 0.78rem;
  --people-fs-chip: 0.75rem;

  /* 封面与头像：三个页面共用同一组尺寸 */
  --people-hero-height: clamp(168px, 18vw, 248px);
  --people-hero-height-mobile: 148px;
  --people-avatar-lg: clamp(86px, 8.6vw, 110px);
  --people-avatar-md: 72px;
  --people-avatar-sm: 64px;
  --people-avatar-ring: 4px;

  /* 阴影保持克制，只用于悬浮反馈 */
  --people-shadow-card: 0 1px 2px rgb(2 6 18 / 20%);
  --people-shadow-lift: 0 8px 22px rgb(2 6 18 / 26%);
  --people-ease: cubic-bezier(0.22, 1, 0.36, 1);

  color: var(--people-text);
  font-family: var(--people-font);
}

/*
 * 浅色主题只需覆盖「深底浅字」写法的少数令牌，
 * 其余颜色都来自站点 --nn-* 令牌，会自动跟随主题切换。
 */
html.light .people-shell {
  --people-tag-bg: rgb(20 24 36 / 5%);
  --people-shadow-card: 0 1px 2px rgb(20 24 36 / 6%);
  --people-shadow-lift: 0 8px 22px rgb(20 24 36 / 10%);
  /* 浅底上需要用更深的语义色，否则「已证实 / 未经证实」标注会看不清 */
  --people-ok: #15803d;
  --people-warn: #b45309;
  --people-danger: #dc2626;
}

/* ---------- 共享排版原子 ---------- */
.people-shell .people-kicker {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  margin: 0;
  color: var(--people-accent);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.18em;
}

.people-shell .people-page-title {
  margin: 0;
  color: var(--people-text);
  font-size: var(--people-fs-page-title);
  font-weight: 750;
  line-height: 1.08;
  letter-spacing: -0.025em;
  overflow-wrap: anywhere;
}

.people-shell .people-lede {
  max-width: 52ch;
  margin: 0;
  color: var(--people-text-2);
  font-size: var(--people-fs-body);
  line-height: 1.85;
  overflow-wrap: anywhere;
}

.people-shell .people-section {
  margin-top: var(--people-space-6);
}

.people-shell .people-section:first-child {
  margin-top: 0;
}

.people-shell .people-section-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--people-space-2) var(--people-space-4);
  padding-bottom: var(--people-space-2);
  margin: 0 0 var(--people-space-4);
  border-bottom: 1px solid var(--people-line);
}

.people-shell .people-section-head h2 {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  margin: 0;
  color: var(--people-text);
  font-size: var(--people-fs-section);
  font-weight: 650;
  letter-spacing: 0.01em;
}

.people-shell .people-section-head .people-section-aside {
  color: var(--people-text-3);
  font-size: var(--people-fs-meta);
}

.people-shell .people-note {
  margin: 0;
  color: var(--people-text-3);
  font-size: var(--people-fs-meta);
  line-height: 1.7;
  overflow-wrap: anywhere;
}

/* 统一焦点样式：所有可交互元素共用 */
.people-shell :where(a, button, input, [tabindex]):focus-visible {
  outline: 2px solid var(--people-accent);
  outline-offset: 2px;
  border-radius: var(--people-r-xs);
}

@media (max-width: 640px) {
  .people-shell {
    --people-fs-body: 0.9rem;
    --people-avatar-lg: 78px;
    --people-avatar-md: 64px;
    --people-avatar-sm: 56px;
    --people-avatar-ring: 3px;
  }
}

/* 尊重系统「减少动态效果」设置：只保留必要的即时反馈 */
@media (prefers-reduced-motion: reduce) {
  .people-shell *,
  .people-shell *::before,
  .people-shell *::after {
    transition-duration: 0.01ms !important;
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
  }
}
</style>

<style scoped>
.people-shell {
  min-height: 60vh;
}

.people-shell-inner {
  width: min(100%, var(--people-container));
  padding: var(--people-space-6) var(--people-gutter) var(--people-space-8);
  margin: 0 auto;
}

@media (max-width: 900px) {
  .people-shell-inner {
    padding: var(--people-space-5) var(--people-gutter) var(--people-space-7);
  }
}

@media (max-width: 640px) {
  .people-shell-inner {
    padding: var(--people-space-4) var(--people-gutter) var(--people-space-6);
  }
}
</style>
