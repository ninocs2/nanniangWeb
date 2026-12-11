<script setup lang="ts">
import { ArrowRight } from 'lucide-vue-next'
import type { DynamicItem } from '@/api/dynamics'
import {
  accountOf,
  avatarOf,
  coverOfItem,
  displayNameOf,
  locationOf
} from '@/utils/landing'
import {
  formatDynamicFullTime,
  formatDynamicRelativeTime
} from '@/utils/dynamic-time'
import LandingMediaFrame from '@/components/landing/LandingMediaFrame.vue'

const props = defineProps<{
  spotlight: DynamicItem | null
  supporting: DynamicItem[]
  defaultAvatar: string
  loading: boolean
  failed: boolean
}>()

const { t } = useI18n()
const { localeTag } = useLocaleIntl()

interface StoryView {
  id: number
  name: string
  account: string
  avatar: string
  coverUrl: string
  coverVideo: boolean
  content: string
  location: string
  createdAt: string
  time: string
  fullTime: string
}

const failedAvatars = ref<string[]>([])

const toView = (item: DynamicItem): StoryView => {
  const cover = coverOfItem(item)
  return {
    id: item.id,
    name: displayNameOf(item),
    account: accountOf(item),
    avatar: avatarOf(item, props.defaultAvatar),
    coverUrl: cover.url,
    coverVideo: cover.isVideo,
    content: typeof item.content === 'string' ? item.content.trim() : '',
    location: locationOf(item),
    createdAt: item.createdAt,
    time: formatDynamicRelativeTime(item.createdAt, { t, localeTag: localeTag.value }),
    fullTime: formatDynamicFullTime(item.createdAt, { t, localeTag: localeTag.value })
  }
}

const lead = computed<StoryView | null>(() => (
  props.spotlight ? toView(props.spotlight) : null
))
const sideStories = computed<StoryView[]>(() => props.supporting.map(toView))

const avatarFor = (view: StoryView) => (
  failedAvatars.value.includes(view.avatar) ? props.defaultAvatar : view.avatar
)

const markAvatarBroken = (view: StoryView) => {
  if (view.avatar === props.defaultAvatar) return
  if (failedAvatars.value.includes(view.avatar)) return
  failedAvatars.value = [...failedAvatars.value, view.avatar]
}

const storyLink = (id: number) => `/dynamics/${id}`
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <section
    class="stories"
    aria-labelledby="home-stories-title"
  >
    <div class="stories__inner">
      <header class="stories__head">
        <div>
          <p
            class="stories__eyebrow"
            data-reveal
          >
            <span class="stories__index">03</span>
            <span class="stories__eyebrow-line" />
            <span>{{ t('landing.stories.eyebrow') }}</span>
          </p>
          <h2
            id="home-stories-title"
            data-reveal
            style="--reveal-delay: 60ms"
          >
            {{ t('landing.stories.title') }}
          </h2>
        </div>
        <NuxtLink
          to="/dynamics"
          class="stories__all"
          data-reveal
          style="--reveal-delay: 120ms"
        >
          {{ t('landing.stories.all') }}
          <ArrowRight
            :size="15"
            aria-hidden="true"
          />
        </NuxtLink>
      </header>

      <div
        v-if="loading"
        class="stories__loading"
        aria-hidden="true"
      >
        <div class="skeleton-lead">
          <span class="nn-skeleton skeleton-lead__media" />
          <span class="nn-skeleton skeleton-lead__line skeleton-lead__line--title" />
          <span class="nn-skeleton skeleton-lead__line" />
          <span class="nn-skeleton skeleton-lead__line skeleton-lead__line--short" />
        </div>
        <div class="skeleton-side">
          <div
            v-for="index in 2"
            :key="index"
            class="skeleton-side__item"
          >
            <span class="nn-skeleton skeleton-side__thumb" />
            <span class="skeleton-side__copy">
              <span class="nn-skeleton skeleton-lead__line skeleton-lead__line--short" />
              <span class="nn-skeleton skeleton-lead__line" />
            </span>
          </div>
        </div>
      </div>

      <div
        v-else-if="failed"
        class="stories__state"
      >
        <p>{{ t('landing.stories.failed') }}</p>
        <NuxtLink to="/dynamics">
          {{ t('landing.stories.failedLink') }}
        </NuxtLink>
      </div>

      <div
        v-else-if="!lead"
        class="stories__state"
      >
        <p>{{ t('landing.stories.empty') }}</p>
        <NuxtLink to="/activities/new">
          {{ t('landing.stories.emptyLink') }}
        </NuxtLink>
      </div>

      <div
        v-else
        class="stories__grid"
      >
        <NuxtLink
          :to="storyLink(lead.id)"
          class="story story--lead"
          data-reveal
        >
          <div
            v-if="lead.coverUrl"
            class="story__media"
          >
            <LandingMediaFrame
              :src="lead.coverUrl"
              :alt="lead.coverVideo ? t('landing.media.postVideoAlt') : t('landing.media.postImageAlt')"
              :video="lead.coverVideo"
              object-position="center 45%"
            />
          </div>

          <div class="story__body">
            <div class="story__author">
              <img
                :src="avatarFor(lead)"
                :alt="t('landing.media.avatarAlt', { name: lead.name })"
                width="34"
                height="34"
                loading="lazy"
                @error="markAvatarBroken(lead)"
              >
              <span class="story__author-copy">
                <strong>{{ lead.name }}</strong>
                <small>{{ lead.account }}</small>
              </span>
              <time
                :datetime="lead.createdAt"
                :title="lead.fullTime"
              >{{ lead.time }}</time>
            </div>

            <p
              v-if="lead.content"
              class="story__content"
            >
              {{ lead.content }}
            </p>
            <p
              v-else
              class="story__content story__content--muted"
            >
              {{ t('landing.stories.mediaOnly') }}
            </p>

            <span class="story__meta">
              <span
                v-if="lead.location"
                class="story__location"
              >
                {{ lead.location }}
              </span>
              <span class="story__more">
                {{ t('landing.stories.viewStory') }}
                <ArrowRight
                  :size="14"
                  aria-hidden="true"
                />
              </span>
            </span>
          </div>
        </NuxtLink>

        <div class="stories__side">
          <NuxtLink
            v-for="(story, index) in sideStories"
            :key="story.id"
            :to="storyLink(story.id)"
            class="mini-story"
            data-reveal
            :style="{ '--reveal-delay': `${100 + index * 80}ms` }"
          >
            <div
              v-if="story.coverUrl"
              class="mini-story__thumb"
            >
              <LandingMediaFrame
                :src="story.coverUrl"
                :alt="story.coverVideo ? t('landing.media.postVideoAlt') : t('landing.media.postImageAlt')"
              />
            </div>
            <div class="mini-story__body">
              <div class="mini-story__meta">
                <img
                  :src="avatarFor(story)"
                  :alt="t('landing.media.avatarAlt', { name: story.name })"
                  width="24"
                  height="24"
                  loading="lazy"
                  @error="markAvatarBroken(story)"
                >
                <strong>{{ story.name }}</strong>
                <time
                  :datetime="story.createdAt"
                  :title="story.fullTime"
                >{{ story.time }}</time>
              </div>
              <p>
                {{ story.content || t('landing.stories.mediaOnlyShort') }}
              </p>
            </div>
          </NuxtLink>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.stories {
  padding: clamp(3.5rem, 7vw, 6.5rem) 0;
  background:
    linear-gradient(
      180deg,
      color-mix(in srgb, var(--nn-well) 82%, transparent),
      color-mix(in srgb, var(--nn-well) 36%, transparent)
    );
  border-block: 1px solid var(--nn-line);
}

.stories__inner {
  width: min(100%, var(--lp-max, 1240px));
  margin: 0 auto;
  padding: 0 var(--lp-gutter, 2rem);
}

.stories__head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1.25rem;
  margin-bottom: clamp(1.5rem, 3vw, 2.5rem);
}

.stories__eyebrow {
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

.stories__index {
  color: var(--nn-sky);
}

.stories__eyebrow-line {
  width: 28px;
  height: 1px;
  background: var(--nn-line-sky);
}

.stories__head h2 {
  margin: clamp(0.75rem, 1.5vw, 1.1rem) 0 0;
  color: var(--nn-text);
  font-size: clamp(1.8rem, 3.1vw, 2.85rem);
  font-weight: 740;
  line-height: 1.3;
  letter-spacing: -0.028em;
}

.stories__all {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 0.4rem;
  margin-bottom: 0.35rem;
  padding-bottom: 0.28rem;
  color: var(--nn-text-soft);
  font-size: 0.82rem;
  font-weight: 650;
  text-decoration: none;
  border-bottom: 1px solid var(--nn-line);
  transition:
    color 0.2s ease,
    border-color 0.2s ease;
}

.stories__all:hover {
  color: var(--nn-sky);
  border-color: var(--nn-line-sky);
}

.stories__grid {
  display: grid;
  grid-template-columns: minmax(0, 1.12fr) minmax(0, 0.88fr);
  align-items: start;
  gap: clamp(1.5rem, 3vw, 2.75rem);
}

.story {
  display: grid;
  min-width: 0;
  gap: 1.05rem;
  color: inherit;
  text-decoration: none;
}

.story__media {
  position: relative;
  aspect-ratio: 4 / 3;
  overflow: hidden;
  background: var(--nn-well);
  border: 1px solid var(--nn-line);
  border-radius: clamp(16px, 1.6vw, 22px);
  transition:
    border-color 0.25s ease,
    transform 0.25s var(--lp-ease, cubic-bezier(0.22, 1, 0.36, 1));
}

.story__body {
  display: grid;
  gap: 0.8rem;
  min-width: 0;
}

.story__author {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 0.6rem;
}

.story__author img {
  width: 34px;
  height: 34px;
  flex: 0 0 auto;
  object-fit: cover;
  border-radius: 50%;
  border: 1px solid var(--nn-line);
}

.story__author-copy {
  display: grid;
  min-width: 0;
  gap: 1px;
}

.story__author-copy strong {
  overflow: hidden;
  color: var(--nn-text);
  font-size: 0.86rem;
  font-weight: 680;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.story__author-copy small {
  overflow: hidden;
  color: var(--nn-text-muted);
  font-size: 0.7rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.story__author time,
.mini-story__meta time {
  margin-left: auto;
  color: var(--nn-text-muted);
  font-size: 0.7rem;
  white-space: nowrap;
}

.story__content {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  color: var(--nn-text-soft);
  font-size: clamp(1rem, 1.3vw, 1.12rem);
  line-height: 1.82;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 4;
}

.story__content--muted {
  color: var(--nn-text-muted);
}

.story__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem;
  color: var(--nn-text-muted);
  font-size: 0.74rem;
}

.story__location {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
}

.story__more {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  margin-left: auto;
  color: var(--nn-text-soft);
  font-weight: 650;
  transition: color 0.2s ease;
}

.story__more :deep(svg) {
  transition: transform 0.2s ease;
}

.stories__side {
  display: grid;
  gap: 0;
  border-top: 1px solid var(--nn-line);
}

.mini-story {
  display: grid;
  grid-template-columns: 108px minmax(0, 1fr);
  align-items: center;
  gap: 0.95rem;
  padding: 1.05rem 0;
  color: inherit;
  text-decoration: none;
  border-bottom: 1px solid var(--nn-line);
}

.mini-story__thumb {
  position: relative;
  aspect-ratio: 1 / 1;
  overflow: hidden;
  background: var(--nn-well);
  border: 1px solid var(--nn-line);
  border-radius: 12px;
}

.mini-story__body {
  display: grid;
  min-width: 0;
  gap: 0.35rem;
}

.mini-story__meta {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 0.45rem;
}

.mini-story__meta img {
  width: 24px;
  height: 24px;
  flex: 0 0 auto;
  object-fit: cover;
  border-radius: 50%;
}

.mini-story__meta strong {
  overflow: hidden;
  color: var(--nn-text);
  font-size: 0.8rem;
  font-weight: 650;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mini-story__body p {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  color: var(--nn-text-muted);
  font-size: 0.82rem;
  line-height: 1.65;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.stories__state {
  display: grid;
  justify-items: start;
  gap: 0.6rem;
  padding: clamp(1.5rem, 4vw, 2.5rem);
  color: var(--nn-text-muted);
  background: var(--nn-well);
  border: 1px dashed var(--nn-line);
  border-radius: 18px;
}

.stories__state p {
  margin: 0;
  font-size: 0.92rem;
}

.stories__state a {
  color: var(--nn-sky);
  font-size: 0.84rem;
  font-weight: 650;
  text-decoration: none;
}

.stories__loading {
  display: grid;
  grid-template-columns: minmax(0, 1.12fr) minmax(0, 0.88fr);
  gap: clamp(1.5rem, 3vw, 2.75rem);
}

.skeleton-lead {
  display: grid;
  gap: 0.6rem;
}

.skeleton-lead__media {
  aspect-ratio: 4 / 3;
  margin-bottom: 0.4rem;
  border-radius: 18px;
}

.skeleton-lead__line {
  width: 100%;
  height: 0.78rem;
}

.skeleton-lead__line--title {
  width: 44%;
  height: 0.95rem;
}

.skeleton-lead__line--short {
  width: 62%;
}

.skeleton-side {
  display: grid;
  gap: 1px;
}

.skeleton-side__item {
  display: grid;
  grid-template-columns: 108px minmax(0, 1fr);
  gap: 0.95rem;
  padding: 1.05rem 0;
  border-bottom: 1px solid var(--nn-line);
}

.skeleton-side__thumb {
  aspect-ratio: 1 / 1;
  border-radius: 12px;
}

.skeleton-side__copy {
  display: grid;
  align-content: center;
  gap: 0.5rem;
}

@media (hover: hover) and (pointer: fine) {
  .story:hover .story__media {
    border-color: var(--nn-line-sky);
    transform: translateY(-3px);
  }

  .story:hover .story__media :deep(.lp-media__img) {
    transform: scale(1.025);
  }

  .story:hover .story__more,
  .mini-story:hover .mini-story__meta strong {
    color: var(--nn-sky);
  }

  .story:hover .story__more :deep(svg) {
    transform: translateX(3px);
  }

  .mini-story__thumb {
    transition: border-color 0.25s ease;
  }

  .mini-story:hover .mini-story__thumb {
    border-color: var(--nn-line-sky);
  }
}

@media (max-width: 900px) {
  .stories__grid,
  .stories__loading {
    grid-template-columns: minmax(0, 1fr);
  }

  .stories__side {
    margin-top: 1.4rem;
    border-top: 0;
  }

  .mini-story {
    grid-template-columns: 96px minmax(0, 1fr);
  }

  .skeleton-side__item {
    grid-template-columns: 96px minmax(0, 1fr);
  }
}

@media (max-width: 640px) {
  .stories {
    padding: 3rem 0;
  }

  .stories__head {
    align-items: flex-start;
    flex-direction: column;
    gap: 0.85rem;
    margin-bottom: 1.5rem;
  }

  .stories__head h2 {
    font-size: clamp(1.6rem, 7.4vw, 2.1rem);
    line-height: 1.38;
  }

  .stories__all {
    margin-bottom: 0;
    font-size: 0.78rem;
  }

  .story__media {
    aspect-ratio: 16 / 11;
  }

  .story__content {
    font-size: 0.98rem;
    line-height: 1.78;
    -webkit-line-clamp: 5;
  }

  .story__more {
    margin-left: 0;
  }

  .mini-story {
    grid-template-columns: 84px minmax(0, 1fr);
    gap: 0.8rem;
  }

  .mini-story__meta time {
    font-size: 0.66rem;
  }

  .mini-story__body p {
    font-size: 0.8rem;
  }
}

@media (max-width: 360px) {
  .mini-story {
    grid-template-columns: 72px minmax(0, 1fr);
    gap: 0.7rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .story__media,
  .story__more,
  .mini-story__thumb {
    transition: none;
  }
}

:global(html.light .stories) {
  background:
    linear-gradient(
      180deg,
      #eef4fa,
      color-mix(in srgb, #eef4fa 42%, transparent)
    );
}
</style>
