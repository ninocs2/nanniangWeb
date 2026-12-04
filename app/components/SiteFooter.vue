<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
const currentYear = new Date().getFullYear()
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <footer class="site-footer">
    <p>
      © 2026 - {{ currentYear }} 男娘社区 保留所有权利
    </p>
  </footer>
</template>

<style scoped>
.site-footer {
  padding: 1.25rem 1rem;
  color: rgb(148 163 184 / 82%);
  font-size: 0.82rem;
  text-align: center;
  background: var(--nn-canvas);
  border-top: 1px solid rgb(148 163 184 / 12%);
}

.site-footer p {
  margin: 0;
}
</style>
