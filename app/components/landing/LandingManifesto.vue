<script setup lang="ts">
const { t } = useI18n()

/** 品牌理念三条：只保留序号与 i18n 键，标题和说明都交给 `t()` 渲染。 */
const principles = [
  {
    index: '01',
    titleKey: 'landing.manifesto.principles.freedom.title',
    noteKey: 'landing.manifesto.principles.freedom.note'
  },
  {
    index: '02',
    titleKey: 'landing.manifesto.principles.identity.title',
    noteKey: 'landing.manifesto.principles.identity.note'
  },
  {
    index: '03',
    titleKey: 'landing.manifesto.principles.respect.title',
    noteKey: 'landing.manifesto.principles.respect.note'
  }
]
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <section
    class="manifesto"
    aria-labelledby="home-manifesto-title"
  >
    <span
      class="manifesto__quote"
      aria-hidden="true"
    >“</span>

    <div class="manifesto__inner">
      <div class="manifesto__lead">
        <p
          class="manifesto__eyebrow"
          data-reveal
        >
          <span class="manifesto__index">01</span>
          <span class="manifesto__eyebrow-line" />
          <span>{{ t('landing.manifesto.eyebrow') }}</span>
        </p>

        <h2
          id="home-manifesto-title"
          class="manifesto__title"
          data-reveal
          style="--reveal-delay: 80ms"
        >
          <span>{{ t('landing.manifesto.titleLead') }}</span>
          <em>{{ t('landing.manifesto.titleAccent') }}</em>
        </h2>

        <span
          class="manifesto__flag"
          aria-hidden="true"
        />

        <p
          class="manifesto__text"
          data-reveal
          style="--reveal-delay: 160ms"
        >
          {{ t('landing.manifesto.text') }}
        </p>
      </div>

      <ul class="manifesto__principles">
        <li
          v-for="(item, index) in principles"
          :key="item.index"
          class="manifesto__principle"
          data-reveal
          :style="{ '--reveal-delay': `${120 + index * 80}ms` }"
        >
          <span class="manifesto__principle-index">{{ item.index }}</span>
          <span class="manifesto__principle-copy">
            <strong>{{ t(item.titleKey) }}</strong>
            <small>{{ t(item.noteKey) }}</small>
          </span>
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.manifesto {
  position: relative;
  overflow: clip;
  padding: clamp(3.5rem, 7.5vw, 6.5rem) 0;
  background:
    linear-gradient(
      180deg,
      color-mix(in srgb, var(--nn-sky) 5%, transparent),
      transparent 62%
    );
  border-top: 1px solid var(--nn-line);
}

.manifesto__inner {
  display: grid;
  position: relative;
  z-index: 1;
  width: min(100%, var(--lp-max, 1240px));
  grid-template-columns: minmax(0, 1fr) minmax(240px, 300px);
  align-items: start;
  gap: clamp(2.5rem, 5vw, 5rem);
  margin: 0 auto;
  padding: 0 var(--lp-gutter, 2rem);
}

.manifesto__quote {
  position: absolute;
  top: -1.5rem;
  right: 4%;
  z-index: 0;
  color: var(--nn-text);
  font-family: Georgia, "Songti SC", serif;
  font-size: clamp(11rem, 20vw, 20rem);
  line-height: 1;
  opacity: 0.035;
  pointer-events: none;
  user-select: none;
}

.manifesto__eyebrow {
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

.manifesto__index {
  color: var(--nn-sky);
}

.manifesto__eyebrow-line {
  width: 28px;
  height: 1px;
  background: var(--nn-line-sky);
}

.manifesto__title {
  display: grid;
  gap: 0.08em;
  margin: clamp(1.1rem, 2vw, 1.6rem) 0 0;
  color: var(--nn-text);
  font-size: clamp(2rem, 3.9vw, 3.5rem);
  font-weight: 740;
  line-height: 1.28;
  letter-spacing: -0.03em;
}

.manifesto__title em {
  color: var(--nn-pink);
  font-style: normal;
}

.manifesto__flag {
  display: block;
  width: clamp(88px, 9vw, 124px);
  height: 4px;
  margin-top: clamp(1.2rem, 2vw, 1.7rem);
  background: var(--nn-brand);
  border-radius: 999px;
}

.manifesto__text {
  max-width: 34rem;
  margin: clamp(1.1rem, 2vw, 1.5rem) 0 0;
  color: var(--nn-text-soft);
  font-size: clamp(0.94rem, 1.1vw, 1.02rem);
  line-height: 1.9;
}

.manifesto__principles {
  display: grid;
  gap: 0;
  margin: clamp(0.35rem, 2vw, 1.6rem) 0 0;
  padding: 0;
  list-style: none;
  border-top: 1px solid var(--nn-line);
}

.manifesto__principle {
  display: grid;
  grid-template-columns: 30px minmax(0, 1fr);
  gap: 0.7rem;
  padding: 1.05rem 0;
  border-bottom: 1px solid var(--nn-line);
}

.manifesto__principle-index {
  padding-top: 0.15rem;
  color: var(--nn-text-muted);
  font-family: var(--lp-mono, ui-monospace, "SFMono-Regular", "Cascadia Mono", monospace);
  font-size: 0.66rem;
  letter-spacing: 0.1em;
}

.manifesto__principle-copy {
  display: grid;
  gap: 0.24rem;
}

.manifesto__principle-copy strong {
  color: var(--nn-text);
  font-size: 0.92rem;
  font-weight: 680;
  letter-spacing: 0.01em;
}

.manifesto__principle-copy small {
  color: var(--nn-text-muted);
  font-size: 0.78rem;
  line-height: 1.6;
}

@media (max-width: 900px) {
  .manifesto__inner {
    grid-template-columns: minmax(0, 1fr);
    gap: 2rem;
  }

  .manifesto__principles {
    margin-top: 0;
  }

  .manifesto__title {
    font-size: clamp(1.9rem, 6vw, 2.9rem);
  }
}

@media (max-width: 640px) {
  .manifesto {
    padding: 3rem 0;
  }

  .manifesto__quote {
    display: none;
  }

  .manifesto__title {
    font-size: clamp(1.78rem, 8.2vw, 2.3rem);
    line-height: 1.36;
  }

  .manifesto__eyebrow {
    font-size: 0.64rem;
    letter-spacing: 0.12em;
  }

  .manifesto__text {
    font-size: 0.92rem;
    line-height: 1.8;
  }

  .manifesto__principle {
    grid-template-columns: 26px minmax(0, 1fr);
    padding: 0.9rem 0;
  }
}

:global(html.light .manifesto__title em) {
  color: var(--nn-pink-deep);
}

:global(html.light .manifesto__quote) {
  opacity: 0.05;
}
</style>
