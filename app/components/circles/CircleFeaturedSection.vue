<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { ArrowRight, Sparkles } from 'lucide-vue-next'
import type { InterestCirclePost } from '@/api/interestCircles'
import {
  circlePostImages,
  circleTimeFormat,
  safeCircleAccent
} from '@/utils/interestCircleUi'

const props = defineProps<{
  posts: InterestCirclePost[]
  accentColor: string
}>()

const emit = defineEmits<{
  compose: []
}>()

const { t } = useI18n()
const { formatDateTime } = useLocaleIntl()

const accent = computed(() => safeCircleAccent(props.accentColor))
const circleTime = (value: string | null | undefined) => formatDateTime(value, circleTimeFormat)
const lead = computed(() => props.posts[0] || null)
const supporting = computed(() => props.posts.slice(1, 3))
const leadImage = computed(() => lead.value ? circlePostImages(lead.value)[0] || '' : '')

const excerpt = (post: InterestCirclePost) => {
  const content = post.content.trim()
  return content.length > 140 ? `${content.slice(0, 140)}…` : content
}
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <section
    class="featured-section"
    aria-labelledby="featured-title"
    :style="{ '--circle-accent': accent }"
  >
    <header class="section-heading">
      <div>
        <p><Sparkles :size="14" /> {{ t('circles.featured.kicker') }}</p>
        <h2 id="featured-title">
          {{ t('circles.featured.title') }}
        </h2>
      </div>
      <span>{{ t('circles.featured.note') }}</span>
    </header>

    <div
      v-if="lead"
      class="featured-grid"
    >
      <article class="featured-lead">
        <NuxtLink
          v-if="lead.userAccount"
          :to="`/@${lead.userAccount}`"
          class="author-row"
        >
          <img
            :src="lead.avatarUrl || '/yuban.png'"
            :alt="t('circles.feed.avatarAlt', { name: lead.userName })"
            loading="lazy"
          >
          <span>
            <strong>{{ lead.userName }}</strong>
            <time :datetime="lead.createdAt">{{ circleTime(lead.createdAt) }}</time>
          </span>
        </NuxtLink>

        <p class="featured-quote">
          {{ excerpt(lead) }}
        </p>

        <img
          v-if="leadImage"
          :src="leadImage"
          alt=""
          class="featured-image"
          loading="lazy"
        >
      </article>

      <div class="featured-supporting">
        <article
          v-for="post in supporting"
          :key="post.id"
          class="featured-small"
        >
          <span class="small-label">{{ t('circles.featured.smallLabel') }}</span>
          <p>{{ excerpt(post) }}</p>
          <NuxtLink :to="`/@${post.userAccount}`">
            {{ post.userName }}
          </NuxtLink>
        </article>

        <article
          v-if="!supporting.length"
          class="featured-empty"
        >
          <p>{{ t('circles.featured.emptySupporting') }}</p>
          <button
            type="button"
            @click="emit('compose')"
          >
            {{ t('circles.featured.firstPost') }}
            <ArrowRight :size="15" />
          </button>
        </article>
      </div>
    </div>

    <div
      v-else
      class="featured-empty featured-empty--lead"
    >
      <p>{{ t('circles.featured.emptyLead') }}</p>
      <button
        type="button"
        @click="emit('compose')"
      >
        {{ t('circles.featured.startSharing') }}
        <ArrowRight :size="15" />
      </button>
    </div>
  </section>
</template>

<style scoped>
.featured-section {
  position: relative;
  padding: 1.15rem;
  background: var(--nn-room-panel);
  border: 1px solid var(--nn-room-line);
  border-radius: 16px;
  animation: nn-room-reveal 460ms var(--nn-room-ease) 170ms both;
}

.section-heading {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem;
  padding-bottom: 0.9rem;
  border-bottom: 1px solid var(--nn-room-line);
}

.section-heading p {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  margin: 0 0 0.2rem;
  color: var(--circle-accent);
  font-size: 0.68rem;
  letter-spacing: 0.08em;
}

.section-heading h2 {
  margin: 0;
  color: var(--nn-room-text);
  font-size: 1.02rem;
  font-weight: 620;
}

.section-heading > span {
  color: var(--nn-room-text-dim);
  font-size: 0.66rem;
}

.featured-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(210px, 0.8fr);
  gap: 0.7rem;
  padding-top: 0.9rem;
}

.featured-lead {
  display: flex;
  min-height: 250px;
  flex-direction: column;
  padding: 1rem;
  overflow: hidden;
  background:
    radial-gradient(circle at 90% 0%, color-mix(in srgb, var(--circle-accent) 15%, transparent), transparent 16rem),
    var(--nn-room-card);
  border: 1px solid var(--nn-room-line);
  border-radius: 13px;
  transition:
    border-color 0.26s ease,
    transform 0.28s var(--nn-room-ease);
}

.author-row {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  color: inherit;
  text-decoration: none;
  transition: opacity 0.2s ease;
}

.author-row img {
  width: 34px;
  height: 34px;
  object-fit: cover;
  border-radius: 50%;
}

.author-row span {
  display: grid;
  gap: 0.1rem;
}

.author-row strong {
  color: var(--nn-room-text);
  font-size: 0.76rem;
}

.author-row time {
  color: var(--nn-room-text-dim);
  font-size: 0.64rem;
}

.featured-quote {
  margin: auto 0 1rem;
  color: var(--nn-room-text);
  font-size: clamp(1.2rem, 2.5vw, 1.8rem);
  font-weight: 560;
  line-height: 1.42;
  overflow-wrap: anywhere;
}

.featured-image {
  width: calc(100% + 2rem);
  max-height: 220px;
  margin: 0 -1rem -1rem;
  object-fit: cover;
  aspect-ratio: 16 / 9;
  transition: transform 0.34s var(--nn-room-ease);
}

.featured-supporting {
  display: grid;
  gap: 0.7rem;
}

.featured-small {
  display: flex;
  min-height: 118px;
  flex-direction: column;
  padding: 0.9rem;
  background: var(--nn-room-card);
  border: 1px solid var(--nn-room-line);
  border-radius: 13px;
  transition:
    background-color 0.24s ease,
    border-color 0.24s ease,
    transform 0.26s var(--nn-room-ease);
}

.small-label {
  color: var(--circle-accent);
  font-size: 0.64rem;
}

.featured-small p {
  margin: 0.5rem 0;
  color: var(--nn-room-text-soft);
  font-size: 0.82rem;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.featured-small a {
  margin-top: auto;
  color: var(--nn-room-text-dim);
  font-size: 0.68rem;
  text-decoration: none;
  transition: color 0.2s ease;
}

.featured-empty {
  display: grid;
  align-content: center;
  justify-items: start;
  gap: 0.7rem;
  min-height: 118px;
  padding: 0.9rem;
  color: var(--nn-room-text-dim);
  background: var(--nn-room-card);
  border: 1px dashed var(--nn-room-line-strong);
  border-radius: 13px;
}

.featured-empty--lead {
  margin-top: 0.9rem;
}

.featured-empty p {
  margin: 0;
  font-size: 0.8rem;
  line-height: 1.6;
}

.featured-empty button {
  display: inline-flex;
  min-height: 32px;
  align-items: center;
  gap: 0.35rem;
  padding: 0 0.75rem;
  color: var(--nn-room-active-text);
  font: inherit;
  font-size: 0.72rem;
  cursor: pointer;
  background: var(--nn-room-active);
  border: 0;
  border-radius: 999px;
  transition:
    filter 0.2s ease,
    transform 0.2s var(--nn-room-ease);
}

@media (hover: hover) and (pointer: fine) {
  .featured-lead:hover {
    border-color: color-mix(in srgb, var(--circle-accent) 28%, var(--nn-room-line));
    transform: translateY(-2px);
  }

  .featured-lead:hover .featured-image {
    transform: scale(1.025);
  }

  .featured-small:hover {
    background: color-mix(in srgb, var(--nn-room-card) 94%, var(--circle-accent));
    border-color: color-mix(in srgb, var(--circle-accent) 25%, var(--nn-room-line));
    transform: translateY(-2px);
  }

  .author-row:hover,
  .featured-small a:hover {
    opacity: 0.78;
  }

  .featured-empty button:hover {
    filter: brightness(1.05);
    transform: translateY(-1px);
  }
}

.featured-empty button:active {
  transform: scale(0.97);
}

@media (max-width: 760px) {
  .featured-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .featured-lead {
    min-height: 220px;
  }

  .featured-lead:hover,
  .featured-small:hover,
  .featured-empty button:hover,
  .featured-lead:hover .featured-image {
    transform: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .featured-section,
  .featured-small,
  .featured-lead,
  .featured-image {
    animation: none;
    transition: none;
  }

  .featured-lead:hover,
  .featured-small:hover,
  .featured-empty button:hover,
  .featured-empty button:active,
  .featured-lead:hover .featured-image {
    transform: none;
  }
}
</style>
