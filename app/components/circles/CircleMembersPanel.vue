<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { UsersRound } from 'lucide-vue-next'
import type { InterestCircleMember } from '@/api/interestCircles'
import { formatCircleTime } from '@/utils/interestCircleUi'

defineProps<{
  members: InterestCircleMember[]
  totalCount: number
  hasMore?: boolean
  loading?: boolean
}>()

const emit = defineEmits<{
  loadMore: []
}>()
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <section
    class="members-panel"
    aria-labelledby="member-summary-title"
  >
    <header>
      <div>
        <p>圈内成员</p>
        <h2 id="member-summary-title">
          {{ totalCount > 0 ? `${totalCount} 位成员` : '从你先开始' }}
        </h2>
      </div>
      <UsersRound :size="18" />
    </header>

    <div
      v-if="members.length"
      class="member-list"
    >
      <NuxtLink
        v-for="member in members"
        :key="member.account"
        :to="`/@${member.account}`"
        class="member-item"
      >
        <img
          :src="member.avatarUrl || '/yuban.png'"
          :alt="`${member.userName}的头像`"
          loading="lazy"
        >
        <span>
          <strong>{{ member.userName }}</strong>
          <small>@{{ member.account }} · {{ formatCircleTime(member.joinedAt) }}加入</small>
        </span>
      </NuxtLink>
    </div>

    <p
      v-else
      class="member-empty"
    >
      还没有成员信息。
    </p>

    <button
      v-if="hasMore"
      type="button"
      class="member-more"
      :disabled="loading"
      @click="emit('loadMore')"
    >
      {{ loading ? '加载中' : '更多成员' }}
    </button>
  </section>
</template>

<style scoped>
.members-panel {
  display: grid;
  gap: 0.7rem;
  padding: 1rem;
  background: var(--nn-room-panel);
  border: 1px solid var(--nn-room-line);
  border-radius: 16px;
  animation: nn-room-reveal 430ms var(--nn-room-ease) 400ms both;
}

.members-panel header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem;
  padding-bottom: 0.7rem;
  border-bottom: 1px solid var(--nn-room-line);
}

.members-panel header p,
.members-panel header h2 {
  margin: 0;
}

.members-panel header p {
  color: var(--nn-room-text-dim);
  font-size: 0.68rem;
}

.members-panel header h2 {
  margin-top: 0.2rem;
  color: var(--nn-room-text);
  font-size: 0.96rem;
  font-weight: 620;
}

.members-panel header > :deep(svg) {
  color: var(--nn-room-text-dim);
}

.member-list {
  display: grid;
  gap: 0.2rem;
}

.member-item {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 0.55rem;
  padding: 0.48rem;
  color: inherit;
  text-decoration: none;
  border-radius: 10px;
}

.member-item:hover {
  background: color-mix(in srgb, var(--nn-room-text) 5%, transparent);
}

.member-item img {
  width: 30px;
  height: 30px;
  flex: 0 0 auto;
  object-fit: cover;
  border-radius: 50%;
}

.member-item span {
  display: grid;
  min-width: 0;
  gap: 0.1rem;
}

.member-item strong {
  overflow: hidden;
  color: var(--nn-room-text);
  font-size: 0.72rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.member-item small {
  overflow: hidden;
  color: var(--nn-room-text-dim);
  font-size: 0.6rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.member-empty {
  margin: 0;
  color: var(--nn-room-text-dim);
  font-size: 0.7rem;
}

.member-more {
  justify-self: start;
  min-height: 30px;
  padding: 0 0.7rem;
  color: var(--nn-room-text-soft);
  font: inherit;
  font-size: 0.66rem;
  cursor: pointer;
  background: transparent;
  border: 1px solid var(--nn-room-line);
  border-radius: 999px;
}

.member-more:disabled {
  cursor: wait;
  opacity: 0.5;
}
</style>
