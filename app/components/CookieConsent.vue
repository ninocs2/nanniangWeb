<script setup lang="ts">
import { COOKIE_SETTINGS_MAX_AGE } from '@/composables/ui/useCookieSettings'
import { useLocaleIntl } from '@/composables/i18n/useContentLocale'

const { t } = useI18n()
const { formatNumber } = useLocaleIntl()
const { needsConsent, save } = useCookieSettings()

// Cookie 有效期（天）：与 useCookieSettings 写入的 maxAge 保持同一来源，不写死文案数字。
const consentDays = computed(() => formatNumber(COOKIE_SETTINGS_MAX_AGE / (60 * 60 * 24)))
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
              {{ t('misc.cookieConsent.title') }}
            </h2>
            <p>
              {{ t('misc.cookieConsent.description', { site: t('common.siteName') }) }}
            </p>
            <p>
              {{ t('misc.cookieConsent.preferencesNote', { days: consentDays }) }}
              <a href="/protocal/privacyPolicy.html">{{ t('misc.cookieConsent.privacyPolicy') }}</a>{{ t('misc.cookieConsent.privacySuffix') }}
            </p>
            <ul>
              <li>
                <div>
                  <strong>{{ t('misc.cookieConsent.necessaryName') }}</strong>
                  <em>{{ t('misc.cookieConsent.necessaryState') }}</em>
                </div>
                <span>{{ t('misc.cookieConsent.necessaryDescription') }}</span>
              </li>
              <li>
                <div>
                  <strong>{{ t('misc.cookieConsent.preferenceName') }}</strong>
                  <em>{{ t('misc.cookieConsent.preferenceState') }}</em>
                </div>
                <span>{{ t('misc.cookieConsent.preferenceDescription') }}</span>
              </li>
            </ul>
            <div class="cookie-pop-actions">
              <button
                type="button"
                @click="save(false)"
              >
                {{ t('misc.cookieConsent.necessaryOnly') }}
              </button>
              <button
                type="button"
                class="cookie-pop-accept"
                @click="save(true)"
              >
                {{ t('misc.cookieConsent.acceptAll') }}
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
