<template>
  <footer class="app-footer">
    <span class="app-footer-left">© {{ new Date().getFullYear() }} FleetOps</span>
    <span class="app-footer-right">Prototype · Mock data only</span>
  </footer>
</template>

<style scoped>
.app-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 24px;
  font-size: 0.75rem;
  color: var(--text-muted, #6b7280);
  border-top: 1px solid var(--color-border-primary);
  background: var(--surface, #ffffff);
}

.app-footer-right {
  font-style: italic;
}
</style>

