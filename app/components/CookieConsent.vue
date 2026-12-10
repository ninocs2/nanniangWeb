<script setup lang="ts">
const { needsConsent, save } = useCookieSettings()
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <Teleport to="body">
    <Transition name="cookie-pop">
      <div
        v-if="needsConsent"
        class="cookie-overlay"
      >
        <section
          class="cookie-pop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cookie-consent-title"
        >
          <div class="cookie-pop-inner">
            <h2 id="cookie-consent-title">
              我们使用 Cookie
            </h2>
            <p>
              男娘网会在这台浏览器里保存少量 Cookie，用来维持登录，并记住你的页面设置。我们不投放广告，也不用 Cookie 跟踪你去过的其他网站。
            </p>
            <p>
              你可以接受全部，或只保留登录所需的必要 Cookie。这个选择会保存大约 400 天，之后仍可在页面底部的 Cookie 里修改。详情见
              <a href="/protocal/privacyPolicy.html">隐私政策</a>。
            </p>
            <ul>
              <li>
                <div>
                  <strong>必要 Cookie</strong>
                  <em>始终开启</em>
                </div>
                <span>记住登录状态。清掉后需要重新登录，因此不能关闭。</span>
              </li>
              <li>
                <div>
                  <strong>偏好 Cookie</strong>
                  <em>可选</em>
                </div>
                <span>记住动态是网格还是列表，以及深色或浅色。关闭后按默认方式显示，不影响浏览和发动态。</span>
              </li>
            </ul>
            <div class="cookie-pop-actions">
              <button
                type="button"
                @click="save(false)"
              >
                仅必要
              </button>
              <button
                type="button"
                class="cookie-pop-accept"
                @click="save(true)"
              >
                全部接受
              </button>
            </div>
          </div>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.cookie-overlay {
  display: flex;
  position: fixed;
  inset: 0;
  z-index: 2300;
  align-items: flex-end;
  background: rgb(0 0 0 / 92%);
}

.cookie-pop {
  width: 100%;
  max-height: min(82dvh, 720px);
  padding: 1.6rem 1.5rem calc(1.35rem + env(safe-area-inset-bottom));
  overflow: auto;
  color: var(--nn-text-soft);
  background: var(--nn-surface);
  border: 1px solid var(--nn-line);
  border-bottom: 0;
  border-radius: 20px 20px 0 0;
  box-shadow: 0 -18px 50px rgb(0 0 0 / 45%);
}

.cookie-pop-inner {
  width: min(100%, 1080px);
  margin: 0 auto;
}

.cookie-pop h2 {
  margin: 0;
  color: var(--nn-text);
  font-size: 1.55rem;
  font-weight: 700;
}

.cookie-pop p {
  margin: 0.75rem 0 0;
  font-size: 0.98rem;
  line-height: 1.75;
}

.cookie-pop ul {
  display: grid;
  gap: 0.7rem;
  margin: 1.15rem 0 0;
  padding: 0;
  list-style: none;
}

.cookie-pop li {
  padding: 0.9rem 1rem;
  background: var(--nn-well);
  border-radius: 12px;
}

.cookie-pop li div {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.cookie-pop li strong {
  color: var(--nn-text);
  font-size: 0.95rem;
}

.cookie-pop li em {
  color: var(--nn-text-muted);
  font-size: 0.78rem;
  font-style: normal;
  font-weight: 650;
}

.cookie-pop li span {
  display: block;
  margin-top: 0.35rem;
  color: var(--nn-text-muted);
  font-size: 0.88rem;
  line-height: 1.65;
}

.cookie-pop a {
  color: var(--nn-sky);
  font-weight: 650;
  text-decoration: none;
}

.cookie-pop a:hover {
  text-decoration: underline;
}

.cookie-pop-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.65rem;
  margin-top: 1.45rem;
}

.cookie-pop-actions button {
  min-width: 112px;
  min-height: 48px;
  padding: 0 1.35rem;
  color: var(--nn-text);
  font: inherit;
  font-size: 1rem;
  font-weight: 650;
  cursor: pointer;
  background: var(--nn-fill);
  border: 1px solid var(--nn-line);
  border-radius: 12px;
}

.cookie-pop-actions button:hover {
  background: var(--nn-fill-hover);
}

.cookie-pop-actions .cookie-pop-accept {
  color: var(--nn-ink);
  background: var(--nn-brand);
  border-color: transparent;
}

.cookie-pop-actions .cookie-pop-accept:hover {
  background: var(--nn-brand);
  filter: brightness(1.05);
}

.cookie-pop-enter-active,
.cookie-pop-leave-active {
  transition: opacity 0.18s ease;
}

.cookie-pop-enter-active .cookie-pop,
.cookie-pop-leave-active .cookie-pop {
  transition: opacity 0.18s ease, transform 0.18s ease;
}

.cookie-pop-enter-from,
.cookie-pop-leave-to {
  opacity: 0;
}

.cookie-pop-enter-from .cookie-pop,
.cookie-pop-leave-to .cookie-pop {
  transform: translateY(100%);
}

@media (min-width: 800px) {
  .cookie-pop ul {
    grid-template-columns: 1fr 1fr;
  }
}

@media (max-width: 640px) {
  .cookie-pop {
    padding: 1.25rem 1rem calc(1.1rem + env(safe-area-inset-bottom));
  }

  .cookie-pop-actions {
    flex-direction: column-reverse;
  }

  .cookie-pop-actions button {
    width: 100%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .cookie-pop-enter-active,
  .cookie-pop-leave-active,
  .cookie-pop-enter-active .cookie-pop,
  .cookie-pop-leave-active .cookie-pop {
    transition: none;
  }
}
</style>
