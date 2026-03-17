<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getBuses, updateBusPriority, getRoutes, getLatestServiceEntry } from '../../services/fleetService'

const route = useRoute()
const router = useRouter()

const allBuses = ref([])
const loading = ref(true)
const routeOptions = ref([])

const filterSelections = ref({
  garage: [],
  busType: [],
  route: [],
  fleetStatus: [],
  maintenanceStatus: [],
})

const searchQuery = ref('')
const sortBy = ref('busNumber')
const priorityEditBusId = ref(null)

const PRIORITY_ORDER = { High: 3, Medium: 2, Low: 1 }
/** For sort: --- (operational, no priority) = 0, then Low=1, Medium=2, High=3. Order High > Medium > Low > --- */
function getPrioritySortValue(bus) {
  if (bus.fleetStatus === 'Operational' && (!bus.priority || bus.priority === 'Low')) return 0
  return PRIORITY_ORDER[bus.priority || 'Low'] ?? 1
}

const filterOptions = computed(() => {
  const list = allBuses.value
  return {
    garage: [...new Set(list.map((b) => b.garage))].sort(),
    busType: [...new Set(list.map((b) => b.busType))].sort(),
    route: [...new Set(list.map((b) => b.route))].sort(),
    fleetStatus: [...new Set(list.map((b) => b.fleetStatus))].sort(),
    maintenanceStatus: [...new Set(list.map((b) => b.maintenanceStatus || '').filter(Boolean))].sort(),
  }
})

const openDropdown = ref(null)

function labelFor(arr) {
  if (!arr?.length) return 'All'
  if (arr.length === 1) return arr[0]
  return `${arr.length} selected`
}

const activeFiltersList = computed(() => {
  const out = []
  const f = filterSelections.value
  Object.keys(f).forEach((key) => {
    f[key].forEach((value) => {
      out.push({ key, value, label: value || '—' })
    })
  })
  return out
})

const filteredAndSortedBuses = computed(() => {
  let list = [...allBuses.value]
  const q = searchQuery.value.trim().toLowerCase()
  if (q) {
    list = list.filter(
      (b) =>
        (b.busNumber && b.busNumber.toLowerCase().includes(q)) ||
        (b.route && b.route.toLowerCase().includes(q)) ||
        (b.busType && b.busType.toLowerCase().includes(q))
    )
  }
  const f = filterSelections.value
  if (f.garage.length) list = list.filter((b) => f.garage.includes(b.garage))
  if (f.busType.length) list = list.filter((b) => f.busType.includes(b.busType))
  if (f.route.length) list = list.filter((b) => f.route.includes(b.route))
  if (f.fleetStatus.length) list = list.filter((b) => f.fleetStatus.includes(b.fleetStatus))
  if (f.maintenanceStatus.length) {
    list = list.filter((b) => f.maintenanceStatus.includes(b.maintenanceStatus || ''))
  }
  list.sort((a, b) => {
    const sb = sortBy.value
    if (sb === 'busNumber') {
      return Number(a.busNumber) - Number(b.busNumber)
    }
    if (sb === 'priority') {
      return getPrioritySortValue(a) - getPrioritySortValue(b)
    }
    if (sb === 'priorityDesc') {
      return getPrioritySortValue(b) - getPrioritySortValue(a)
    }
    if (sb === 'route') {
      return (a.route || '').localeCompare(b.route || '')
    }
    if (sb === 'routeDesc') {
      return (b.route || '').localeCompare(a.route || '')
    }
    return 0
  })
  return list
})

function loadBuses() {
  loading.value = true
  getBuses()
    .then((list) => {
      allBuses.value = list
    })
    .finally(() => {
      loading.value = false
    })
}

function initFiltersFromQuery() {
  const q = route.query
  if (q.garage) filterSelections.value.garage = Array.isArray(q.garage) ? q.garage : [q.garage]
  if (q.busType) filterSelections.value.busType = Array.isArray(q.busType) ? q.busType : [q.busType]
  if (q.route) filterSelections.value.route = Array.isArray(q.route) ? q.route : [q.route]
  if (q.fleetStatus) filterSelections.value.fleetStatus = Array.isArray(q.fleetStatus) ? q.fleetStatus : [q.fleetStatus]
  if (q.maintenanceStatus) filterSelections.value.maintenanceStatus = Array.isArray(q.maintenanceStatus) ? q.maintenanceStatus : [q.maintenanceStatus]
}

function toggleFilter(key, value) {
  const arr = filterSelections.value[key]
  const i = arr.indexOf(value)
  if (i >= 0) arr.splice(i, 1)
  else arr.push(value)
}

function removeFilter(key, value) {
  const arr = filterSelections.value[key]
  const i = arr.indexOf(value)
  if (i >= 0) arr.splice(i, 1)
}

function clearAllFilters() {
  filterSelections.value.garage = []
  filterSelections.value.busType = []
  filterSelections.value.route = []
  filterSelections.value.fleetStatus = []
  filterSelections.value.maintenanceStatus = []
}

function isSelected(key, value) {
  return filterSelections.value[key].includes(value)
}

function goToDashboard() {
  router.push('/ops')
}

function goToBus(id) {
  router.push({ name: 'OpsBusDetail', params: { id } })
}

function busMaintenanceStatus(bus) {
  const entry = getLatestServiceEntry(bus.id)
  return entry?.maintenanceStage ?? entry?.maintenanceStatus ?? bus.maintenanceStatus ?? '—'
}

function maintStatusClass(bus) {
  const status = busMaintenanceStatus(bus)
  if (!status || status === '—') return ''
  const slug = status.replace(/\s+/g, '-').toLowerCase()
  return 'maint-status maint-status--' + slug
}

const isOperational = (bus) => bus.fleetStatus === 'Operational'
const showPriorityAsDash = (bus) => isOperational(bus) && (!bus.priority || bus.priority === 'Low')
const showPriorityEditable = (bus) => !isOperational(bus) || (bus.priority && bus.priority !== 'Low')

async function setPriority(busId, priority) {
  await updateBusPriority(busId, priority)
  const b = allBuses.value.find((x) => x.id === busId)
  if (b) b.priority = priority
  priorityEditBusId.value = null
}

function openPriorityEdit(busId, e) {
  e?.stopPropagation()
  priorityEditBusId.value = priorityEditBusId.value === busId ? null : busId
}

watch(
  () => route.query,
  () => initFiltersFromQuery(),
  { deep: true }
)

onMounted(() => {
  getRoutes().then((r) => (routeOptions.value = r))
  initFiltersFromQuery()
  loadBuses()
})
</script>

<template>
  <div class="bus-list">
    <div class="page-header">
      <button type="button" class="back-btn" @click="goToDashboard">← Ops Dashboard</button>
      <h1 class="page-title">Bus list ({{ filteredAndSortedBuses.length }})</h1>
    </div>

    <div class="filters-bar">
      <div class="filter-group filter-group--dropdown">
        <label>Garage</label>
        <button
          type="button"
          class="dropdown-trigger"
          :class="{ 'dropdown-trigger--open': openDropdown === 'garage' }"
          @click.stop="openDropdown = openDropdown === 'garage' ? null : 'garage'"
        >
          <span class="dropdown-trigger-label">{{ labelFor(filterSelections.garage) }}</span>
          <span class="dropdown-chevron" aria-hidden="true">▼</span>
        </button>
        <div v-show="openDropdown === 'garage'" class="dropdown-panel">
          <label
            v-for="opt in filterOptions.garage"
            :key="opt"
            class="dropdown-option"
          >
            <input
              type="checkbox"
              :checked="filterSelections.garage.includes(opt)"
              @change="toggleFilter('garage', opt)"
            />
            <span>{{ opt }}</span>
          </label>
        </div>
      </div>

      <div class="filter-group filter-group--dropdown">
        <label>Bus type</label>
        <button
          type="button"
          class="dropdown-trigger"
          :class="{ 'dropdown-trigger--open': openDropdown === 'busType' }"
          @click.stop="openDropdown = openDropdown === 'busType' ? null : 'busType'"
        >
          <span class="dropdown-trigger-label">{{ labelFor(filterSelections.busType) }}</span>
          <span class="dropdown-chevron" aria-hidden="true">▼</span>
        </button>
        <div v-show="openDropdown === 'busType'" class="dropdown-panel">
          <label
            v-for="opt in filterOptions.busType"
            :key="opt"
            class="dropdown-option"
          >
            <input
              type="checkbox"
              :checked="filterSelections.busType.includes(opt)"
              @change="toggleFilter('busType', opt)"
            />
            <span>{{ opt }}</span>
          </label>
        </div>
      </div>

      <div class="filter-group filter-group--dropdown">
        <label>Route</label>
        <button
          type="button"
          class="dropdown-trigger"
          :class="{ 'dropdown-trigger--open': openDropdown === 'route' }"
          @click.stop="openDropdown = openDropdown === 'route' ? null : 'route'"
        >
          <span class="dropdown-trigger-label">{{ labelFor(filterSelections.route) }}</span>
          <span class="dropdown-chevron" aria-hidden="true">▼</span>
        </button>
        <div v-show="openDropdown === 'route'" class="dropdown-panel">
          <label
            v-for="opt in filterOptions.route"
            :key="opt"
            class="dropdown-option"
          >
            <input
              type="checkbox"
              :checked="filterSelections.route.includes(opt)"
              @change="toggleFilter('route', opt)"
            />
            <span>{{ opt }}</span>
          </label>
        </div>
      </div>

      <div class="filter-group filter-group--dropdown">
        <label>Fleet status</label>
        <button
          type="button"
          class="dropdown-trigger"
          :class="{ 'dropdown-trigger--open': openDropdown === 'fleetStatus' }"
          @click.stop="openDropdown = openDropdown === 'fleetStatus' ? null : 'fleetStatus'"
        >
          <span class="dropdown-trigger-label">{{ labelFor(filterSelections.fleetStatus) }}</span>
          <span class="dropdown-chevron" aria-hidden="true">▼</span>
        </button>
        <div v-show="openDropdown === 'fleetStatus'" class="dropdown-panel">
          <label
            v-for="opt in filterOptions.fleetStatus"
            :key="opt"
            class="dropdown-option"
          >
            <input
              type="checkbox"
              :checked="filterSelections.fleetStatus.includes(opt)"
              @change="toggleFilter('fleetStatus', opt)"
            />
            <span>{{ opt }}</span>
          </label>
        </div>
      </div>

      <div class="filter-group filter-group--dropdown">
        <label>Maintenance status</label>
        <button
          type="button"
          class="dropdown-trigger"
          :class="{ 'dropdown-trigger--open': openDropdown === 'maintenanceStatus' }"
          @click.stop="openDropdown = openDropdown === 'maintenanceStatus' ? null : 'maintenanceStatus'"
        >
          <span class="dropdown-trigger-label">{{ labelFor(filterSelections.maintenanceStatus) }}</span>
          <span class="dropdown-chevron" aria-hidden="true">▼</span>
        </button>
        <div v-show="openDropdown === 'maintenanceStatus'" class="dropdown-panel">
          <label
            v-for="opt in filterOptions.maintenanceStatus"
            :key="opt || 'none'"
            class="dropdown-option"
          >
            <input
              type="checkbox"
              :checked="filterSelections.maintenanceStatus.includes(opt)"
              @change="toggleFilter('maintenanceStatus', opt)"
            />
            <span>{{ opt || '—' }}</span>
          </label>
        </div>
      </div>
      <div class="filter-group filter-group--sort">
        <label>Sort by</label>
        <select v-model="sortBy" class="filter-select">
          <option value="busNumber">Bus number</option>
          <option value="priority">Priority (Low → High)</option>
          <option value="priorityDesc">Priority (High → Low)</option>
          <option value="route">Route (A–Z)</option>
          <option value="routeDesc">Route (Z–A)</option>
        </select>
      </div>
    </div>

    <div class="table-wrap">
      <table class="bus-table">
        <thead>
          <tr>
            <th>Bus Number</th>
            <th>Garage</th>
            <th>Type</th>
            <th>Route</th>
            <th>Fleet status</th>
            <th>Maintenance</th>
            <th>Priority</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="loading">
            <td colspan="7">Loading…</td>
          </tr>
          <tr
            v-for="bus in filteredAndSortedBuses"
            v-else
            :key="bus.id"
            class="row-clickable"
            @click="goToBus(bus.id)"
          >
            <td><strong>{{ bus.busNumber }}</strong></td>
            <td>{{ bus.garage }}</td>
            <td>{{ bus.busType }}</td>
            <td>{{ bus.route }}</td>
            <td>
              <span class="status" :class="'status--' + bus.fleetStatus.replace(/\s/g, '-').toLowerCase()">
                {{ bus.fleetStatus }}
              </span>
            </td>
            <td @click.stop>
              <span v-if="busMaintenanceStatus(bus) !== '—'" :class="maintStatusClass(bus)" class="maint-status-wrap">
                <span class="maint-status-badge">{{ busMaintenanceStatus(bus) }}</span>
              </span>
              <span v-else class="maint-empty">—</span>
            </td>
            <td @click.stop>
              <template v-if="showPriorityAsDash(bus)">—</template>
              <template v-else>
                <span v-if="priorityEditBusId !== bus.id" class="priority-cell edit-on-hover">
                  <span class="priority-badge" :class="'priority--' + (bus.priority || 'Low').toLowerCase()">
                    {{ bus.priority || 'Low' }}
                  </span>
                  <button
                    v-if="showPriorityEditable(bus)"
                    type="button"
                    class="icon-btn"
                    title="Change priority"
                    @click="openPriorityEdit(bus.id, $event)"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>
                    </svg>
                  </button>
                </span>
                <span v-else class="priority-edit">
                  <select
                    :value="bus.priority || 'Low'"
                    class="priority-select"
                    @change="setPriority(bus.id, $event.target.value)"
                    @click.stop
                  >
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                  <button type="button" class="icon-btn" @click="priorityEditBusId = null">×</button>
                </span>
              </template>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.bus-list {
  max-width: 1400px;
}
.page-header {
  margin-bottom: 16px;
}
.back-btn {
  margin-bottom: 8px;
  padding: 0;
  border: none;
  background: none;
  color: var(--color-primary-600);
  font-size: 0.9rem;
  cursor: pointer;
}
.back-btn:hover {
  text-decoration: underline;
}
.page-title {
  margin: 0;
  font-size: 1.5rem;
}

.search-bar {
  position: relative;
  margin-bottom: 20px;
}
.search-icon {
  position: absolute;
  left: 14px;
  top: 50%;
  transform: translateY(-50%);
  color: #94a3b8;
  pointer-events: none;
}
.search-input {
  width: 100%;
  padding: 12px 16px 12px 44px;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  background: #fff;
  font-size: 0.95rem;
  color: #1e293b;
  outline: none;
  transition: border-color 0.15s, box-shadow 0.15s;
}
.search-input::placeholder {
  color: #94a3b8;
}
.search-input:focus {
  border-color: #0d9488;
  box-shadow: 0 0 0 2px rgba(13, 148, 136, 0.12);
}

.sort-filter-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}
.sort-filter-title {
  margin: 0;
  font-size: 1rem;
  font-weight: 700;
  color: #1e293b;
}
.link-btn {
  padding: 0;
  border: none;
  background: none;
  font-size: 0.9rem;
  font-weight: 500;
  color: #64748b;
  cursor: pointer;
}
.link-btn:hover {
  color: #475569;
  text-decoration: underline;
}
.clear-all {
  margin-left: auto;
}

.active-filters-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px 16px;
  margin-bottom: 16px;
  padding: 10px 0;
}
.active-filters-label {
  font-size: 0.9rem;
  font-weight: 700;
  color: #1e293b;
}
.active-filters-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.filter-tag {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border-radius: 8px;
  background: #f1f5f9;
  color: #475569;
  font-size: 0.85rem;
}
.tag-remove {
  padding: 0;
  margin: 0;
  border: none;
  background: none;
  color: #64748b;
  font-size: 1.1rem;
  line-height: 1;
  cursor: pointer;
  margin-left: 2px;
}
.tag-remove:hover {
  color: #1e293b;
}

.filters-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 16px 24px;
  margin-bottom: 16px;
  padding: 16px 18px;
  background: #fff;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
}
.filter-group--sort {
  flex: 0 0 auto;
  min-width: 140px;
  margin-left: auto;
}
.filter-group--sort .filter-select {
  min-width: 140px;
}

.table-wrap {
  overflow-x: auto;
  background: var(--surface);
  border-radius: 12px;
  border: 1px solid var(--color-border-primary);
}
.bus-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.85rem;
}
.bus-table th {
  text-align: left;
  padding: 12px 14px;
  background: var(--color-primary-50);
  font-weight: 600;
  color: var(--text-h);
}
.bus-table td {
  padding: 10px 14px;
  border-top: 1px solid rgba(0, 0, 0, 0.06);
}
.bus-table tbody tr:first-child td {
  border-top: 1px solid var(--color-border-primary);
}
.row-clickable {
  cursor: pointer;
}
.row-clickable:hover {
  background: var(--color-primary-50);
}
.status { font-weight: 500; }
.status--operational { color: #059669; }
.status--service-due-soon { color: #d97706; }
.status--service-overdue { color: #dc2626; }
.status--out-of-service { color: #6b7280; }

.priority-cell {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.priority-badge {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 6px;
  font-size: 0.75rem;
  font-weight: 500;
}
.priority--high { background: #fef2f2; color: #dc2626; }
.priority--medium { background: #fffbeb; color: #d97706; }
.priority--low { background: #f0fdf4; color: #059669; }
.icon-btn {
  padding: 2px;
  border: none;
  background: none;
  color: var(--text-muted);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.icon-btn:hover {
  color: var(--color-primary-600);
}
.priority-edit {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.priority-select {
  padding: 2px 6px;
  border-radius: 4px;
  border: 1px solid var(--color-border-primary);
  font-size: 0.8rem;
}
.maint-status-wrap {
  display: inline-block;
}
.maint-status-badge {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 6px;
  font-size: 0.75rem;
  font-weight: 500;
}
.maint-status--unassigned .maint-status-badge { background: #e5e7eb; color: #4b5563; }
.maint-status--inspection-pending .maint-status-badge { background: #fef9c3; color: #854d0e; }
.maint-status--in-repair .maint-status-badge { background: #dbeafe; color: #1e40af; }
.maint-status--waiting-for-parts .maint-status-badge { background: #ffedd5; color: #c2410c; }
.maint-status--quality-check .maint-status-badge { background: #f3e8ff; color: #6b21a8; }
.maint-status--ready-for-release .maint-status-badge { background: #dcfce7; color: #166534; }
.maint-status--released .maint-status-badge { background: #bbf7d0; color: #15803d; }
.maint-empty {
  color: var(--text-muted);
  font-size: 0.85rem;
}
</style>
