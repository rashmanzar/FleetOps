<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { getBusesFiltered, getRoutes, getMaxPartEtaForBus } from '../../services/fleetService'

const router = useRouter()

const dateScope = ref('today') // 'today' | 'tomorrow'
const BUS_TYPE_OPTIONS = [
  'Standard 40ft',
  'Articulated 60ft',
  'Mini Bus / Shuttle',
  'Wheelchair Accessible',
  'Electric Bus',
]
const filters = ref({
  busType: [],
  route: [],
})

const summary = ref({
  total: 0,
  operational: 0,
  serviceDueSoon: 0,
  serviceOverdue: 0,
  outOfService: 0,
})
const quickStats = ref({
  fleetUtilization: 0,
  activeRoutes: 0,
  impactedRoutes: 0,
})
const loading = ref(true)
const routeOptions = ref([])
const openDropdown = ref(null)
const busTypeDropdownRef = ref(null)
const routeDropdownRef = ref(null)

function toggleBusType(opt) {
  const a = filters.value.busType
  if (a.includes(opt)) filters.value.busType = a.filter((x) => x !== opt)
  else filters.value.busType = [...a, opt]
}
function toggleRoute(opt) {
  const a = filters.value.route
  if (a.includes(opt)) filters.value.route = a.filter((x) => x !== opt)
  else filters.value.route = [...a, opt]
}
const busTypeLabel = computed(() => {
  const a = filters.value.busType
  if (!a?.length) return 'All'
  if (a.length === 1) return a[0]
  return `${a.length} selected`
})
const routeLabel = computed(() => {
  const a = filters.value.route
  if (!a?.length) return 'All'
  if (a.length === 1) return a[0]
  return `${a.length} selected`
})
function handleClickOutside(e) {
  if (
    openDropdown.value &&
    !busTypeDropdownRef.value?.contains(e.target) &&
    !routeDropdownRef.value?.contains(e.target)
  ) {
    openDropdown.value = null
  }
}
onMounted(() => document.addEventListener('click', handleClickOutside))
onUnmounted(() => document.removeEventListener('click', handleClickOutside))

const todayYmd = computed(() => new Date().toISOString().slice(0, 10))

const todayDateLabel = computed(() => {
  const d = new Date()
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
})

const tomorrowDateLabel = computed(() => {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
})

/** For tomorrow view: effective status — OOS buses with part ETA today or earlier count as Operational tomorrow */
function effectiveFleetStatus(bus) {
  const status = bus.fleetStatus
  if (dateScope.value !== 'tomorrow' || status !== 'Out of Service') return status
  const maxEta = getMaxPartEtaForBus(bus.id)
  if (!maxEta || maxEta > todayYmd.value) return status
  return 'Operational'
}

function loadSummary() {
  loading.value = true
  const f = {}
  if (filters.value.busType?.length) f.busType = filters.value.busType
  if (filters.value.route?.length) f.route = filters.value.route
  getBusesFiltered(f)
    .then((list) => {
      const total = list.length
      const operational = list.filter((b) => effectiveFleetStatus(b) === 'Operational').length
      const serviceDueSoon = list.filter((b) => effectiveFleetStatus(b) === 'Service Due Soon').length
      const serviceOverdue = list.filter((b) => effectiveFleetStatus(b) === 'Service Overdue').length
      const outOfService = list.filter((b) => effectiveFleetStatus(b) === 'Out of Service').length
      summary.value = {
        total,
        operational,
        serviceDueSoon,
        serviceOverdue,
        outOfService,
      }
      const operationalRoutes = new Set(
        list.filter((b) => effectiveFleetStatus(b) === 'Operational').map((b) => b.route)
      )
      const impactedRoutes = new Set(
        list
          .filter(
            (b) =>
              effectiveFleetStatus(b) === 'Service Due Soon' ||
              effectiveFleetStatus(b) === 'Service Overdue' ||
              effectiveFleetStatus(b) === 'Out of Service'
          )
          .map((b) => b.route)
      )
      quickStats.value = {
        fleetUtilization: total ? Math.round((operational / total) * 100) : 0,
        activeRoutes: operationalRoutes.size,
        impactedRoutes: impactedRoutes.size,
      }
    })
    .finally(() => {
      loading.value = false
    })
}

function viewDetails() {
  const query = {}
  if (filters.value.busType?.length) query.busType = filters.value.busType
  if (filters.value.route?.length) query.route = filters.value.route
  router.push({ path: '/ops/buses', query })
}

const inServiceSubtotal = computed(
  () =>
    (summary.value.operational || 0) +
    (summary.value.serviceDueSoon || 0) +
    (summary.value.serviceOverdue || 0)
)

const serviceHealthPct = computed(() => {
  const t = summary.value.total || 0
  if (!t) return { upToDate: 0, soon: 0, overdue: 0, out: 0 }
  return {
    upToDate: Math.round(((summary.value.operational || 0) / t) * 100),
    soon: Math.round(((summary.value.serviceDueSoon || 0) / t) * 100),
    overdue: Math.round(((summary.value.serviceOverdue || 0) / t) * 100),
    out: Math.round(((summary.value.outOfService || 0) / t) * 100),
  }
})

watch(
  () => [filters.value, dateScope.value],
  () => loadSummary(),
  { deep: true }
)

getRoutes().then((r) => {
  routeOptions.value = r
})
loadSummary()
</script>

<template>
  <div class="ops-dashboard">
    <div class="page-header">
      <h1>Ops Dashboard</h1>
      <p class="page-subtitle">Fleet status overview and quick stats for today.</p>
    </div>

    <div class="dashboard-wrapper">
      <div class="date-scope">
        <button
          type="button"
          class="date-scope-btn"
          :class="{ active: dateScope === 'today' }"
          @click="dateScope = 'today'"
        >
          <span class="date-scope-label">Today</span>
          <span class="date-scope-date">{{ todayDateLabel }}</span>
        </button>
        <button
          type="button"
          class="date-scope-btn"
          :class="{ active: dateScope === 'tomorrow' }"
          @click="dateScope = 'tomorrow'"
        >
          <span class="date-scope-label">Tomorrow</span>
          <span class="date-scope-date">{{ tomorrowDateLabel }}</span>
        </button>
      </div>

      <div class="filters-bar">
      <div ref="busTypeDropdownRef" class="filter-group filter-group--dropdown">
        <label>Bus type</label>
        <button
          type="button"
          class="dropdown-trigger"
          :class="{ 'dropdown-trigger--open': openDropdown === 'busType' }"
          @click.stop="openDropdown = openDropdown === 'busType' ? null : 'busType'"
        >
          <span class="dropdown-trigger-label">{{ busTypeLabel }}</span>
          <span class="dropdown-chevron" aria-hidden="true">▼</span>
        </button>
        <div v-show="openDropdown === 'busType'" class="dropdown-panel">
          <label
            v-for="opt in BUS_TYPE_OPTIONS"
            :key="opt"
            class="dropdown-option"
          >
            <input
              type="checkbox"
              :checked="filters.busType.includes(opt)"
              @change="toggleBusType(opt)"
            />
            <span>{{ opt }}</span>
          </label>
        </div>
      </div>
      <div ref="routeDropdownRef" class="filter-group filter-group--dropdown">
        <label>Route</label>
        <button
          type="button"
          class="dropdown-trigger"
          :class="{ 'dropdown-trigger--open': openDropdown === 'route' }"
          @click.stop="openDropdown = openDropdown === 'route' ? null : 'route'"
        >
          <span class="dropdown-trigger-label">{{ routeLabel }}</span>
          <span class="dropdown-chevron" aria-hidden="true">▼</span>
        </button>
        <div v-show="openDropdown === 'route'" class="dropdown-panel">
          <label
            v-for="r in routeOptions"
            :key="r.routeId"
            class="dropdown-option"
          >
            <input
              type="checkbox"
              :checked="filters.route.includes(r.name)"
              @change="toggleRoute(r.name)"
            />
            <span>{{ r.name }}</span>
          </label>
        </div>
      </div>
      </div>

      <div class="dashboard-content">
        <article class="card vehicle-status-card">
          <h2 class="card-title">Vehicle Status</h2>

          <div class="in-service-section">
            <h3 class="section-heading in-service-heading">IN SERVICE</h3>
            <div class="status-line">
              <span class="status-icon status-icon--check">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
              </span>
              <span class="status-value">{{ loading ? '—' : summary.operational }}</span>
              <span class="status-text">Service Up to Date</span>
            </div>
            <div class="status-line">
              <span class="status-icon status-icon--warn">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>
              </span>
              <span class="status-value">{{ loading ? '—' : summary.serviceDueSoon }}</span>
              <span class="status-text">Service Soon</span>
            </div>
            <div class="status-line">
              <span class="status-icon status-icon--overdue">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
              </span>
              <span class="status-value">{{ loading ? '—' : summary.serviceOverdue }}</span>
              <span class="status-text">Service Overdue</span>
            </div>
            <div class="subtotal-line">
              <span class="status-icon status-icon--spacer" aria-hidden="true"></span>
              <span class="subtotal-value">{{ loading ? '—' : inServiceSubtotal }}</span>
              <span class="subtotal-label">{{ dateScope === 'today' ? 'In Service Today' : 'In Service Expected Tomorrow' }}</span>
            </div>
          </div>

          <div class="out-of-service-section">
            <h3 class="section-heading out-of-service-heading">OUT OF SERVICE</h3>
            <div class="status-line">
              <span class="status-icon status-icon--out">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>
              </span>
              <span class="status-value">{{ loading ? '—' : summary.outOfService }}</span>
              <span class="status-text">Out of Service</span>
            </div>
          </div>

          <div class="total-line">
            <span class="total-icon">
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="7" width="9" height="7" rx="1.4"/><path d="M12 9h4.2c.4 0 .8.2 1 .5l1.4 2.1c.1.2.2.4.2.7V14H12"/><circle cx="8" cy="15.8" r="1.4"/><circle cx="17" cy="15.8" r="1.4"/></svg>
            </span>
            <span class="total-value">{{ loading ? '—' : summary.total }}</span>
            <span class="total-label">Total</span>
          </div>

          <button type="button" class="card-view-details" @click="viewDetails">View Details</button>
        </article>

        <div class="right-column">
          <aside class="card quick-stats-card">
            <h2 class="card-title">Quick Stats</h2>
            <div class="quick-stat-row">
              <div class="quick-stat-label">Fleet Utilization</div>
              <div class="quick-stat-value">{{ loading ? '—' : quickStats.fleetUtilization }}%</div>
            </div>
            <div class="quick-stat-progress">
              <div class="quick-stat-bar" :style="{ width: (quickStats.fleetUtilization || 0) + '%' }"></div>
            </div>
            <div class="quick-stat-row quick-stat-row--active">
              <span class="quick-stat-label">Active Routes</span>
              <span class="quick-stat-value">{{ loading ? '—' : quickStats.activeRoutes }}</span>
            </div>
            <div class="quick-stat-row quick-stat-row--impacted">
              <span class="quick-stat-label">Impacted Routes</span>
              <span class="quick-stat-value">{{ loading ? '—' : quickStats.impactedRoutes }}</span>
            </div>
          </aside>

          <aside class="card service-health-card">
            <h2 class="card-title">Service Health</h2>
            <ul class="service-health-list">
              <li><span>Up to Date</span><span>{{ loading ? '—' : serviceHealthPct.upToDate }}%</span></li>
              <li><span>Service Soon</span><span>{{ loading ? '—' : serviceHealthPct.soon }}%</span></li>
              <li><span>Overdue</span><span>{{ loading ? '—' : serviceHealthPct.overdue }}%</span></li>
              <li><span>Out of Service</span><span>{{ loading ? '—' : serviceHealthPct.out }}%</span></li>
            </ul>
          </aside>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ops-dashboard {
  max-width: 1200px;
}
.page-header {
  margin-bottom: 20px;
}
.page-header h1 {
  margin: 0 0 4px;
  font-size: 1.5rem;
  color: var(--text-h, #111);
}
.page-subtitle {
  margin: 0;
  font-size: 0.9rem;
  color: var(--text-muted, #6b7280);
}
.dashboard-wrapper {
  max-width: 1100px;
  width: 100%;
}
.date-scope {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
}
.date-scope-btn {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 10px 18px;
  border-radius: 10px;
  border: 1px solid var(--color-border-primary);
  background: var(--surface);
  font-size: 0.95rem;
  cursor: pointer;
  color: var(--text-h, #111);
}
.date-scope-btn .date-scope-label {
  font-weight: 600;
}
.date-scope-btn .date-scope-date {
  font-weight: 400;
  color: var(--text-muted, #6b7280);
  font-size: 0.9rem;
}
.date-scope-btn.active {
  background: var(--color-primary-600);
  border-color: var(--color-primary-600);
  color: #fff;
}
.date-scope-btn.active .date-scope-date {
  color: rgba(255, 255, 255, 0.85);
}
.date-scope-btn:hover:not(.active) {
  background: var(--color-bg-subtle, #f3f4f6);
}

.dashboard-content {
  display: grid;
  grid-template-columns: 1fr 320px;
  gap: 16px;
  align-items: start;
}
@media (max-width: 900px) {
  .dashboard-content {
    grid-template-columns: 1fr;
  }
}

.card {
  background: var(--surface, #fff);
  border-radius: 12px;
  padding: 20px 24px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
  border: 1px solid var(--color-border-primary);
}
.card-title {
  margin: 0 0 4px;
  font-size: 1.1rem;
  font-weight: 700;
  color: var(--text-h, #111);
}
.card-subtitle {
  margin: 0 0 16px;
  font-size: 0.85rem;
  color: var(--text-muted, #6b7280);
}

.vehicle-status-card {
  display: flex;
  flex-direction: column;
  gap: 0;
}
.in-service-section {
  background: #f0fdf4;
  border-radius: 10px;
  padding: 14px 16px;
  margin-bottom: 16px;
}
.section-heading {
  margin: 0 0 12px;
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.06em;
}
.in-service-heading { color: #166534; }
.out-of-service-heading { color: #4b5563; }
.out-of-service-section {
  background: #f9fafb;
  border-radius: 10px;
  padding: 14px 16px;
  margin-bottom: 16px;
}
.status-line {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 6px 0;
  font-size: 0.95rem;
}
.status-icon {
  display: flex;
  flex-shrink: 0;
  width: 28px;
  min-width: 28px;
  align-items: center;
  justify-content: flex-start;
}
.status-icon--spacer { width: 28px; min-width: 28px; }
.status-icon--check { color: #059669; }
.status-icon--warn { color: #ca8a04; }
.status-icon--overdue { color: #dc2626; }
.status-icon--out { color: #6b7280; }
.status-value {
  font-weight: 700;
  min-width: 2rem;
  color: var(--text-h);
}
.status-text { color: var(--text-h); }
.subtotal-line {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 12px 0 0;
  padding-top: 10px;
  border-top: 1px solid rgba(22, 101, 52, 0.2);
  font-size: 0.85rem;
  color: var(--text-muted);
}
.subtotal-value { font-weight: 700; min-width: 2rem; color: var(--text-h); }
.subtotal-label { color: var(--text-muted); }
.total-line {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px 0 16px;
  font-size: 1rem;
  border-top: 1px solid var(--color-border-primary);
}
.total-icon {
  color: #475569;
  display: flex;
  flex-shrink: 0;
  width: 28px;
  min-width: 28px;
  align-items: center;
  justify-content: flex-start;
}
.total-value { font-weight: 700; font-size: 1.25rem; color: var(--text-h); }
.total-label { color: var(--text-muted); }
.card-view-details {
  width: 100%;
  padding: 12px 20px;
  border-radius: 8px;
  border: none;
  background: var(--color-primary-600);
  color: #fff;
  font-size: 0.95rem;
  font-weight: 600;
  cursor: pointer;
  margin-top: 4px;
}
.card-view-details:hover {
  background: var(--color-primary-700);
}

.right-column {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.quick-stats-card .card-title { margin-bottom: 16px; }
.quick-stat-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
  font-size: 0.9rem;
}
.quick-stat-label { color: var(--text-muted); font-weight: 500; }
.quick-stat-value { font-weight: 700; color: var(--text-h); }
.quick-stat-row--active .quick-stat-value { color: #059669; }
.quick-stat-row--impacted .quick-stat-value { color: #dc2626; }
.quick-stat-progress {
  height: 8px;
  background: #e5e7eb;
  border-radius: 4px;
  overflow: hidden;
  margin-bottom: 16px;
}
.quick-stat-bar {
  height: 100%;
  background: var(--color-primary-600);
  border-radius: 4px;
  transition: width 0.2s ease;
}

.service-health-card .card-title { margin-bottom: 12px; }
.service-health-list {
  list-style: none;
  margin: 0 0 12px;
  padding: 0;
  font-size: 0.9rem;
}
.service-health-list li {
  display: flex;
  justify-content: space-between;
  padding: 4px 0;
}
.service-health-list li span:last-child { font-weight: 600; color: var(--text-h); }
.service-health-bar {
  display: flex;
  height: 10px;
  border-radius: 6px;
  overflow: hidden;
  background: #e5e7eb;
}
.health-segment {
  min-width: 2px;
  transition: width 0.2s ease;
}
.health-segment--up { background: #22c55e; }
.health-segment--soon { background: #eab308; }
.health-segment--overdue { background: #f97316; }
.health-segment--out { background: #dc2626; }
</style>
