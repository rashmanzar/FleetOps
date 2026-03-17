<script setup>
import { ref, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  getBusesFiltered,
  getMechanics,
  getMaintenanceStages,
  getPartTypes,
  getLatestServiceEntry,
  getMaxPartEtaForBus,
  assignMechanicToBus,
  updateMaintenanceStatus,
  updateBusPriority,
  updateBusTargetedReleaseDate,
} from '../../services/fleetService'

const route = useRoute()
const router = useRouter()

const buses = ref([])
const loading = ref(true)
const mechanicsList = ref([])
const stagesList = ref([])
const partTypesList = ref([])
const todayStr = new Date().toISOString().slice(0, 10)
const searchQuery = ref('')
const sortBy = ref('busNumber')
const assignDropdownBusId = ref(null)
const statusEditBusId = ref(null)
const priorityEditBusId = ref(null)
const targetDateEditBusId = ref(null)
const targetDateEditVal = ref('')

const BUS_TYPE_OPTIONS = ['Standard 40ft', 'Articulated 60ft', 'Mini Bus / Shuttle', 'Wheelchair Accessible', 'Electric Bus']

const filterSelections = ref({
  garage: [],
  busType: [],
  mechanicId: [],
  maintenanceStage: [],
  partType: [],
})

const PRIORITY_ORDER = { High: 3, Medium: 2, Low: 1 }
function getPrioritySortValue(bus) {
  if (bus.fleetStatus === 'Operational' && (!bus.priority || bus.priority === 'Low')) return 0
  return PRIORITY_ORDER[bus.priority || 'Low'] ?? 1
}

const activeFiltersList = computed(() => {
  const out = []
  const f = filterSelections.value
  f.garage.forEach((v) => out.push({ key: 'garage', value: v, label: v }))
  f.busType.forEach((v) => out.push({ key: 'busType', value: v, label: v }))
  f.mechanicId.forEach((v) => {
    const m = mechanicsList.value.find((x) => x.id === v)
    out.push({ key: 'mechanicId', value: v, label: m?.name || v })
  })
  f.maintenanceStage.forEach((v) => out.push({ key: 'maintenanceStage', value: v, label: v }))
  f.partType.forEach((v) => out.push({ key: 'partType', value: v, label: v }))
  return out
})

function buildFilter() {
  const f = { fleetStatus: ['Out of Service'] }
  if (filterSelections.value.garage?.length) f.garage = filterSelections.value.garage
  if (filterSelections.value.busType?.length) f.busType = filterSelections.value.busType
  if (filterSelections.value.mechanicId?.length) f.mechanicId = filterSelections.value.mechanicId
  if (filterSelections.value.maintenanceStage?.length) f.maintenanceStage = filterSelections.value.maintenanceStage
  if (filterSelections.value.partType?.length) f.partType = filterSelections.value.partType
  return f
}

const openDropdown = ref(null)

function labelFor(arr) {
  if (!arr?.length) return 'All'
  if (arr.length === 1) return arr[0]
  return `${arr.length} selected`
}

const filteredAndSortedBuses = computed(() => {
  let list = [...buses.value]
  const q = searchQuery.value.trim().toLowerCase()
  if (q) {
    list = list.filter(
      (b) =>
        (b.busNumber && b.busNumber.toLowerCase().includes(q)) ||
        (b.route && b.route.toLowerCase().includes(q)) ||
        (b.busType && b.busType.toLowerCase().includes(q))
    )
  }
  list.sort((a, b) => {
    const sb = sortBy.value
    if (sb === 'busNumber') return Number(a.busNumber) - Number(b.busNumber)
    if (sb === 'priority') return getPrioritySortValue(a) - getPrioritySortValue(b)
    if (sb === 'priorityDesc') return getPrioritySortValue(b) - getPrioritySortValue(a)
    if (sb === 'releaseDate') {
      const da = a.targetedReleaseDate || null
      const db = b.targetedReleaseDate || null
      // blanks have lowest priority -> always at the bottom
      if (!da && !db) return 0
      if (!da) return 1
      if (!db) return -1
      return da.localeCompare(db)
    }
    if (sb === 'releaseDateDesc') {
      const da = a.targetedReleaseDate || null
      const db = b.targetedReleaseDate || null
      // blanks have lowest priority -> always at the bottom
      if (!da && !db) return 0
      if (!da) return 1
      if (!db) return -1
      return db.localeCompare(da)
    }
    return 0
  })
  return list
})

function loadBuses() {
  loading.value = true
  getBusesFiltered(buildFilter()).then((list) => {
    buses.value = list
  }).finally(() => { loading.value = false })
}

function pushQuery() {
  const q = {}
  const f = filterSelections.value
  if (f.garage?.length) q.garage = f.garage
  if (f.busType?.length) q.busType = f.busType
  if (f.mechanicId?.length) q.mechanicId = f.mechanicId
  if (f.maintenanceStage?.length) q.maintenanceStage = f.maintenanceStage
  if (f.partType?.length) q.partType = f.partType
  router.replace({ query: q })
}

function initFiltersFromQuery() {
  const q = route.query
  filterSelections.value.garage = q.garage ? (Array.isArray(q.garage) ? q.garage : [q.garage]) : []
  filterSelections.value.busType = q.busType ? (Array.isArray(q.busType) ? q.busType : [q.busType]) : []
  filterSelections.value.mechanicId = q.mechanicId
    ? (Array.isArray(q.mechanicId) ? q.mechanicId : [q.mechanicId])
    : []
  filterSelections.value.maintenanceStage = q.maintenanceStage ? (Array.isArray(q.maintenanceStage) ? q.maintenanceStage : [q.maintenanceStage]) : []
  filterSelections.value.partType = q.partType ? (Array.isArray(q.partType) ? q.partType : [q.partType]) : []
}

function toggleFilter(key, value) {
  const arr = filterSelections.value[key]
  if (!Array.isArray(arr)) return
  const i = arr.indexOf(value)
  if (i >= 0) arr.splice(i, 1)
  else arr.push(value)
  pushQuery()
  loadBuses()
}

function removeFilter(key, value) {
  const arr = filterSelections.value[key]
  const i = arr?.indexOf(value) ?? -1
  if (i >= 0) arr.splice(i, 1)
  pushQuery()
  loadBuses()
}

function busMaintenanceStatus(bus) {
  const entry = getLatestServiceEntry(bus.id)
  return entry?.maintenanceStage ?? entry?.maintenanceStatus ?? bus.maintenanceStatus ?? '—'
}
/** CSS class for maintenance status color (e.g. maint-status--in-repair). */
function maintStatusClass(bus) {
  const status = busMaintenanceStatus(bus)
  if (!status || status === '—') return ''
  const slug = status.replace(/\s+/g, '-').toLowerCase()
  return 'maint-status maint-status--' + slug
}
/** Returns formatted string: up to 2 part names comma-separated, then "..." if more. Unassigned = no parts. Waiting for Parts = always show at least primaryPartType if no parts. */
function busImpactedPartsDisplay(bus) {
  const status = busMaintenanceStatus(bus)
  if (status === 'Unassigned') return '—'
  const entry = getLatestServiceEntry(bus.id)
  const parts = entry?.partsRequested?.map((p) => p.partName).filter(Boolean) ?? []
  if (parts.length === 0) {
    if (status === 'Waiting for Parts' && entry?.primaryPartType) return entry.primaryPartType
    return entry?.primaryPartType ?? '—'
  }
  if (parts.length <= 2) return parts.join(', ')
  return parts.slice(0, 2).join(', ') + ', ...'
}

function clearAllFilters() {
  filterSelections.value.garage = []
  filterSelections.value.busType = []
  filterSelections.value.mechanicId = []
  filterSelections.value.maintenanceStage = []
  filterSelections.value.partType = []
  pushQuery()
  loadBuses()
}

function isSelected(key, value) {
  return filterSelections.value[key]?.includes(value)
}

function handleClickOutside(e) {
  if (openDropdown.value && !e.target.closest('.filter-group--dropdown')) {
    openDropdown.value = null
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('click', handleClickOutside)
}

function goToBus(id) {
  router.push({ name: 'MaintenanceBusDetail', params: { id }, query: route.query })
}

function assignMechanic(busId, mechanicId) {
  assignMechanicToBus(busId, mechanicId).then(() => {
    assignDropdownBusId.value = null
    loadBuses()
  })
}

function mechanicName(bus) {
  const id = bus.assignedMechanicId
  if (!id) return '—'
  const m = mechanicsList.value.find((x) => x.id === id)
  return m?.name || id
}

function openAssignDropdown(busId, e) {
  e?.stopPropagation()
  assignDropdownBusId.value = assignDropdownBusId.value === busId ? null : busId
  statusEditBusId.value = null
  priorityEditBusId.value = null
  targetDateEditBusId.value = null
}

const isOperational = (bus) => bus.fleetStatus === 'Operational'
const showPriorityAsDash = (bus) => isOperational(bus) && (!bus.priority || bus.priority === 'Low')
const showPriorityEditable = (bus) => !isOperational(bus) || (bus.priority && bus.priority !== 'Low')

function openPriorityEdit(busId, e) {
  e?.stopPropagation()
  priorityEditBusId.value = priorityEditBusId.value === busId ? null : busId
  statusEditBusId.value = null
  targetDateEditBusId.value = null
}

function setPriority(busId, priority) {
  updateBusPriority(busId, priority).then(() => {
    priorityEditBusId.value = null
    loadBuses()
  })
}

function openTargetDateEdit(busId, e) {
  e?.stopPropagation()
  const b = buses.value.find((x) => x.id === busId)
  targetDateEditVal.value = b?.targetedReleaseDate || ''
  targetDateEditBusId.value = targetDateEditBusId.value === busId ? null : busId
  statusEditBusId.value = null
  priorityEditBusId.value = null
  assignDropdownBusId.value = null
}

function setTargetReleaseDate(busId, date) {
  const maxEta = getMaxPartEtaForBus(busId)
  const dateStr = (date || '').slice(0, 10)
  if (dateStr) {
    // Do not allow past dates
    if (dateStr < todayStr) return
    // Also enforce parts ETA constraint
    if (maxEta && dateStr < maxEta) return
  }
  updateBusTargetedReleaseDate(busId, dateStr || null).then(() => {
    targetDateEditBusId.value = null
    loadBuses()
  })
}

/** Min date for target release = max(today, max ETA of non-blocked parts) */
function minTargetDateForBus(bus) {
  const eta = getMaxPartEtaForBus(bus.id)
  if (!eta) return todayStr
  return eta > todayStr ? eta : todayStr
}

/** CSS class for target release date: red if past, yellow if within 2 days */
function targetDateClass(bus) {
  const d = bus.targetedReleaseDate
  if (!d) return ''
  const today = new Date().toISOString().slice(0, 10)
  if (d < today) return 'target-date target-date--past'
  const twoDays = new Date()
  twoDays.setDate(twoDays.getDate() + 2)
  const twoStr = twoDays.toISOString().slice(0, 10)
  if (d <= twoStr) return 'target-date target-date--soon'
  return 'target-date'
}

function openStatusEdit(busId, e) {
  e?.stopPropagation()
  statusEditBusId.value = statusEditBusId.value === busId ? null : busId
  assignDropdownBusId.value = null
  priorityEditBusId.value = null
  targetDateEditBusId.value = null
}

function setMaintenanceStatus(busId, status) {
  updateMaintenanceStatus(busId, status).then(() => {
    statusEditBusId.value = null
    loadBuses()
  })
}

const garageOptions = ref(['Garage 1', 'Garage 2'])

watch(
  () => route.query,
  () => {
    initFiltersFromQuery()
    loadBuses()
  },
  { immediate: true }
)

getMechanics().then((r) => (mechanicsList.value = r))
getMaintenanceStages().then((r) => (stagesList.value = r))
getPartTypes().then((r) => (partTypesList.value = r))
</script>

<template>
  <div class="maintenance-bus-list">
    <div class="page-header">
      <button type="button" class="back-btn" @click="router.push({ name: 'MaintenanceDashboard' })">
        ← Maintenance Dashboard
      </button>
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
            v-for="opt in garageOptions"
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
            v-for="opt in BUS_TYPE_OPTIONS"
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
        <label>Maintenance Stage</label>
        <button
          type="button"
          class="dropdown-trigger"
          :class="{ 'dropdown-trigger--open': openDropdown === 'maintenanceStage' }"
          @click.stop="openDropdown = openDropdown === 'maintenanceStage' ? null : 'maintenanceStage'"
        >
          <span class="dropdown-trigger-label">{{ labelFor(filterSelections.maintenanceStage) }}</span>
          <span class="dropdown-chevron" aria-hidden="true">▼</span>
        </button>
        <div v-show="openDropdown === 'maintenanceStage'" class="dropdown-panel">
          <label
            v-for="opt in stagesList"
            :key="opt"
            class="dropdown-option"
          >
            <input
              type="checkbox"
              :checked="filterSelections.maintenanceStage.includes(opt)"
              @change="toggleFilter('maintenanceStage', opt)"
            />
            <span>{{ opt }}</span>
          </label>
        </div>
      </div>

      <div class="filter-group filter-group--dropdown">
        <label>Impacted Parts</label>
        <button
          type="button"
          class="dropdown-trigger"
          :class="{ 'dropdown-trigger--open': openDropdown === 'partType' }"
          @click.stop="openDropdown = openDropdown === 'partType' ? null : 'partType'"
        >
          <span class="dropdown-trigger-label">{{ labelFor(filterSelections.partType) }}</span>
          <span class="dropdown-chevron" aria-hidden="true">▼</span>
        </button>
        <div v-show="openDropdown === 'partType'" class="dropdown-panel">
          <label
            v-for="opt in partTypesList"
            :key="opt"
            class="dropdown-option"
          >
            <input
              type="checkbox"
              :checked="filterSelections.partType.includes(opt)"
              @change="toggleFilter('partType', opt)"
            />
            <span>{{ opt }}</span>
          </label>
        </div>
      </div>

      <div class="filter-group filter-group--dropdown">
        <label>Mechanic</label>
        <button
          type="button"
          class="dropdown-trigger"
          :class="{ 'dropdown-trigger--open': openDropdown === 'mechanic' }"
          @click.stop="openDropdown = openDropdown === 'mechanic' ? null : 'mechanic'"
        >
          <span class="dropdown-trigger-label">
            {{ labelFor(filterSelections.mechanicId.map((id) => mechanicsList.find((m) => m.id === id)?.name || id)) }}
          </span>
          <span class="dropdown-chevron" aria-hidden="true">▼</span>
        </button>
        <div v-show="openDropdown === 'mechanic'" class="dropdown-panel">
          <label
            v-for="m in mechanicsList"
            :key="m.id"
            class="dropdown-option"
          >
            <input
              type="checkbox"
              :checked="filterSelections.mechanicId.includes(m.id)"
              @change="toggleFilter('mechanicId', m.id)"
            />
            <span>{{ m.name }}</span>
          </label>
        </div>
      </div>

      <div class="filter-group filter-group--sort">
        <label>Sort by</label>
        <select v-model="sortBy" class="filter-select">
          <option value="busNumber">Bus number</option>
          <option value="priority">Priority (Low → High)</option>
          <option value="priorityDesc">Priority (High → Low)</option>
          <option value="releaseDate">Release Date (Low → High)</option>
          <option value="releaseDateDesc">Release Date (High → Low)</option>
        </select>
      </div>
    </div>

    <div class="table-wrap">
      <table class="bus-table">
        <thead>
          <tr>
            <th>Bus Number</th>
            <th>Garage</th>
            <th>Maintenance Stage</th>
            <th>Impacted Parts</th>
            <th>Assigned mechanic</th>
            <th>Target Release Date</th>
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
            <td @click.stop>
              <span class="status-cell">
                <span v-if="statusEditBusId !== bus.id" :class="maintStatusClass(bus)" class="status-display edit-on-hover">
                  <span v-if="busMaintenanceStatus(bus) !== '—'" class="maint-status-badge">{{ busMaintenanceStatus(bus) }}</span>
                  <span v-else>—</span>
                  <button
                    type="button"
                    class="icon-btn"
                    title="Edit maintenance status"
                    @click="openStatusEdit(bus.id, $event)"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>
                    </svg>
                  </button>
                </span>
                <span v-else class="status-edit">
                  <select
                    :value="busMaintenanceStatus(bus) === '—' ? '' : busMaintenanceStatus(bus)"
                    class="priority-select status-select"
                    @change="setMaintenanceStatus(bus.id, $event.target.value || null)"
                    @click.stop
                  >
                    <option value="">—</option>
                    <option v-for="opt in stagesList" :key="opt" :value="opt">{{ opt }}</option>
                  </select>
                  <button type="button" class="icon-btn" @click="statusEditBusId = null">×</button>
                </span>
              </span>
            </td>
            <td>{{ busImpactedPartsDisplay(bus) }}</td>
            <td @click.stop>
              <span class="mechanic-cell">
                <span v-if="assignDropdownBusId !== bus.id" class="mechanic-value edit-on-hover">
                  {{ mechanicName(bus) }}
                  <button
                    type="button"
                    class="icon-btn"
                    title="Assign or reassign mechanic"
                    @click="openAssignDropdown(bus.id, $event)"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>
                    </svg>
                  </button>
                </span>
                <span v-else class="mechanic-edit">
                  <select
                    :value="bus.assignedMechanicId || ''"
                    class="priority-select"
                    @change="assignMechanic(bus.id, $event.target.value || null)"
                    @click.stop
                  >
                    <option value="">— Unassigned —</option>
                    <option v-for="m in mechanicsList" :key="m.id" :value="m.id">
                      {{ m.name }} ({{ m.expertise }})
                    </option>
                  </select>
                  <button type="button" class="icon-btn" @click="assignDropdownBusId = null">×</button>
                </span>
              </span>
            </td>
            <td @click.stop>
              <span class="target-date-cell">
                <span v-if="targetDateEditBusId !== bus.id" :class="targetDateClass(bus)" class="target-date-display edit-on-hover">
                  {{ bus.targetedReleaseDate || '—' }}
                  <button type="button" class="icon-btn" title="Edit target release date" @click="openTargetDateEdit(bus.id, $event)">
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
                  </button>
                </span>
                <span v-else class="target-date-edit">
                  <input
                    :value="targetDateEditBusId === bus.id ? targetDateEditVal : bus.targetedReleaseDate"
                    type="date"
                    :min="minTargetDateForBus(bus)"
                    class="priority-select target-date-input"
                    @input="targetDateEditVal = $event.target.value"
                    @click.stop
                  />
                  <button type="button" class="icon-btn" @click="setTargetReleaseDate(bus.id, targetDateEditVal)">✓</button>
                  <button type="button" class="icon-btn" @click="targetDateEditBusId = null">×</button>
                </span>
              </span>
            </td>
            <td @click.stop>
              <template v-if="showPriorityAsDash(bus)">—</template>
              <template v-else>
                <span v-if="priorityEditBusId !== bus.id" class="priority-cell edit-on-hover">
                  <span class="priority-badge" :class="'priority--' + (bus.priority || 'Low').toLowerCase()">{{ bus.priority || 'Low' }}</span>
                  <button v-if="showPriorityEditable(bus)" type="button" class="icon-btn" title="Change priority" @click="openPriorityEdit(bus.id, $event)">
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
                  </button>
                </span>
                <span v-else class="priority-edit">
                  <select :value="bus.priority || 'Low'" class="priority-select" @change="setPriority(bus.id, $event.target.value)" @click.stop>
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
    <p v-if="!loading && filteredAndSortedBuses.length === 0" class="empty">No buses match the filters.</p>
  </div>
</template>

<style scoped>
.maintenance-bus-list {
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
  color: var(--text-h, #111);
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
.multiselect {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.chip {
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  background: #fff;
  font-size: 0.8rem;
  color: #475569;
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s;
}
.chip:hover {
  border-color: #0d9488;
  color: #0f766e;
}
.chip.active {
  background: rgba(13, 148, 136, 0.08);
  border-color: #0d9488;
  color: #0f766e;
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

.maint-status-badge {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 6px;
  font-size: 0.8rem;
  font-weight: 500;
}
.maint-status--unassigned .maint-status-badge { background: #e5e7eb; color: #4b5563; }
.maint-status--inspection-pending .maint-status-badge { background: #fef9c3; color: #854d0e; }
.maint-status--in-repair .maint-status-badge { background: #dbeafe; color: #1e40af; }
.maint-status--waiting-for-parts .maint-status-badge { background: #ffedd5; color: #c2410c; }
.maint-status--quality-check .maint-status-badge { background: #f3e8ff; color: #6b21a8; }
.maint-status--ready-for-release .maint-status-badge { background: #dcfce7; color: #166534; }
.maint-status--released .maint-status-badge { background: #bbf7d0; color: #15803d; }

.status-cell {
  display: inline-block;
}
.status-display {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.status-edit {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.status-select {
  min-width: 160px;
}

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
.priority-edit {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.target-date-cell {
  display: inline-block;
}
.target-date-display {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.target-date--past { color: #dc2626; font-weight: 500; }
.target-date--soon { color: #ca8a04; font-weight: 500; }
.target-date-edit {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.target-date-input {
  min-width: 140px;
}

.mechanic-cell {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.mechanic-value {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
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
.mechanic-edit {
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

.empty {
  padding: 20px;
  color: var(--text-muted);
  font-size: 0.9rem;
}
</style>
