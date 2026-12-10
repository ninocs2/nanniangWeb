<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { Feather, SquarePen } from 'lucide-vue-next'

withDefaults(defineProps<{
  publishTo: string
  isLoggedIn: boolean
  avatarUrl?: string
}>(), {
  avatarUrl: ''
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <NuxtLink
    :to="publishTo"
    class="home-composer"
    :aria-label="isLoggedIn ? '发布新动态' : '登录后发布动态'"
  >
    <span class="home-composer-avatar-wrap">
      <img
        v-if="isLoggedIn && avatarUrl"
        :src="avatarUrl"
        alt=""
        class="home-composer-avatar"
        width="40"
        height="40"
        loading="lazy"
        decoding="async"
      >
      <span
        v-else
        class="home-composer-avatar home-composer-avatar--guest"
      >
        <Feather
          :size="17"
          aria-hidden="true"
        />
      </span>
    </span>

    <span class="home-composer-copy">
      <strong>{{ isLoggedIn ? '分享此刻的心情…' : '登录后，分享你的此刻…' }}</strong>
      <small>{{ isLoggedIn ? '一句话、几张照片，就能开始。' : '这里欢迎每一种真实的你。' }}</small>
    </span>

    <span class="home-composer-action">
      <SquarePen
        :size="15"
        aria-hidden="true"
      />
      {{ isLoggedIn ? '发动态' : '去登录' }}
    </span>
  </NuxtLink>
</template>

<style scoped>
.home-composer {
  display: flex;
  min-height: 68px;
  align-items: center;
  gap: 0.7rem;
  padding: 0.7rem 0.85rem;
  color: inherit;
  text-decoration: none;
  background: var(--nn-panel);
  border: 1px solid var(--nn-line);
  border-radius: 16px;
  transition:
    background-color 0.16s ease,
    border-color 0.16s ease;
}

.home-composer:hover {
  background: var(--nn-surface);
  border-color: var(--nn-line-sky);
}

.home-composer-avatar-wrap {
  display: block;
  width: 40px;
  height: 40px;
  flex: 0 0 auto;
}

.home-composer-avatar {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  background: var(--nn-well);
  border-radius: 50%;
}

.home-composer-avatar--guest {
  display: grid;
  color: var(--nn-sky);
  background: rgb(91 206 250 / 10%);
  border: 1px solid var(--nn-line-sky);
  place-items: center;
}

.home-composer-copy {
  display: grid;
  min-width: 0;
  flex: 1 1 auto;
  gap: 0.12rem;
}

.home-composer-copy strong,
.home-composer-copy small {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.home-composer-copy strong {
  color: var(--nn-text-soft);
  font-size: 0.9rem;
  font-weight: 600;
}

.home-composer-copy small {
  color: var(--nn-text-muted);
  font-size: 0.74rem;
}

.home-composer-action {
  display: inline-flex;
  min-height: 34px;
  flex: 0 0 auto;
  align-items: center;
  gap: 0.3rem;
  padding: 0 0.8rem;
  color: var(--nn-sky);
  font-size: 0.78rem;
  font-weight: 650;
  background: rgb(91 206 250 / 10%);
  border: 1px solid rgb(91 206 250 / 26%);
  border-radius: 999px;
}

.home-composer:hover .home-composer-action {
  color: var(--nn-text);
  background: rgb(91 206 250 / 18%);
  border-color: var(--nn-line-sky);
}

@media (max-width: 720px) {
  .home-composer {
    min-height: 62px;
    gap: 0.6rem;
    padding: 0.6rem 0.7rem;
    border-radius: 14px;
  }

  .home-composer-avatar-wrap {
    width: 36px;
    height: 36px;
  }

  .home-composer-copy small {
    display: none;
  }

  .home-composer-action {
    min-height: 32px;
    padding: 0 0.7rem;
    font-size: 0.75rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .home-composer {
    transition: none;
  }
}
</style>
