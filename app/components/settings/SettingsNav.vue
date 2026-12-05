<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { KeyRound, LockKeyhole, UserRoundCog } from 'lucide-vue-next'
</script>

<template>
  <!-- eslint-disable better-tailwindcss/no-unknown-classes -->
  <nav
    class="settings-nav"
    aria-label="设置导航"
  >
    <NuxtLink
      to="/settings/public-profile"
      class="settings-nav-link"
      active-class="active"
      style="--row-index: 0"
    >
      <UserRoundCog :size="18" />
      <span>公开资料</span>
    </NuxtLink>
    <NuxtLink
      to="/settings/account"
      class="settings-nav-link"
      active-class="active"
      style="--row-index: 1"
    >
      <KeyRound :size="18" />
      <span>账户</span>
    </NuxtLink>
    <NuxtLink
      to="/settings/privacy"
      class="settings-nav-link"
      active-class="active"
      style="--row-index: 2"
    >
      <LockKeyhole :size="18" />
      <span>隐私设置</span>
    </NuxtLink>
  </nav>
</template>

<style scoped>
.settings-nav {
  display: grid;
  position: sticky;
  top: 1.5rem;
  z-index: 2;
  width: 100%;
  max-width: 240px;
  align-self: start;
  align-content: start;
  gap: 0.3rem;
  padding: 0.35rem;
  background: var(--nn-surface);
  border: 1px solid var(--nn-line);
  border-radius: var(--nn-radius-md);
}

.settings-nav-link {
  display: inline-flex;
  min-height: 44px;
  align-items: center;
  justify-content: flex-start;
  gap: 0.55rem;
  padding: 0 1rem;
  color: var(--nn-text-muted);
  font-size: 0.9rem;
  font-weight: 600;
  text-decoration: none;
  white-space: nowrap;
  border-radius: 10px;
  transition:
    color 0.16s ease,
    background-color 0.16s ease,
    box-shadow 0.16s ease;
}

.settings-nav-link:hover {
  color: var(--nn-text);
  background: var(--nn-surface-hover);
}

.settings-nav-link:focus-visible {
  outline: 2px solid var(--nn-sky);
  outline-offset: 2px;
}

.settings-nav-link.active {
  color: var(--nn-text);
  background: rgb(91 206 250 / 14%);
  box-shadow: inset 0 0 0 1px var(--nn-line-sky);
}

@media (max-width: 900px) {
  .settings-nav {
    position: sticky;
    top: calc(64px + env(safe-area-inset-top));
    display: flex;
    max-width: none;
    overflow-x: auto;
    scrollbar-width: none;
  }

  .settings-nav::-webkit-scrollbar {
    display: none;
  }

  .settings-nav-link {
    flex: 1 1 0;
    justify-content: center;
    padding: 0 0.75rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .settings-nav-link {
    transition: none;
  }
}
</style>
