<script setup lang="ts">
import { ArrowRight, ArrowUpRight } from 'lucide-vue-next'
import type { PeopleCategory } from '@/api/people'

/**
 * 首页「人物志」宣传段。
 *
 * 复用首页既有节奏：编号小标题 + 大标题 + 双栏（文案 / 面板），
 * 面板里放的是后端返回的真实分类，不伪造任何人数或条目。
 */
const props = defineProps<{
  categories: PeopleCategory[]
}>()

const { t } = useI18n()
const { formatNumber } = useLocaleIntl()

const indexCategories = computed(() => props.categories.slice(0, 6))

const totalPeople = computed(() => (
  props.categories.reduce((sum, category) => sum + (category.personCount || 0), 0)
))

const padIndex = (value: number) => String(value).padStart(2, '0')

const accentOf = (category: PeopleCategory) => category.accentColor?.trim() || undefined

/** 可信度分级：样式标记固定，文案只存 i18n 键。 */
const legend = [
  { key: 'fact', labelKey: 'landing.archive.legend.fact.label', noteKey: 'landing.archive.legend.fact.note' },
  { key: 'statement', labelKey: 'landing.archive.legend.statement.label', noteKey: 'landing.archive.legend.statement.note' },
  { key: 'unverified', labelKey: 'landing.archive.legend.unverified.label', noteKey: 'landing.archive.legend.unverified.note' }
]
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes, better-tailwindcss/no-concatenated-classes -->
<template>
  <section
    class="archive"
    aria-labelledby="home-archive-title"
  >
    <div class="archive__inner">
      <header class="archive__head">
        <p
          class="archive__eyebrow"
          data-reveal
        >
          <span class="archive__index">04</span>
          <span class="archive__eyebrow-line" />
          <span>{{ t('landing.archive.eyebrow') }}</span>
        </p>

        <div class="archive__title-row">
          <h2
            id="home-archive-title"
            data-reveal
            style="--reveal-delay: 60ms"
          >
            {{ t('landing.archive.titleLead') }}<em>{{ t('landing.archive.titleAccent') }}</em>
          </h2>
          <p
            class="archive__hint"
            data-reveal
            style="--reveal-delay: 120ms"
          >
            {{ t('landing.archive.hint') }}
          </p>
        </div>
      </header>

      <div class="archive__grid">
        <div
          class="archive__copy"
          data-reveal
        >
          <p class="archive__desc">
            {{ t('landing.archive.description') }}
          </p>

          <ul
            class="archive__legend"
            :aria-label="t('landing.archive.legendLabel')"
          >
            <li
              v-for="item in legend"
              :key="item.key"
              :class="`is-${item.key}`"
            >
              <span
                class="archive__legend-dot"
                aria-hidden="true"
              />
              <strong>{{ t(item.labelKey) }}</strong>
              <small>{{ t(item.noteKey) }}</small>
            </li>
          </ul>

          <NuxtLink
            to="/people"
            class="archive__link"
          >
            {{ t('landing.archive.link') }}
            <ArrowRight
              :size="15"
              aria-hidden="true"
            />
          </NuxtLink>
        </div>

        <nav
          class="archive__sheet"
          :aria-label="t('landing.archive.sheetLabel')"
          data-reveal
          style="--reveal-delay: 110ms"
        >
          <p class="archive__sheet-head">
            <span>{{ t('landing.archive.sheetTitle') }}</span>
            <span
              v-if="categories.length"
              class="archive__sheet-meta"
            >{{ t('landing.archive.sheetMeta', { categories: formatNumber(categories.length), people: formatNumber(totalPeople) }) }}</span>
            <span
              v-else
              class="archive__sheet-meta"
            >{{ t('landing.archive.sheetMetaEmpty') }}</span>
          </p>

          <ol
            v-if="indexCategories.length"
            class="archive__list"
          >
            <li
              v-for="(category, position) in indexCategories"
              :key="category.id"
              class="archive__item"
              :style="{ '--cat-accent': accentOf(category) }"
            >
              <NuxtLink
                :to="`/people/${encodeURIComponent(category.slug)}`"
                class="archive__row"
              >
                <span class="archive__row-index">{{ padIndex(position + 1) }}</span>
                <span class="archive__row-copy">
                  <strong>{{ category.name }}</strong>
                  <small>{{ category.subtitle || category.summary }}</small>
                </span>
                <span class="archive__row-count">{{ t('landing.archive.rowCount', { count: formatNumber(category.personCount) }) }}</span>
                <ArrowUpRight
                  :size="14"
                  class="archive__row-arrow"
                  aria-hidden="true"
                />
              </NuxtLink>
            </li>
          </ol>

          <p
            v-else
            class="archive__empty"
          >
            {{ t('landing.archive.empty') }}
          </p>

          <NuxtLink
            v-if="categories.length > indexCategories.length"
            to="/people"
            class="archive__sheet-more"
          >
            {{ t('landing.archive.viewAll', { count: formatNumber(categories.length) }) }}
          </NuxtLink>
        </nav>
      </div>
    </div>
  </section>
</template>

<style scoped>
.archive {
  padding: clamp(3.5rem, 7vw, 6.5rem) 0;
  border-top: 1px solid var(--nn-line);
}

.archive__inner {
  width: min(100%, var(--lp-max, 1240px));
  margin: 0 auto;
  padding: 0 var(--lp-gutter, 2rem);
}

.archive__head {
  margin-bottom: clamp(1.2rem, 2.6vw, 2rem);
}

.archive__eyebrow {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  margin: 0;
  color: var(--nn-text-muted);
  font-family: var(--lp-mono, ui-monospace, "SFMono-Regular", "Cascadia Mono", monospace);
  font-size: 0.68rem;
  font-weight: 600;
  letter-spacing: 0.16em;
}

.archive__index {
  color: var(--nn-sky);
}

.archive__eyebrow-line {
  width: 28px;
  height: 1px;
  background: var(--nn-line-sky);
}

.archive__title-row {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1.25rem;
  margin-top: clamp(0.85rem, 1.6vw, 1.25rem);
}

.archive__title-row h2 {
  margin: 0;
  color: var(--nn-text);
  font-size: clamp(1.8rem, 3.1vw, 2.85rem);
  font-weight: 740;
  line-height: 1.3;
  letter-spacing: -0.028em;
}

.archive__title-row h2 em {
  display: inline-block;
  color: var(--nn-pink);
  font-style: normal;
}

.archive__hint {
  flex: 0 0 auto;
  margin: 0 0 0.35rem;
  color: var(--nn-text-muted);
  font-size: 0.76rem;
  letter-spacing: 0.18em;
}

.archive__grid {
  display: grid;
  grid-template-columns: minmax(0, 0.86fr) minmax(0, 1.14fr);
  align-items: start;
  gap: clamp(2rem, 4.4vw, 4rem);
}

.archive__copy {
  min-width: 0;
  padding-top: 0.3rem;
}

.archive__desc {
  max-width: 30rem;
  margin: 0;
  color: var(--nn-text-soft);
  font-size: 0.94rem;
  line-height: 1.9;
}

.archive__legend {
  display: grid;
  gap: 0.55rem;
  margin: clamp(1.1rem, 2vw, 1.5rem) 0 0;
  padding: 0;
  list-style: none;
}

.archive__legend li {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.2rem 0.5rem;
  color: var(--nn-text-muted);
  font-size: 0.76rem;
}

.archive__legend-dot {
  width: 6px;
  height: 6px;
  flex: 0 0 auto;
  border-radius: 2px;
  transform: translateY(-1px);
}

.archive__legend strong {
  color: var(--nn-text-soft);
  font-size: 0.8rem;
  font-weight: 650;
}

.archive__legend .is-fact .archive__legend-dot {
  background: #86efac;
}

.archive__legend .is-statement .archive__legend-dot {
  background: var(--nn-sky);
}

.archive__legend .is-unverified .archive__legend-dot {
  background: #fbbf24;
}

.archive__link {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  margin-top: clamp(1.2rem, 2.2vw, 1.7rem);
  padding-bottom: 0.28rem;
  color: var(--nn-text);
  font-size: 0.84rem;
  font-weight: 650;
  text-decoration: none;
  border-bottom: 1px solid var(--nn-line);
  transition:
    color 0.2s ease,
    border-color 0.2s ease;
}

.archive__link :deep(svg) {
  transition: transform 0.2s ease;
}

.archive__link:hover {
  color: var(--nn-sky);
  border-color: var(--nn-line-sky);
}

.archive__link:hover :deep(svg) {
  transform: translateX(3px);
}

.archive__link:active {
  transform: scale(0.98);
}

/* ---------- 分类索引面板 ---------- */

.archive__sheet {
  min-width: 0;
  padding: clamp(0.9rem, 1.6vw, 1.25rem);
  background: color-mix(in srgb, var(--nn-well) 74%, transparent);
  border: 1px solid var(--nn-line);
  border-radius: 20px;
}

.archive__sheet-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.3rem 0.75rem;
  margin: 0 0 0.5rem;
  padding: 0 0.35rem 0.6rem;
  color: var(--nn-text);
  font-size: 0.8rem;
  font-weight: 650;
  letter-spacing: 0.02em;
  border-bottom: 1px solid var(--nn-line);
}

.archive__sheet-meta {
  color: var(--nn-text-muted);
  font-family: var(--lp-mono, ui-monospace, "SFMono-Regular", "Cascadia Mono", monospace);
  font-size: 0.66rem;
  font-weight: 500;
  letter-spacing: 0.1em;
}

.archive__list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.archive__item + .archive__item {
  border-top: 1px solid var(--nn-line);
}

.archive__row {
  display: grid;
  grid-template-columns: 26px minmax(0, 1fr) auto 16px;
  align-items: center;
  gap: 0.7rem;
  padding: 0.72rem 0.35rem;
  color: var(--nn-text-soft);
  text-decoration: none;
  border-radius: 10px;
  transition:
    background-color 0.18s ease,
    color 0.18s ease;
}

.archive__row-index {
  color: var(--nn-text-muted);
  font-family: var(--lp-mono, ui-monospace, "SFMono-Regular", "Cascadia Mono", monospace);
  font-size: 0.66rem;
  letter-spacing: 0.08em;
  transition: color 0.18s ease;
}

.archive__row-copy {
  display: grid;
  min-width: 0;
  gap: 0.14rem;
}

.archive__row-copy strong {
  overflow: hidden;
  color: var(--nn-text);
  font-size: 0.9rem;
  font-weight: 650;
  letter-spacing: 0.01em;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.archive__row-copy small {
  overflow: hidden;
  color: var(--nn-text-muted);
  font-size: 0.74rem;
  line-height: 1.5;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.archive__row-count {
  color: var(--nn-text-muted);
  font-size: 0.72rem;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.archive__row-arrow {
  color: var(--nn-text-muted);
  opacity: 0;
  transition:
    opacity 0.18s ease,
    transform 0.18s ease;
}

.archive__row:hover,
.archive__row:focus-visible {
  color: var(--nn-text);
  background: color-mix(in srgb, var(--cat-accent, var(--nn-sky)) 10%, transparent);
}

.archive__row:hover .archive__row-index,
.archive__row:focus-visible .archive__row-index {
  color: var(--cat-accent, var(--nn-sky));
}

.archive__row:hover .archive__row-arrow,
.archive__row:focus-visible .archive__row-arrow {
  opacity: 1;
  transform: translate(2px, -2px);
}

.archive__empty {
  margin: 0;
  padding: 1.1rem 0.35rem 0.4rem;
  color: var(--nn-text-muted);
  font-size: 0.8rem;
  line-height: 1.7;
}

.archive__sheet-more {
  display: inline-flex;
  margin: 0.7rem 0.35rem 0.15rem;
  color: var(--nn-text-muted);
  font-size: 0.74rem;
  text-decoration: none;
  border-bottom: 1px dashed var(--nn-line);
}

.archive__sheet-more:hover {
  color: var(--nn-sky);
  border-color: var(--nn-line-sky);
}

@media (max-width: 1024px) {
  .archive__grid {
    grid-template-columns: minmax(0, 1fr);
    gap: 1.8rem;
  }

  .archive__desc {
    max-width: 42rem;
  }
}

@media (max-width: 640px) {
  .archive {
    padding: 3rem 0;
  }

  .archive__title-row {
    align-items: flex-start;
    flex-direction: column;
    gap: 0.55rem;
  }

  .archive__title-row h2 {
    font-size: clamp(1.6rem, 7.4vw, 2.1rem);
    line-height: 1.38;
  }

  .archive__hint {
    margin: 0;
    font-size: 0.7rem;
  }

  .archive__desc {
    font-size: 0.9rem;
    line-height: 1.8;
  }

  .archive__sheet {
    padding: 0.85rem;
    border-radius: 16px;
  }

  .archive__row {
    grid-template-columns: 22px minmax(0, 1fr) auto;
    gap: 0.55rem;
    padding: 0.68rem 0.25rem;
  }

  .archive__row-arrow {
    display: none;
  }

  .archive__row-copy small {
    white-space: normal;
  }
}

@media (prefers-reduced-motion: reduce) {
  .archive__link,
  .archive__link :deep(svg),
  .archive__row,
  .archive__row-arrow {
    transition: none;
  }
}

:global(html.light .archive__sheet) {
  background: color-mix(in srgb, var(--nn-well) 70%, #ffffff);
}

:global(html.light .archive__title-row h2 em) {
  color: var(--nn-pink-deep);
}

:global(html.light .archive__legend .is-fact .archive__legend-dot) {
  background: #15803d;
}

:global(html.light .archive__legend .is-unverified .archive__legend-dot) {
  background: #b45309;
}
</style>
