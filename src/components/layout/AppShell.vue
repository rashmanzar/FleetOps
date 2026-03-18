<script setup>
import { onMounted, ref, inject, watch } from 'vue'
import { useRouter } from 'vue-router'
import AppHeader from './AppHeader.vue'
import AppFooter from './AppFooter.vue'
import { getDashboardSummary } from '../../services/fleetService'

const router = useRouter()
const logout = inject('logout')
const currentUser = inject('currentUser')

watch(
  currentUser,
  (user) => {
    if (user?.role === 'ops_manager') {
      router.replace('/ops')
    } else if (user?.role === 'maintenance_team') {
      router.replace('/maintenance')
    } else if (user?.role === 'mechanic') {
      router.replace('/mechanic')
    } else if (user?.role === 'parts_clerk') {
      router.replace('/parts-clerk')
    }
  },
  { immediate: true }
)
const summary = ref({
  totalVehicles: 0,
  totalDrivers: 0,
  activeTrips: 0,
})

const loading = ref(true)

onMounted(async () => {
  summary.value = await getDashboardSummary()
  loading.value = false
})
</script>

<template>
  <div class="app-shell">
    <AppHeader @logout="logout?.()" />

    <main class="app-main" v-if="!currentUser">
      <section class="summary-cards">
        <article class="summary-card">
          <h2>Vehicles</h2>
          <p class="summary-metric">
            {{ loading ? '—' : summary.totalVehicles }}
          </p>
        </article>
        <article class="summary-card">
          <h2>Drivers</h2>
          <p class="summary-metric">
            {{ loading ? '—' : summary.totalDrivers }}
          </p>
        </article>
        <article class="summary-card">
          <h2>Active trips</h2>
          <p class="summary-metric">
            {{ loading ? '—' : summary.activeTrips }}
          </p>
        </article>
      </section>

      <section class="placeholder-content">
        <p>
          This area will hold your FleetOps dashboards, tables, and detail
          views. We are already pulling data via the service layer and mock
          JSON, so you can extend from here.
        </p>
      </section>
    </main>

    <AppFooter />
  </div>
</template>

<style scoped>
.app-shell {
  width: 100%;
  max-width: 1126px;
  margin: 0 auto;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background: var(--bg);
}

.app-main {
  flex: 1;
  padding: 16px 24px 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.summary-cards {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.summary-card {
  padding: 14px 16px;
  border-radius: 12px;
  background: var(--surface, #ffffff);
  border: 1px solid var(--color-border-primary);
}

.summary-card h2 {
  margin: 0 0 4px;
  font-size: 0.8rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--text-muted, #6b7280);
}

.summary-metric {
  margin: 0;
  font-size: 1.4rem;
  font-weight: 600;
  color: var(--text-h);
}

.placeholder-content {
  flex: 1;
  border-radius: 12px;
  border: 1px dashed var(--color-border-primary);
  background: rgba(139, 92, 246, 0.02);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  font-size: 0.85rem;
  color: var(--text-muted, #6b7280);
}
</style>

