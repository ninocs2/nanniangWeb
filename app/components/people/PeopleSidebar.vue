<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { ArrowUpRight, ListTree } from 'lucide-vue-next'
import type { PeopleRelatedPerson } from '@/api/people'

/**
 * 详情页右侧辅助栏：页面目录（滚动高亮）+ 相关人物 + 参考资料入口。
 *
 * 目录使用 IntersectionObserver 跟随滚动，仅桌面端吸顶；
 * 小屏时整栏自动沉到正文之后，目录隐藏，避免挤压内容。
 */
const props = defineProps<{
  sections: Array<{ id: string, label: string }>
  related: PeopleRelatedPerson[]
  referenceCount: number
}>()

const activeId = ref(props.sections[0]?.id ?? '')
const { t } = useI18n()
const { formatNumber } = useLocaleIntl()
let observer: IntersectionObserver | null = null

const watchSection = () => {
  observer?.disconnect()
  observer = null
  if (!import.meta.client || !props.sections.length) return
  if (typeof IntersectionObserver === 'undefined') return

  const elements = props.sections
    .map(section => document.getElementById(section.id))
    .filter((element): element is HTMLElement => Boolean(element))
  if (!elements.length) return

  observer = new IntersectionObserver((entries) => {
    const visible = entries
      .filter(entry => entry.isIntersecting)
      .sort((left, right) => left.boundingClientRect.top - right.boundingClientRect.top)
    const next = visible[0]?.target.id
    if (next) activeId.value = next
  }, { rootMargin: '-96px 0px -62% 0px', threshold: [0, 0.2, 1] })

  elements.forEach(element => observer?.observe(element))
}

onMounted(watchSection)
onBeforeUnmount(() => {
  observer?.disconnect()
  observer = null
})
watch(() => props.sections.map(section => section.id).join(','), watchSection)
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes, better-tailwindcss/no-concatenated-classes -->
<template>
  <aside class="people-sidebar">
    <nav
      v-if="sections.length > 2"
      class="people-sidebar-block people-toc"
      :aria-label="t('category.sidebar.tocAria')"
    >
      <h2 class="people-sidebar-title">
        <ListTree
          :size="14"
          aria-hidden="true"
        />
        {{ t('category.sidebar.tocTitle') }}
      </h2>
      <ul>
        <li
          v-for="section in sections"
          :key="section.id"
        >
          <a
            :href="`#${section.id}`"
            :class="{ 'is-active': activeId === section.id }"
            :aria-current="activeId === section.id ? 'true' : undefined"
          >{{ section.label }}</a>
        </li>
      </ul>
    </nav>

    <section
      v-if="related.length"
      class="people-sidebar-block"
      :aria-label="t('category.sidebar.relatedAria')"
    >
      <h2 class="people-sidebar-title">
        {{ t('category.sidebar.relatedTitle') }}
      </h2>
      <ul class="people-sidebar-related">
        <li
          v-for="person in related"
          :key="person.slug"
        >
          <NuxtLink
            :to="`/people/${encodeURIComponent(person.categorySlug)}/${encodeURIComponent(person.slug)}`"
            class="people-sidebar-related-link"
          >
            <PeopleAvatar
              :src="person.avatarUrl"
              :name="person.name"
              size="sm"
              :ring="false"
              class="people-sidebar-related-avatar"
            />
            <span class="people-sidebar-related-copy">
              <span class="people-sidebar-related-name">
                {{ person.name }}
                <small>{{ person.relationTypeLabel }}</small>
              </span>
              <span
                v-if="person.note || person.headline"
                class="people-sidebar-related-note"
              >{{ person.note || person.headline }}</span>
            </span>
            <ArrowUpRight
              :size="13"
              class="people-sidebar-related-arrow"
              aria-hidden="true"
            />
          </NuxtLink>
        </li>
      </ul>
    </section>

    <section
      v-if="referenceCount > 0"
      class="people-sidebar-block"
      :aria-label="t('category.sidebar.referencesAria')"
    >
      <h2 class="people-sidebar-title">
        {{ t('category.sidebar.referencesTitle') }}
      </h2>
      <p class="people-sidebar-references">
        {{ t('category.sidebar.referencesPrefix') }}
        <strong>{{ formatNumber(referenceCount) }}</strong>
        {{ t('category.sidebar.referencesSuffix') }}
        <a href="#references">{{ t('category.sidebar.referencesAction') }}</a>
      </p>
    </section>
  </aside>
</template>

<style scoped>
.people-sidebar {
  position: sticky;
  top: calc(var(--nn-sticky-top, 0px) + var(--people-space-4));
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: var(--people-space-5);
}

.people-sidebar-block {
  min-width: 0;
}

.people-sidebar-title {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  margin: 0 0 var(--people-space-2);
  padding-bottom: var(--people-space-2);
  color: var(--people-text-3);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  border-bottom: 1px solid var(--people-line);
}

.people-toc ul {
  display: grid;
  gap: 1px;
  padding: 0;
  margin: 0;
  list-style: none;
}

.people-toc a {
  display: block;
  padding: 0.3rem 0 0.3rem var(--people-space-3);
  color: var(--people-text-3);
  font-size: 0.8rem;
  line-height: 1.5;
  text-decoration: none;
  border-left: 2px solid transparent;
  transition:
    color 0.16s ease,
    border-color 0.16s ease;
}

.people-toc a:hover {
  color: var(--people-text);
}

.people-toc a.is-active {
  color: var(--people-text);
  border-left-color: var(--people-accent);
}

.people-sidebar-related {
  display: grid;
  gap: var(--people-space-2);
  padding: 0;
  margin: 0;
  list-style: none;
}

.people-sidebar-related-link {
  display: flex;
  align-items: flex-start;
  gap: var(--people-space-2);
  padding: var(--people-space-2);
  color: var(--people-text-2);
  text-decoration: none;
  border: 1px solid transparent;
  border-radius: var(--people-r-sm);
  transition:
    background-color 0.16s ease,
    border-color 0.16s ease;
}

.people-sidebar-related-link:hover {
  background: var(--people-tag-bg);
  border-color: var(--people-line);
}

.people-sidebar-related-avatar {
  margin-top: 2px;
}

.people-sidebar-related-copy {
  display: grid;
  min-width: 0;
  gap: 0.1rem;
}

.people-sidebar-related-name {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.3rem;
  color: var(--people-text);
  font-size: 0.82rem;
  font-weight: 650;
  line-height: 1.4;
}

.people-sidebar-related-name small {
  padding: 0.02rem 0.34rem;
  color: var(--people-text-3);
  font-size: 0.66rem;
  font-weight: 500;
  border: 1px solid var(--people-line);
  border-radius: var(--people-r-pill);
}

.people-sidebar-related-note {
  display: -webkit-box;
  overflow: hidden;
  color: var(--people-text-3);
  font-size: 0.72rem;
  line-height: 1.5;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.people-sidebar-related-arrow {
  flex: 0 0 auto;
  margin-top: 0.15rem;
  margin-left: auto;
  color: var(--people-text-3);
}

.people-sidebar-references {
  margin: 0;
  color: var(--people-text-3);
  font-size: 0.78rem;
  line-height: 1.7;
}

.people-sidebar-references strong {
  color: var(--people-text);
  font-weight: 700;
}

.people-sidebar-references a {
  color: var(--people-accent);
  text-decoration: none;
}

.people-sidebar-references a:hover {
  text-decoration: underline;
}

@media (max-width: 1180px) {
  .people-sidebar {
    position: static;
    gap: var(--people-space-5);
  }

  .people-toc {
    display: none;
  }
}
</style>
