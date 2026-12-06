<script setup lang="ts">
const currentYear = new Date().getFullYear()
const cookieOpen = ref(false)
</script>

<template>
  <footer class="site-footer">
    <div class="site-footer-bar">
      <div class="site-footer-start">
        <NuxtLink
          to="/"
          class="site-footer-mark"
          aria-label="男娘网首页"
        >
          <img
            src="/emoji_u1f365.svg"
            alt=""
            width="28"
            height="28"
          >
        </NuxtLink>
        <a
          class="site-footer-link"
          href="https://github.com/ninocs2/nanniangWeb"
          target="_blank"
          rel="noopener noreferrer"
        >
          <svg
            viewBox="0 0 16 16"
            aria-hidden="true"
          >
            <path
              fill="currentColor"
              d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82A7.68 7.68 0 0 1 8 4.77c.68.003 1.36.092 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z"
            />
          </svg>
          开源
        </a>
        <a
          class="site-footer-link"
          href="https://x.com/ernai5200"
          target="_blank"
          rel="noopener noreferrer"
        >
          <svg
            viewBox="0 0 16 16"
            aria-hidden="true"
          >
            <path
              fill="currentColor"
              d="M9.47 6.77 14.7.5h-1.24L8.92 5.89 4.86.5H.5l5.5 8.01L.5 15.5h1.24l4.8-5.59 4.28 5.59h4.36L9.47 6.77Zm-1.7 1.98-.55-.8L2.2 1.48h1.9l3.56 5.1.56.8 4.64 6.64h-1.9L7.77 8.75Z"
            />
          </svg>
          原作者
        </a>
        <span class="site-footer-copy">© {{ currentYear }}</span>
      </div>

      <nav
        class="site-footer-legal"
        aria-label="协议"
      >
        <a href="/protocal/privacyPolicy.html">隐私政策</a>
        <a href="/protocal/agreement.html">用户协议</a>
        <button
          type="button"
          @click="cookieOpen = true"
        >
          Cookie
        </button>
      </nav>
    </div>
    <CookieSettingsDialog v-model:open="cookieOpen" />
  </footer>
</template>

<style scoped>
.site-footer {
  padding: 0.85rem 1.25rem;
  color: var(--nn-text-muted);
  font-size: 0.8rem;
  background: var(--nn-canvas);
  border-top: 1px solid var(--nn-line);
}

.site-footer-bar {
  display: flex;
  width: min(100%, 1200px);
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem 1.25rem;
  margin: 0 auto;
}

.site-footer-start,
.site-footer-legal {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}

.site-footer-mark {
  display: inline-flex;
  margin-right: 0.35rem;
  border-radius: 8px;
}

.site-footer-mark img {
  display: block;
  width: 28px;
  height: 28px;
}

.site-footer-link,
.site-footer-legal a,
.site-footer-legal button {
  display: inline-flex;
  min-height: 32px;
  align-items: center;
  gap: 0.35rem;
  padding: 0 0.55rem;
  color: var(--nn-text-muted);
  font: inherit;
  font-size: 0.8rem;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 8px;
}

.site-footer-link svg {
  width: 14px;
  height: 14px;
  flex: 0 0 auto;
}

.site-footer-link:hover,
.site-footer-legal a:hover,
.site-footer-legal button:hover {
  color: var(--nn-text);
  background: var(--nn-fill);
}

.site-footer-copy {
  margin-left: 0.35rem;
  font-size: 0.75rem;
}

@media (max-width: 640px) {
  .site-footer {
    padding: 0.75rem 1rem 0.9rem;
  }

  .site-footer-bar {
    align-items: flex-start;
    flex-direction: column;
  }

  .site-footer-copy {
    margin-left: 0.15rem;
  }
}
</style>
