<script setup>
const emit = defineEmits(['logout'])
</script>

<template>
  <header class="app-header">
    <div class="app-header-left">
      <div class="logo-circle">
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          focusable="false"
          class="truck-icon"
        >
          <rect x="3" y="7" width="9" height="7" rx="1.4" />
          <path
            d="M12 9h4.2c.4 0 .8.2 1 .5l1.4 2.1c.1.2.2.4.2.7V14H12"
          />
          <circle cx="8" cy="15.8" r="1.4" />
          <circle cx="17" cy="15.8" r="1.4" />
        </svg>
      </div>
      <h1 class="app-header-title">FleetOps</h1>
    </div>
    <div class="app-header-right">
      <button type="button" class="logout-btn" @click="emit('logout')">
        Log out
      </button>
    </div>
  </header>
</template>

<style scoped>
.app-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 24px;
  background: var(--surface, #ffffff);
  border-bottom: 1px solid var(--color-border-primary);
}

.app-header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.logo-circle {
  width: 40px;
  height: 40px;
  border-radius: 999px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #2563eb;
}

.truck-icon {
  width: 20px;
  height: 20px;
  fill: none;
  stroke: #ffffff;
  stroke-width: 1.6;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.app-header-title {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 700;
  color: #020617;
  letter-spacing: 0.01em;
}

.app-header-right {
  display: flex;
  align-items: center;
}

.logout-btn {
  padding: 6px 14px;
  border-radius: 0.5rem;
  border: 1px solid #d1d5db;
  background: #ffffff;
  color: #374151;
  font-size: 0.875rem;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.15s, color 0.15s;
}

.logout-btn:hover {
  background: #f3f4f6;
  color: #1f2937;
}
</style>

