<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { CalendarDays, ChevronLeft, Link2, MapPin, Users } from 'lucide-vue-next'
import type { PeopleProfileDetail } from '@/api/people'

/**
 * 人物详情页顶部：横幅封面 + 压在下沿的圆形头像 + 名称 / 别名 / 简介 / 档案要素 / 标签。
 *
 * 名称与头像底部对齐，简介独占一行，移动端自动改为纵向排布。
 */
const props = defineProps<{
  profile: PeopleProfileDetail
}>()

const accent = computed(() => props.profile.categoryAccentColor?.trim() || '')
const initial = computed(() => props.profile.name?.trim().slice(0, 1) || '人')
const categoryPath = computed(() => `/people/${encodeURIComponent(props.profile.categorySlug)}`)

const facts = computed(() => [
  { key: 'category', icon: Link2, label: '分类', value: props.profile.categoryName },
  { key: 'occupation', icon: Users, label: '身份', value: props.profile.occupation },
  { key: 'origin', icon: MapPin, label: '地区', value: props.profile.originPlace },
  { key: 'active', icon: CalendarDays, label: '活跃', value: props.profile.activePeriod }
].filter(item => Boolean(item.value?.trim())))
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes, better-tailwindcss/no-concatenated-classes -->
<template>
  <header
    class="people-profile-hero"
    :style="accent ? { '--people-accent': accent } : undefined"
  >
    <PeopleCover
      variant="hero"
      :src="profile.coverImageUrl"
      :alt="`${profile.name}的横幅封面`"
      :initial="initial"
      :accent="accent"
      eager
    />

    <div class="people-profile-hero-head">
      <PeopleAvatar
        class="people-profile-hero-avatar"
        :src="profile.avatarUrl"
        :name="profile.name"
        size="lg"
        eager
      />

      <div class="people-profile-hero-copy">
        <nav
          class="people-crumb"
          aria-label="面包屑导航"
        >
          <NuxtLink to="/people">人物志</NuxtLink>
          <span aria-hidden="true">/</span>
          <NuxtLink :to="categoryPath">{{ profile.categoryName }}</NuxtLink>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{{ profile.name }}</span>
        </nav>

        <div class="people-profile-hero-title">
          <h1 class="people-page-title">
            {{ profile.name }}
          </h1>
          <span
            v-if="profile.aliasName"
            class="people-profile-hero-alias"
          >{{ profile.aliasName }}</span>
        </div>

        <p
          v-if="profile.headline"
          class="people-profile-hero-headline"
        >
          {{ profile.headline }}
        </p>
      </div>

      <NuxtLink
        :to="categoryPath"
        class="people-profile-hero-back"
      >
        <ChevronLeft :size="14" />
        返回分类
      </NuxtLink>
    </div>

    <dl
      v-if="facts.length"
      class="people-profile-hero-facts"
    >
      <div
        v-for="fact in facts"
        :key="fact.key"
      >
        <dt>
          <component
            :is="fact.icon"
            :size="13"
            aria-hidden="true"
          />
          {{ fact.label }}
        </dt>
        <dd>{{ fact.value }}</dd>
      </div>
    </dl>

    <ul
      v-if="profile.tags.length"
      class="people-profile-hero-tags"
      aria-label="人物标签"
    >
      <li
        v-for="tag in profile.tags"
        :key="tag.id"
      >
        <PeopleTag
          :label="tag.name"
          :color="tag.color"
        />
      </li>
    </ul>
  </header>
</template>

<style scoped>
.people-profile-hero {
  display: flex;
  flex-direction: column;
  gap: var(--people-space-3);
}

.people-profile-hero-head {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: flex-start;
  gap: var(--people-space-4);
}

.people-profile-hero-avatar {
  margin-top: calc(var(--people-avatar-lg) / -2);
}

.people-profile-hero-copy {
  min-width: 0;
  flex: 1 1 auto;
  padding-top: var(--people-space-1);
}

.people-crumb {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.3rem;
  margin-bottom: var(--people-space-1);
  color: var(--people-text-3);
  font-size: var(--people-fs-meta);
}

.people-crumb a {
  color: var(--people-text-2);
  text-decoration: none;
  transition: color 0.16s ease;
}

.people-crumb a:hover {
  color: var(--people-accent);
}

.people-crumb span[aria-current] {
  overflow: hidden;
  max-width: 16rem;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--people-text-3);
}

.people-profile-hero-title {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.2rem var(--people-space-3);
}

.people-profile-hero-title .people-page-title {
  font-size: var(--people-fs-hero-title);
}

.people-profile-hero-alias {
  color: var(--people-text-3);
  font-size: var(--people-fs-meta);
}

.people-profile-hero-headline {
  margin: var(--people-space-1) 0 0;
  color: var(--people-text-2);
  font-size: var(--people-fs-body);
  line-height: 1.7;
  overflow-wrap: anywhere;
}

.people-profile-hero-back {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 0.15rem;
  padding: 0.28rem 0.6rem;
  margin-left: auto;
  color: var(--people-text-2);
  font-size: var(--people-fs-meta);
  text-decoration: none;
  border: 1px solid var(--people-line);
  border-radius: var(--people-r-pill);
  transition:
    color 0.16s ease,
    background-color 0.16s ease,
    border-color 0.16s ease;
}

.people-profile-hero-back:hover {
  color: var(--people-text);
  background: var(--people-tag-bg);
  border-color: var(--people-line-2);
}

.people-profile-hero-facts {
  display: flex;
  flex-wrap: wrap;
  gap: var(--people-space-2) var(--people-space-5);
  margin: 0;
}

.people-profile-hero-facts > div {
  display: flex;
  min-width: 0;
  align-items: baseline;
  gap: 0.35rem;
}

.people-profile-hero-facts dt {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  color: var(--people-text-3);
  font-size: 0.72rem;
  white-space: nowrap;
}

.people-profile-hero-facts dd {
  overflow: hidden;
  margin: 0;
  color: var(--people-text-2);
  font-size: 0.8rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.people-profile-hero-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  padding: 0;
  margin: 0;
  list-style: none;
}

.people-profile-hero-tags li {
  min-width: 0;
}

@media (max-width: 900px) {
  .people-profile-hero-head {
    flex-wrap: wrap;
    gap: var(--people-space-3);
  }

  .people-profile-hero-back {
    order: 3;
  }
}

@media (max-width: 640px) {
  .people-profile-hero-head {
    align-items: flex-start;
  }

  .people-profile-hero-copy {
    flex: 1 1 12rem;
  }

  .people-profile-hero-back {
    position: absolute;
    top: 0;
    right: 0;
    margin-left: 0;
  }

  .people-profile-hero-title {
    gap: 0.15rem var(--people-space-2);
  }
}
</style>
