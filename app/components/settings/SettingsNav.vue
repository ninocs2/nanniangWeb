<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { KeyRound, UserRoundCog } from 'lucide-vue-next'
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
      <UserRoundCog :size="16" />
      <span>公开资料</span>
    </NuxtLink>
    <NuxtLink
      to="/settings/account"
      class="settings-nav-link"
      active-class="active"
    >
      <KeyRound :size="16" />
      <span>账户</span>
    </NuxtLink>
  </nav>
</template>

<style scoped>
.settings-nav {
  display: grid;
  position: fixed;
  top: 2rem;
  left: calc(var(--side-menu-width, 240px) + 2rem);
  z-index: 2;
  align-self: start;
  align-content: start;
  gap: 0.3rem;
  width: 210px;
  max-width: 100%;
  padding: 0.3rem;
  background: #0b1220;
  border: 1px solid rgb(148 163 184 / 14%);
  border-radius: 11px;
}

.settings-nav-link {
  display: inline-flex;
  min-height: 36px;
  align-items: center;
  justify-content: flex-start;
  gap: 0.55rem;
  padding: 0 0.85rem;
  color: #94a3b8;
  font-size: 0.82rem;
  font-weight: 600;
  text-decoration: none;
  white-space: nowrap;
  border-radius: 8px;
  transition:
    color 0.18s ease,
    background-color 0.18s ease;
}

.settings-nav-link:hover {
  color: #e2e8f0;
  background: #172033;
}

.settings-nav-link.active {
  color: #eff6ff;
  background: #1d4ed8;
}

@media (max-width: 720px) {
  .settings-nav {
    position: static;
    width: 100%;
  }
}
</style>
