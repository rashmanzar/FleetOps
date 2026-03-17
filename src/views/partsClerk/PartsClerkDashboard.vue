<script setup>
import { ref, watch, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { getPartsClerkMetrics, getPartTypes } from '../../services/fleetService'

const router = useRouter()

const metrics = ref({
  total: 0,
  fulfilled: 0,
  pendingPO: 0,
  onTrack: 0,
  delayedBlocked: 0,
})
const loading = ref(true)
const filters = ref({
  partPriority: [],
  garage: [],
  partType: [],
})
const partTypesList = ref([])
const partPriorityOptions = ['High', 'Medium', 'Low']
const garageOptions = ['Garage 1', 'Garage 2']
const openDropdown = ref(null)
const priorityRef = ref(null)
const garageRef = ref(null)
const partTypeRef = ref(null)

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
  if (
    openDropdown.value &&
    !priorityRef.value?.contains(e.target) &&
    !garageRef.value?.contains(e.target) &&
    !partTypeRef.value?.contains(e.target)
  ) {
    openDropdown.value = null
  }
}
onMounted(() => document.addEventListener('click', handleClickOutside))
onUnmounted(() => document.removeEventListener('click', handleClickOutside))

function buildFilter() {
  const f = {}
  if (filters.value.partPriority?.length) f.partPriority = filters.value.partPriority
  if (filters.value.garage?.length) f.garage = filters.value.garage
  if (filters.value.partType?.length) f.partType = filters.value.partType
  return f
}

const activeCount = ref(0)
const openRequests = ref(0)
const fulfillmentRatePct = ref(0)

function loadData() {
  loading.value = true
  getPartsClerkMetrics(buildFilter())
    .then((m) => {
      metrics.value = m
      activeCount.value = (m.onTrack || 0) + (m.pendingPO || 0)
      openRequests.value = activeCount.value + (m.delayedBlocked || 0)
      const total = m.total || 0
      fulfillmentRatePct.value = total > 0 ? Math.round(((m.fulfilled || 0) / total) * 100) : 0
    })
    .finally(() => {
      loading.value = false
    })
}

function viewDetails() {
  const query = {}
  if (filters.value.partPriority?.length) query.partPriority = filters.value.partPriority
  if (filters.value.garage?.length) query.garage = filters.value.garage
  if (filters.value.partType?.length) query.partType = filters.value.partType
  router.push({ name: 'PartsClerkPartList', query })
}

onMounted(() => {
  getPartTypes().then((r) => (partTypesList.value = r || []))
  loadData()
})

watch(
  () => filters.value,
  () => loadData(),
  { deep: true }
)
</script>

<template>
  <div class="parts-clerk-dashboard">
    <header class="page-header">
      <h1>Parts Requests</h1>
      <p class="sub">Part priorities are set by the maintenance team.</p>
    </header>

    <div class="filters-bar">
      <div ref="priorityRef" class="filter-group filter-group--dropdown">
        <label>Part priority</label>
        <button
          type="button"
          class="dropdown-trigger"
          :class="{ 'dropdown-trigger--open': openDropdown === 'priority' }"
          @click.stop="openDropdown = openDropdown === 'priority' ? null : 'priority'"
        >
          <span class="dropdown-trigger-label">{{ labelFor(filters.partPriority) }}</span>
          <span class="dropdown-chevron" aria-hidden="true">▼</span>
        </button>
        <div v-show="openDropdown === 'priority'" class="dropdown-panel">
          <label v-for="opt in partPriorityOptions" :key="opt" class="dropdown-option">
            <input
              type="checkbox"
              :checked="filters.partPriority.includes(opt)"
              @change="toggleFilter('partPriority', opt)"
            />
            <span>{{ opt }}</span>
          </label>
        </div>
      </div>
      <div ref="garageRef" class="filter-group filter-group--dropdown">
        <label>Garage</label>
        <button
          type="button"
          class="dropdown-trigger"
          :class="{ 'dropdown-trigger--open': openDropdown === 'garage' }"
          @click.stop="openDropdown = openDropdown === 'garage' ? null : 'garage'"
        >
          <span class="dropdown-trigger-label">{{ labelFor(filters.garage) }}</span>
          <span class="dropdown-chevron" aria-hidden="true">▼</span>
        </button>
        <div v-show="openDropdown === 'garage'" class="dropdown-panel">
          <label v-for="opt in garageOptions" :key="opt" class="dropdown-option">
            <input
              type="checkbox"
              :checked="filters.garage.includes(opt)"
              @change="toggleFilter('garage', opt)"
            />
            <span>{{ opt }}</span>
          </label>
        </div>
      </div>
      <div ref="partTypeRef" class="filter-group filter-group--dropdown">
        <label>Part name</label>
        <button
          type="button"
          class="dropdown-trigger"
          :class="{ 'dropdown-trigger--open': openDropdown === 'partType' }"
          @click.stop="openDropdown = openDropdown === 'partType' ? null : 'partType'"
        >
          <span class="dropdown-trigger-label">{{ labelFor(filters.partType) }}</span>
          <span class="dropdown-chevron" aria-hidden="true">▼</span>
        </button>
        <div v-show="openDropdown === 'partType'" class="dropdown-panel">
          <label v-for="opt in partTypesList" :key="opt" class="dropdown-option">
            <input
              type="checkbox"
              :checked="filters.partType.includes(opt)"
              @change="toggleFilter('partType', opt)"
            />
            <span>{{ opt }}</span>
          </label>
        </div>
      </div>
    </div>

    <div class="dashboard-content">
      <article class="card request-status-card">
        <h2 class="card-title">Request Status</h2>

        <div class="section section--active">
          <h3 class="section-heading section-heading--active">ACTIVE</h3>
          <div class="status-line">
            <span class="status-icon status-icon--ontrack">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
            </span>
            <span class="status-value">{{ loading ? '—' : metrics.onTrack }}</span>
            <span class="status-text">On Track</span>
          </div>
          <div class="status-line">
            <span class="status-icon status-icon--pending">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
            </span>
            <span class="status-value">{{ loading ? '—' : metrics.pendingPO }}</span>
            <span class="status-text">Pending PO</span>
          </div>
          <div class="subtotal-line">
            <span class="status-icon status-icon--spacer" aria-hidden="true"></span>
            <span class="subtotal-value">{{ loading ? '—' : activeCount }}</span>
            <span class="subtotal-label">Subtotal Active</span>
          </div>
        </div>

        <div class="section section--issues">
          <h3 class="section-heading section-heading--issues">ISSUES</h3>
          <div class="status-line">
            <span class="status-icon status-icon--blocked">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>
            </span>
            <span class="status-value">{{ loading ? '—' : metrics.delayedBlocked }}</span>
            <span class="status-text">Delayed / Blocked</span>
          </div>
        </div>

        <div class="section section--completed">
          <h3 class="section-heading section-heading--completed">COMPLETED</h3>
          <div class="status-line">
            <span class="status-icon status-icon--fulfilled">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
            </span>
            <span class="status-value">{{ loading ? '—' : metrics.fulfilled }}</span>
            <span class="status-text">Fulfilled</span>
          </div>
        </div>

        <div class="total-line">
          <span class="total-icon">
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>
          </span>
          <span class="total-value">{{ loading ? '—' : metrics.total }}</span>
          <span class="total-label">Total Received</span>
        </div>

        <button type="button" class="card-view-details" @click="viewDetails">View Details</button>
      </article>

      <div class="right-column">
        <aside class="card quick-stats-card">
          <h2 class="card-title">Quick Stats</h2>
          <div class="quick-stat-row">
            <span class="quick-stat-label">Open Requests</span>
            <span class="quick-stat-value">{{ loading ? '—' : openRequests }}</span>
          </div>
          <div class="quick-stat-row quick-stat-row--fulfillment">
            <span class="quick-stat-label">Fulfillment Rate</span>
            <span class="quick-stat-value">{{ loading ? '—' : fulfillmentRatePct }}%</span>
          </div>
          <div class="quick-stat-progress">
            <div class="quick-stat-bar" :style="{ width: (fulfillmentRatePct || 0) + '%' }"></div>
          </div>
          <div class="quick-stat-row quick-stat-row--delayed">
            <span class="quick-stat-label">Delayed</span>
            <span class="quick-stat-value">{{ loading ? '—' : metrics.delayedBlocked }}</span>
          </div>
        </aside>
      </div>
    </div>
  </div>
</template>

<style scoped>
.parts-clerk-dashboard {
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
.sub {
  margin: 0;
  font-size: 0.9rem;
  color: var(--text-muted);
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

.request-status-card {
  display: flex;
  flex-direction: column;
  gap: 0;
}
.section {
  margin-bottom: 16px;
}
.section-heading {
  margin: 0 0 12px;
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.06em;
}
.section-heading--active { color: #1d4ed8; }
.section-heading--issues { color: #dc2626; }
.section-heading--completed { color: #166534; }
.section--active {
  background: #eff6ff;
  border-radius: 10px;
  padding: 14px 16px;
}
.section--issues {
  background: #fef2f2;
  border-radius: 10px;
  padding: 14px 16px;
}
.section--completed {
  background: #f0fdf4;
  border-radius: 10px;
  padding: 14px 16px;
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
.status-icon--ontrack { color: #2563eb; }
.status-icon--pending { color: #ca8a04; }
.status-icon--blocked { color: #dc2626; }
.status-icon--fulfilled { color: #059669; }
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
  border-top: 1px solid rgba(29, 78, 216, 0.2);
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
  color: #6b21a8;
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
  margin-top: 8px;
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
  margin-bottom: 10px;
  font-size: 0.9rem;
}
.quick-stat-label { color: var(--text-muted); font-weight: 500; }
.quick-stat-value { font-weight: 700; color: var(--text-h); }
.quick-stat-row--fulfillment .quick-stat-value { color: #059669; }
.quick-stat-row--delayed .quick-stat-value { color: #dc2626; }
.quick-stat-progress {
  height: 8px;
  background: #e5e7eb;
  border-radius: 4px;
  overflow: hidden;
  margin-bottom: 16px;
}
.quick-stat-bar {
  height: 100%;
  background: #059669;
  border-radius: 4px;
  transition: width 0.2s ease;
}
</style>
