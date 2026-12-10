<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { ChevronRight } from 'lucide-vue-next'
import { publicProfilePath } from '@/api/users'
import type { HomeFeedAuthor } from '@/types/home'

const props = withDefaults(defineProps<{
  authors: HomeFeedAuthor[]
  defaultAvatar: string
  loading?: boolean
}>(), {
  loading: false
})

const failedAvatars = reactive(new Set<string>())

const avatarFor = (author: HomeFeedAuthor): string => {
  if (failedAvatars.has(author.account)) return props.defaultAvatar
  return author.avatarUrl || props.defaultAvatar
}

const handleAvatarError = (account: string) => {
  failedAvatars.add(account)
}
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <section
    v-if="loading || authors.length"
    class="rail-section rail-authors"
  >
    <div class="rail-title-row">
      <h2 class="rail-title">
        最近活跃
      </h2>
      <NuxtLink
        to="/discover"
        class="rail-hint"
      >
        发现更多
        <ChevronRight
          :size="13"
          aria-hidden="true"
        />
      </NuxtLink>
    </div>

    <div
      v-if="loading"
      class="author-list"
      role="status"
      aria-live="polite"
    >
      <span class="sr-only">正在加载最近活跃的用户</span>
      <div
        v-for="index in 3"
        :key="index"
        class="author-row author-row--skeleton"
        aria-hidden="true"
      >
        <span class="nn-skeleton author-avatar" />
        <span class="author-copy">
          <span class="nn-skeleton author-skeleton-name" />
          <span class="nn-skeleton author-skeleton-handle" />
        </span>
      </div>
    </div>

    <ul
      v-else
      class="author-list"
    >
      <li
        v-for="author in authors"
        :key="author.account"
      >
        <NuxtLink
          :to="publicProfilePath(author.account)"
          class="author-row"
        >
          <img
            class="author-avatar"
            :src="avatarFor(author)"
            :alt="`${author.name}的头像`"
            width="32"
            height="32"
            loading="lazy"
            decoding="async"
            @error="handleAvatarError(author.account)"
          >
          <span class="author-copy">
            <strong>{{ author.name }}</strong>
            <small>@{{ author.account }}</small>
          </span>
          <ChevronRight
            :size="14"
            aria-hidden="true"
          />
        </NuxtLink>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.rail-authors {
  display: grid;
  gap: 0.55rem;
  padding: 1rem 1.05rem;
}

.rail-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
}

.rail-title {
  margin: 0;
  color: var(--nn-text);
  font-size: 0.86rem;
  font-weight: 680;
}

.rail-hint {
  display: inline-flex;
  align-items: center;
  gap: 0.1rem;
  color: var(--nn-text-muted);
  font-size: 0.72rem;
  text-decoration: none;
}

.rail-hint:hover {
  color: var(--nn-sky);
}

.author-list {
  display: grid;
  gap: 0.15rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.author-row {
  display: flex;
  min-height: 42px;
  align-items: center;
  gap: 0.55rem;
  padding: 0.2rem 0.35rem;
  color: inherit;
  text-decoration: none;
  border-radius: 9px;
  transition: background-color 0.16s ease;
}

.author-row:hover {
  background: var(--nn-fill);
}

.author-row--skeleton:hover {
  background: transparent;
}

.author-avatar {
  width: 32px;
  height: 32px;
  flex: 0 0 auto;
  object-fit: cover;
  background: var(--nn-well);
  border-radius: 50%;
}

.author-row :deep(svg) {
  flex: 0 0 auto;
  color: var(--nn-text-muted);
}

.author-copy {
  display: grid;
  min-width: 0;
  flex: 1 1 auto;
  gap: 0.05rem;
}

.author-copy strong,
.author-copy small {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.author-copy strong {
  color: var(--nn-text);
  font-size: 0.8rem;
  font-weight: 600;
}

.author-copy small {
  color: var(--nn-text-muted);
  font-size: 0.68rem;
}

.author-skeleton-name {
  width: 60%;
  height: 0.68rem;
}

.author-skeleton-handle {
  width: 42%;
  height: 0.56rem;
}

@media (prefers-reduced-motion: reduce) {
  .author-row {
    transition: none;
  }
}
</style>
