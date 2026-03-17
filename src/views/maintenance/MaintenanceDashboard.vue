<script setup>
import { ref, watch, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import {
  getBusesFiltered,
  getMaintenanceStages,
  getLatestServiceEntry,
} from '../../services/fleetService'

const router = useRouter()

const BUS_TYPE_OPTIONS = [
  'Standard 40ft',
  'Articulated 60ft',
  'Mini Bus / Shuttle',
  'Wheelchair Accessible',
  'Electric Bus',
]

const filters = ref({
  garage: '',
  busType: [],
})

const summary = ref({
  total: 0,
  serviceDueSoon: 0,
  serviceOverdue: 0,
  outOfService: 0,
})
const deliveryStatus = ref({
  onTrack: 0,
  atRisk: 0,
  overdue: 0,
  unknown: 0,
})
const stageCounts = ref({})
const loading = ref(true)
const maintenanceStagesList = ref([])
const openDropdown = ref(null)
const busTypeRef = ref(null)

function toggleFilter(key, opt) {
  const a = filters.value[key]
  if (a.includes(opt)) filters.value[key] = a.filter((x) => x !== opt)
  else filters.value[key] = [...a, opt]
}
function labelFor(arr) {
  if (!arr?.length) return 'All'
  if (arr.length === 1) return arr[0]
  return `${arr.length} selected`
}

function handleClickOutside(e) {
  if (openDropdown.value && !busTypeRef.value?.contains(e.target)) {
    openDropdown.value = null
  }
}
onMounted(() => document.addEventListener('click', handleClickOutside))
onUnmounted(() => document.removeEventListener('click', handleClickOutside))

function buildFilter() {
  const f = {}
  if (filters.value.garage) f.garage = filters.value.garage
  if (filters.value.busType?.length) f.busType = filters.value.busType
  return f
}

/** Same logic as bus list: green = On Track, yellow = At Risk, red = Overdue, no date = Unknown */
function getDeliveryStatusKey(bus) {
  const d = bus.targetedReleaseDate
  if (!d) return 'unknown'
  const today = new Date().toISOString().slice(0, 10)
  if (d < today) return 'overdue'
  const twoDays = new Date()
  twoDays.setDate(twoDays.getDate() + 2)
  const twoStr = twoDays.toISOString().slice(0, 10)
  if (d <= twoStr) return 'atRisk'
  return 'onTrack'
}

function loadSummary() {
  loading.value = true
  getBusesFiltered(buildFilter())
    .then((list) => {
      const total = list.length
      const serviceDueSoon = list.filter((b) => b.fleetStatus === 'Service Due Soon').length
      const serviceOverdue = list.filter((b) => b.fleetStatus === 'Service Overdue').length
      const outOfService = list.filter((b) => b.fleetStatus === 'Out of Service').length
      summary.value = { total, serviceDueSoon, serviceOverdue, outOfService }

      const oosBuses = list.filter((b) => b.fleetStatus === 'Out of Service')
      const onTrack = oosBuses.filter((b) => getDeliveryStatusKey(b) === 'onTrack').length
      const atRisk = oosBuses.filter((b) => getDeliveryStatusKey(b) === 'atRisk').length
      const overdue = oosBuses.filter((b) => getDeliveryStatusKey(b) === 'overdue').length
      const unknown = oosBuses.filter((b) => getDeliveryStatusKey(b) === 'unknown').length
      deliveryStatus.value = { onTrack, atRisk, overdue, unknown }

      const stages = {}
      maintenanceStagesList.value.forEach((s) => (stages[s] = 0))
      /** Stage for workflow counts: bus.maintenanceStatus is set at check-in (Inspection Pending if mechanic assigned, else Unassigned). */
      oosBuses.forEach((b) => {
        const entry = getLatestServiceEntry(b.id)
        const stage =
          (b.maintenanceStatus && String(b.maintenanceStatus).trim()) ||
          entry?.maintenanceStage ||
          'Unassigned'
        if (stages[stage] !== undefined) stages[stage]++
        else stages[stage] = 1
      })
      stageCounts.value = stages
    })
    .finally(() => {
      loading.value = false
    })
}

const needsMaintenanceSubtotal = ref(0)
watch(
  () => summary.value,
  (s) => {
    needsMaintenanceSubtotal.value = (s?.serviceDueSoon ?? 0) + (s?.serviceOverdue ?? 0)
  },
  { immediate: true }
)

const stageBarPcts = ref({})
watch(
  [() => stageCounts.value, () => summary.value.outOfService],
  ([stages, oos]) => {
    const out = oos || 0
    const pcts = {}
    if (out > 0 && stages && typeof stages === 'object') {
      Object.keys(stages).forEach((s) => {
        pcts[s] = Math.round((stages[s] / out) * 100)
      })
    }
    stageBarPcts.value = pcts
  },
  { immediate: true, deep: true }
)

function goCheckIn() {
  router.push({ name: 'MaintenanceCheckIn' })
}
function goBusList() {
  const query = {}
  if (filters.value.garage) query.garage = filters.value.garage
  if (filters.value.busType?.length) query.busType = filters.value.busType
  router.push({ path: '/maintenance/buses', query })
}
function goParts() {
  router.push({ name: 'MaintenanceParts' })
}

getMaintenanceStages().then((r) => (maintenanceStagesList.value = r))
watch(
  () => filters.value,
  () => loadSummary(),
  { deep: true }
)
loadSummary()
</script>

<template>
  <div class="maintenance-dashboard">
    <div class="page-header">
      <h1>Maintenance Dashboard</h1>
      <p class="page-subtitle">Fleet maintenance status across all buses and garages.</p>
    </div>

    <div class="filters-bar">
      <div class="filter-group">
        <label>Garage</label>
        <select v-model="filters.garage" class="filter-select">
          <option value="">All</option>
          <option value="Garage 1">Garage 1</option>
          <option value="Garage 2">Garage 2</option>
        </select>
      </div>
      <div ref="busTypeRef" class="filter-group filter-group--dropdown">
        <label>Bus type</label>
        <button
          type="button"
          class="dropdown-trigger"
          :class="{ 'dropdown-trigger--open': openDropdown === 'busType' }"
          @click.stop="openDropdown = openDropdown === 'busType' ? null : 'busType'"
        >
          <span class="dropdown-trigger-label">{{ labelFor(filters.busType) }}</span>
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
              @change="toggleFilter('busType', opt)"
            />
            <span>{{ opt }}</span>
          </label>
        </div>
      </div>
    </div>

    <div class="dashboard-content">
      <article class="card maintenance-status-card">
        <h2 class="card-title">Maintenance Status</h2>

        <div class="needs-maintenance-section">
          <h3 class="section-heading needs-maintenance-heading">NEEDS MAINTENANCE</h3>
          <div class="status-line">
            <span class="status-icon status-icon--soon">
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
            <span class="subtotal-value">{{ loading ? '—' : needsMaintenanceSubtotal }}</span>
            <span class="subtotal-label">Subtotal</span>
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
          <span class="total-label">Total Buses</span>
        </div>

        <div class="card-actions">
          <button type="button" class="btn-primary" @click="goCheckIn">
            Check-In Bus for Maintenance
          </button>
          <button type="button" class="btn-secondary" @click="goBusList">
            View Details by Bus
          </button>
          <button type="button" class="btn-secondary" @click="goParts">
            View Details by Parts
          </button>
        </div>
      </article>

      <div class="right-column">
        <aside class="card delivery-status-card">
          <h2 class="card-title">Bus Release Status</h2>
          <div class="delivery-stat-row delivery-stat-row--on-track">
            <span class="delivery-stat-label">On Track</span>
            <span class="delivery-stat-value">{{ loading ? '—' : deliveryStatus.onTrack }}</span>
          </div>
          <div class="delivery-stat-row delivery-stat-row--at-risk">
            <span class="delivery-stat-label">At Risk</span>
            <span class="delivery-stat-value">{{ loading ? '—' : deliveryStatus.atRisk }}</span>
          </div>
          <div class="delivery-stat-row delivery-stat-row--overdue">
            <span class="delivery-stat-label">Overdue</span>
            <span class="delivery-stat-value">{{ loading ? '—' : deliveryStatus.overdue }}</span>
          </div>
          <div class="delivery-stat-row delivery-stat-row--unknown">
            <span class="delivery-stat-label">Unknown</span>
            <span class="delivery-stat-value">{{ loading ? '—' : deliveryStatus.unknown }}</span>
          </div>
        </aside>

        <aside class="card by-stage-card">
          <h2 class="card-title">Bus Maintenance Stage</h2>
          <ul class="stage-list">
            <li
              v-for="stage in maintenanceStagesList"
              :key="stage"
              class="stage-item"
              :class="'stage-item--' + stage.replace(/\s+/g, '-').toLowerCase()"
            >
              <span class="stage-name">{{ stage }}</span>
              <span class="stage-count">{{ loading ? '—' : (stageCounts[stage] ?? 0) }}</span>
            </li>
          </ul>
        </aside>
      </div>
    </div>
  </div>
</template>

<style scoped>
.maintenance-dashboard {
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
.filters-bar {
  /* uses shared filters-bar pattern from theme.css */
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

.maintenance-status-card {
  display: flex;
  flex-direction: column;
  gap: 0;
}
.needs-maintenance-section {
  background: #fffbeb;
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
.needs-maintenance-heading {
  color: #c2410c;
}
.out-of-service-heading {
  color: #4b5563;
}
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
.status-icon--spacer {
  width: 28px;
  min-width: 28px;
}
.status-icon--soon {
  color: #ca8a04;
}
.status-icon--overdue {
  color: #dc2626;
}
.status-icon--out {
  color: #6b7280;
}
.status-value {
  font-weight: 700;
  min-width: 2rem;
  color: var(--text-h);
}
.status-text {
  color: var(--text-h);
}
.subtotal-line {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 12px 0 0;
  padding-top: 10px;
  border-top: 1px solid rgba(194, 65, 12, 0.2);
  font-size: 0.85rem;
  color: var(--text-muted);
}
.subtotal-value {
  font-weight: 700;
  min-width: 2rem;
  color: var(--text-h);
}
.subtotal-label {
  color: var(--text-muted);
}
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
.total-value {
  font-weight: 700;
  font-size: 1.25rem;
  color: var(--text-h);
}
.total-label {
  color: var(--text-muted);
}
.card-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 8px;
}
.btn-primary {
  padding: 12px 20px;
  border-radius: 8px;
  border: none;
  background: var(--color-primary-600);
  color: #fff;
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
}
.btn-primary:hover {
  background: var(--color-primary-700);
}
.btn-secondary {
  padding: 10px 20px;
  border-radius: 8px;
  border: 1px solid var(--color-primary-600);
  background: var(--surface, #fff);
  color: var(--color-primary-600);
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
}
.btn-secondary:hover {
  background: var(--color-bg-subtle, #f3f4f6);
}

.right-column {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.delivery-status-card .card-title {
  margin-bottom: 16px;
}
.delivery-stat-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
  font-size: 0.9rem;
}
.delivery-stat-label {
  color: var(--text-muted);
  font-weight: 500;
}
.delivery-stat-value {
  font-weight: 700;
  color: var(--text-h);
}
.delivery-stat-row--on-track .delivery-stat-value {
  color: #059669;
}
.delivery-stat-row--at-risk .delivery-stat-value {
  color: #ca8a04;
}
.delivery-stat-row--overdue .delivery-stat-value {
  color: #dc2626;
}
.delivery-stat-row--unknown .delivery-stat-value {
  color: #6b7280;
}

.by-stage-card .card-title {
  margin-bottom: 12px;
}
.stage-list {
  list-style: none;
  margin: 0 0 12px;
  padding: 0;
  font-size: 0.85rem;
}
.stage-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 4px 0;
}
.stage-name {
  padding: 2px 8px;
  border-radius: 6px;
  font-weight: 500;
}
.stage-count {
  font-weight: 700;
  color: var(--text-h);
}
/* Stage tag colors - 7 stages */
.stage-item--unassigned .stage-name { background: #e5e7eb; color: #4b5563; }
.stage-item--inspection-pending .stage-name { background: #fef9c3; color: #854d0e; }
.stage-item--in-repair .stage-name { background: #dbeafe; color: #1e40af; }
.stage-item--waiting-for-parts .stage-name { background: #ffedd5; color: #c2410c; }
.stage-item--quality-check .stage-name { background: #f3e8ff; color: #6b21a8; }
.stage-item--ready-for-release .stage-name { background: #dcfce7; color: #166534; }
.stage-item--released .stage-name { background: #bbf7d0; color: #15803d; }
.stage-bar-segment--unassigned { background: #6366f1; }
.stage-bar-segment--inspection-pending { background: #3b82f6; }
.stage-bar-segment--in-repair { background: #8b5cf6; }
.stage-bar-segment--waiting-for-parts { background: #f97316; }
.stage-bar-segment--quality-check { background: #22c55e; }
.stage-bar-segment--ready-for-release { background: #14b8a6; }
.stage-bar-segment--released { background: #6b7280; }
.stage-bar {
  display: flex;
  height: 10px;
  border-radius: 6px;
  overflow: hidden;
  background: #e5e7eb;
}
.stage-bar-segment {
  min-width: 2px;
  transition: width 0.2s ease;
}
</style>
