<script setup lang="ts">
import { MapPin, Sparkles } from 'lucide-vue-next'

const items = [
  {
    id: 'dglab',
    title: '郊狼连接 DG-LAB',
    note: '把设备和社区账号连接起来。还在开发，暂时还不能用。',
    icon: 'dglab'
  },
  {
    id: 'checkin',
    title: '地图打卡',
    note: '去过的地方，以后可以留在聚集地上。',
    icon: 'map'
  },
  {
    id: 'more',
    title: '更多兴趣连接',
    note: '围绕兴趣的更多连接方式，还在设计。',
    icon: 'more'
  }
]
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <section
    class="roadmap"
    aria-labelledby="home-roadmap-title"
  >
    <div class="roadmap__inner">
      <header class="roadmap__head">
        <div>
          <p
            class="roadmap__eyebrow"
            data-reveal
          >
            <span class="roadmap__index">06</span>
            <span class="roadmap__eyebrow-line" />
            <span>正在建设 · BUILDING</span>
          </p>
          <h2
            id="home-roadmap-title"
            data-reveal
            style="--reveal-delay: 60ms"
          >
            有些能力，还在路上。
          </h2>
        </div>
        <p
          class="roadmap__note"
          data-reveal
          style="--reveal-delay: 120ms"
        >
          下面这些还没有上线。做好了，会出现在这里。
        </p>
      </header>

      <ul class="roadmap__list">
        <li
          v-for="(item, index) in items"
          :key="item.id"
          class="roadmap__item"
          data-reveal
          :style="{ '--reveal-delay': `${80 + index * 90}ms` }"
        >
          <div class="roadmap__item-head">
            <span class="roadmap__status">开发中</span>
            <span class="roadmap__num">{{ `0${index + 1}` }}</span>
          </div>

          <span
            class="roadmap__icon"
            aria-hidden="true"
          >
            <img
              v-if="item.icon === 'dglab'"
              src="/dglab.webp"
              alt=""
              width="28"
              height="28"
              loading="lazy"
            >
            <MapPin
              v-else-if="item.icon === 'map'"
              :size="20"
            />
            <Sparkles
              v-else
              :size="20"
            />
          </span>

          <h3>{{ item.title }}</h3>
          <p>{{ item.note }}</p>
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.roadmap {
  padding: clamp(3.5rem, 7vw, 6.25rem) 0;
}

.roadmap__inner {
  width: min(100%, var(--lp-max, 1240px));
  margin: 0 auto;
  padding: 0 var(--lp-gutter, 2rem);
}

.roadmap__head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1.5rem;
  margin-bottom: clamp(1.5rem, 3vw, 2.5rem);
}

.roadmap__eyebrow {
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

.roadmap__index {
  color: var(--nn-sky);
}

.roadmap__eyebrow-line {
  width: 28px;
  height: 1px;
  background: var(--nn-line-sky);
}

.roadmap__head h2 {
  margin: clamp(0.75rem, 1.5vw, 1.1rem) 0 0;
  color: var(--nn-text);
  font-size: clamp(1.8rem, 3.1vw, 2.85rem);
  font-weight: 740;
  line-height: 1.3;
  letter-spacing: -0.028em;
}

.roadmap__note {
  max-width: 18rem;
  margin: 0 0 0.35rem;
  color: var(--nn-text-muted);
  font-size: 0.8rem;
  line-height: 1.7;
}

.roadmap__list {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: clamp(1.5rem, 3.5vw, 3.25rem);
  margin: 0;
  padding: 0;
  list-style: none;
}

.roadmap__item {
  min-width: 0;
  padding-top: 1.1rem;
  border-top: 1px solid var(--nn-line);
}

.roadmap__item-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.roadmap__status {
  display: inline-flex;
  height: 24px;
  align-items: center;
  padding: 0 0.55rem;
  color: var(--nn-pink);
  font-size: 0.64rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  background: rgb(245 169 184 / 10%);
  border: 1px solid var(--nn-line-pink);
  border-radius: 999px;
}

.roadmap__num {
  color: var(--nn-text-muted);
  font-family: var(--lp-mono, ui-monospace, "SFMono-Regular", "Cascadia Mono", monospace);
  font-size: 0.64rem;
  letter-spacing: 0.12em;
}

.roadmap__icon {
  display: grid;
  width: 40px;
  height: 40px;
  margin-top: clamp(1rem, 2vw, 1.4rem);
  background: var(--nn-fill);
  border: 1px solid var(--nn-line);
  border-radius: 12px;
  place-items: center;
}

.roadmap__icon img {
  width: 26px;
  height: 26px;
  object-fit: cover;
  border-radius: 7px;
}

.roadmap__icon :deep(svg) {
  color: var(--nn-sky);
}

.roadmap__item h3 {
  margin: 0.85rem 0 0;
  color: var(--nn-text);
  font-size: 1.02rem;
  font-weight: 700;
  letter-spacing: -0.01em;
}

.roadmap__item p {
  margin: 0.45rem 0 0;
  color: var(--nn-text-muted);
  font-size: 0.84rem;
  line-height: 1.75;
}

@media (max-width: 900px) {
  .roadmap__head {
    align-items: flex-start;
    flex-direction: column;
    gap: 0.9rem;
  }

  .roadmap__note {
    max-width: 32rem;
    margin: 0;
  }

  .roadmap__list {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
  }

  .roadmap__item {
    padding: 1.15rem 0;
    border-top: 1px solid var(--nn-line);
  }

  .roadmap__item p {
    max-width: 32rem;
  }
}

@media (max-width: 640px) {
  .roadmap {
    padding: 3rem 0;
  }

  .roadmap__head h2 {
    font-size: clamp(1.6rem, 7.4vw, 2.1rem);
    line-height: 1.38;
  }

  .roadmap__item h3 {
    font-size: 0.96rem;
  }
}

:global(html.light .roadmap__status) {
  color: var(--nn-pink-deep);
}
</style>
