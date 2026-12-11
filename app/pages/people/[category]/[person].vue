<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { ShieldCheck } from 'lucide-vue-next'
import {
  fetchPeopleProfileInCategory,
  type PeopleProfileDetail
} from '@/api/people'
import { useSystemConfig } from '@/api/system'
import {
  buildPeoplePersonJsonLd,
  buildPeoplePersonSeo,
  normalizeSiteBase,
  pickDefaultShareImage
} from '@/utils/people-seo'

definePageMeta({
  title: '人物档案'
})

const route = useRoute()
const { $api } = useNuxtApp()
const { data: systemConfig } = await useSystemConfig()

const categorySlug = String(route.params.category ?? '').trim()
const personSlug = String(route.params.person ?? '').trim()
if (!categorySlug || !personSlug) {
  throw createError({ statusCode: 404, statusMessage: '人物不存在' })
}

const { data, error } = await useAsyncData(
  `people-person:${categorySlug}:${personSlug}`,
  () => fetchPeopleProfileInCategory($api, categorySlug, personSlug),
  { server: true, lazy: false }
)

/**
 * 服务端必须给出真实状态码：人物不存在（或不属于该分类）是 404，接口异常是 502。
 * 客户端导航时数据可能尚未就绪，交给模板渲染加载/错误状态，不在这里抛 502。
 */
if (import.meta.server) {
  if (error.value) {
    const statusCode = error.value.statusCode === 404 ? 404 : 502
    throw createError({
      statusCode,
      statusMessage: statusCode === 404 ? '人物不存在或不属于该分类' : '人物档案加载失败'
    })
  }

  const serverPayload = data.value
  if (!serverPayload || !['0', '200'].includes(String(serverPayload.code)) || !serverPayload.data) {
    throw createError({ statusCode: 502, statusMessage: '人物档案数据无效' })
  }
}

const profile = computed<PeopleProfileDetail | null>(() => {
  const current = data.value
  if (!current || !['0', '200'].includes(String(current.code)) || !current.data) return null
  return current.data as PeopleProfileDetail
})

const accentStyle = computed(() => (
  profile.value?.categoryAccentColor?.trim()
    ? { '--people-accent': profile.value.categoryAccentColor.trim() }
    : undefined
))

const introParagraphs = computed(() => (
  (profile.value?.introduction ?? '')
    .split(/\n+/)
    .map(paragraph => paragraph.trim())
    .filter(Boolean)
))

/** 目录只列出页面上真实存在的分区。 */
const sections = computed(() => {
  const list: Array<{ id: string, label: string }> = []
  const current = profile.value
  if (!current) return list
  list.push({ id: 'introduction', label: '人物简介' })
  if (current.experiences.length) list.push({ id: 'experience', label: '人物经历' })
  if (current.milestones.length) list.push({ id: 'milestones', label: '重要事件' })
  if (current.statements.length) list.push({ id: 'statements', label: '公开言论' })
  if (current.works.length) list.push({ id: 'works', label: '作品' })
  if (current.controversies.length) list.push({ id: 'controversy', label: '公开争议' })
  if (current.references.length) list.push({ id: 'references', label: '参考资料' })
  return list
})

const referenceCount = computed(() => profile.value?.references.length ?? 0)

const runtimeConfig = useRuntimeConfig()
const requestUrl = useRequestURL()
const seoBaseUrl = normalizeSiteBase(runtimeConfig.public.siteUrl)
  || normalizeSiteBase(requestUrl.origin)
const shareFallback = pickDefaultShareImage(systemConfig.value)

const personSeo = computed(() => {
  const current = profile.value
  if (!current) {
    // 客户端数据未就绪时的占位：不写入可被收录的 SEO 信息。
    return {
      path: `/people/${encodeURIComponent(categorySlug)}/${encodeURIComponent(personSlug)}`,
      payload: {
        title: '人物档案 - 男娘网',
        description: '男娘网人物志的人物档案页面正在加载。',
        image: '',
        imageAlt: '男娘网人物志',
        indexable: false
      },
      ogType: 'profile' as const
    }
  }
  const seoPayload = buildPeoplePersonSeo(current, {
    baseUrl: seoBaseUrl,
    fallbackImage: shareFallback
  })
  return {
    path: `/people/${encodeURIComponent(current.categorySlug)}/${encodeURIComponent(current.slug)}`,
    payload: seoPayload,
    ogType: 'profile' as const,
    jsonLd: buildPeoplePersonJsonLd(current, seoBaseUrl, seoPayload)
  }
})

usePeopleSeo(() => personSeo.value)
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <PeopleShell>
    <article
      v-if="profile"
      class="people-detail"
      :style="accentStyle"
    >
      <PeopleProfileHero
        :profile="profile"
        data-reveal
      />

      <div class="people-detail-body">
        <main class="people-detail-main">
          <section
            id="introduction"
            class="people-section people-detail-section"
            data-reveal
          >
            <div class="people-section-head">
              <h2>人物简介</h2>
            </div>
            <div
              v-if="introParagraphs.length"
              class="people-prose"
            >
              <p
                v-for="(paragraph, index) in introParagraphs"
                :key="index"
              >
                {{ paragraph }}
              </p>
            </div>
            <p
              v-else
              class="people-note"
            >
              这份档案还没有整理简介。
            </p>
          </section>

          <section
            v-if="profile.experiences.length"
            id="experience"
            class="people-section people-detail-section"
            data-reveal
          >
            <div class="people-section-head">
              <h2>人物经历</h2>
              <span class="people-section-aside">{{ profile.experiences.length }} 条记录</span>
            </div>
            <PeopleTimeline
              :entries="profile.experiences"
              layout="timeline"
            />
          </section>

          <section
            v-if="profile.milestones.length"
            id="milestones"
            class="people-section people-detail-section"
            data-reveal
          >
            <div class="people-section-head">
              <h2>重要事件</h2>
              <span class="people-section-aside">{{ profile.milestones.length }} 条记录</span>
            </div>
            <PeopleTimeline
              :entries="profile.milestones"
              layout="card"
            />
          </section>

          <section
            v-if="profile.statements.length"
            id="statements"
            class="people-section people-detail-section"
            data-reveal
          >
            <div class="people-section-head">
              <h2>公开言论</h2>
              <span class="people-section-aside">{{ profile.statements.length }} 条记录</span>
            </div>
            <p class="people-note people-detail-note">
              以下为人物本人公开发表的说法，代表其立场，不等同于事实认定。
            </p>
            <PeopleTimeline
              :entries="profile.statements"
              layout="card"
              show-verification
            />
          </section>

          <section
            v-if="profile.works.length"
            id="works"
            class="people-section people-detail-section"
            data-reveal
          >
            <div class="people-section-head">
              <h2>作品</h2>
              <span class="people-section-aside">{{ profile.works.length }} 条记录</span>
            </div>
            <PeopleTimeline
              :entries="profile.works"
              layout="card"
            />
          </section>

          <section
            v-if="profile.controversies.length"
            id="controversy"
            class="people-section people-detail-section"
            data-reveal
          >
            <div class="people-section-head">
              <h2>
                <ShieldCheck
                  :size="16"
                  aria-hidden="true"
                />
                公开争议
              </h2>
              <span class="people-section-aside">{{ profile.controversies.length }} 条记录</span>
            </div>
            <p class="people-note people-detail-note">
              争议按可信度分级展示：<strong>已证实事实</strong>需有可核查来源，
              <strong>公开评论</strong>只代表公开发表的说法，
              <strong>未经证实</strong>的条目仅作待查线索，不代表事实。
            </p>
            <PeopleTimeline
              :entries="profile.controversies"
              layout="card"
              show-verification
              tone="controversy"
            />
          </section>

          <section
            v-if="profile.references.length"
            id="references"
            class="people-section people-detail-section"
            data-reveal
          >
            <div class="people-section-head">
              <h2>参考资料</h2>
              <span class="people-section-aside">{{ referenceCount }} 条来源</span>
            </div>
            <PeopleSourceList
              :sources="profile.references"
              show-event-title
            />
          </section>
        </main>

        <PeopleSidebar
          class="people-detail-aside"
          :sections="sections"
          :related="profile.related"
          :reference-count="referenceCount"
        />
      </div>
    </article>

    <PeopleEmpty
      v-else
      title="人物档案正在加载"
      :description="error ? '这份档案没有加载成功，请稍后重试或刷新页面。' : '正在读取人物档案…'"
      :action-label="error ? '重新加载' : ''"
      :variant="error ? 'error' : 'empty'"
      @action="$router.go(0)"
    />
  </PeopleShell>
</template>

<style scoped>
.people-detail {
  display: flex;
  flex-direction: column;
}

.people-detail-body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 288px;
  align-items: start;
  gap: var(--people-space-6) var(--people-space-7);
  padding-top: var(--people-space-6);
  margin-top: var(--people-space-6);
  border-top: 1px solid var(--people-line);
}

.people-detail-main {
  min-width: 0;
}

.people-detail-section {
  scroll-margin-top: calc(var(--nn-sticky-top, 0px) + var(--people-space-4));
}

.people-detail-main .people-detail-section {
  margin-top: var(--people-space-7);
}

.people-detail-main .people-detail-section:first-child {
  margin-top: 0;
}

.people-detail-note {
  margin: calc(var(--people-space-2) * -1) 0 var(--people-space-4);
}

.people-detail-note strong {
  color: var(--people-text-2);
  font-weight: 650;
}

.people-prose {
  display: grid;
  gap: var(--people-space-3);
}

.people-prose p {
  margin: 0;
  color: var(--people-text-2);
  font-size: var(--people-fs-body);
  line-height: 1.95;
  overflow-wrap: anywhere;
}

.people-detail-aside {
  min-width: 0;
}

@media (max-width: 1180px) {
  .people-detail-body {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--people-space-6);
  }

  .people-detail-aside {
    padding-top: var(--people-space-5);
    border-top: 1px solid var(--people-line);
  }
}
</style>
