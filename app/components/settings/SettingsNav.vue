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
    >
      <UserRoundCog :size="18" />
      <span>公开资料</span>
    </NuxtLink>
    <NuxtLink
      to="/settings/account"
      class="settings-nav-link"
      active-class="active"
    >
      <KeyRound :size="18" />
      <span>账户</span>
    </NuxtLink>
    <NuxtLink
      to="/settings/privacy"
      class="settings-nav-link"
      active-class="active"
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
  top: 2rem;
  z-index: 2;
  width: 100%;
  max-width: 240px;
  align-self: start;
  align-content: start;
  gap: 0.3rem;
  padding: 0.3rem;
  background: var(--nn-well);
  border: 1px solid rgb(148 163 184 / 14%);
  border-radius: 11px;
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
  border-radius: 8px;
  transition:
    color 0.18s ease,
    background-color 0.18s ease;
}

.settings-nav-link:hover {
  color: var(--nn-text-soft);
  background: var(--nn-surface-hover);
}

.settings-nav-link.active {
  color: var(--nn-text);
  background: rgb(91 206 250 / 14%);
  box-shadow: inset 0 0 0 1px var(--nn-line-sky);
}

@media (max-width: 720px) {
  .settings-nav {
    position: static;
    max-width: none;
    width: 100%;
  }
}
</style>
