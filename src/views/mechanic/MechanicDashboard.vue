<script setup>
import { ref, computed, inject, onMounted, watch, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import {
  getBusesFiltered,
  getMaintenanceStages,
  getMechanicIdForUser,
  getLatestServiceEntry,
  getPartStatusesForBus,
  updateMaintenanceStatus,
} from '../../services/fleetService'

const router = useRouter()
const currentUser = inject('currentUser')

const PRIORITY_OPTIONS = ['High', 'Medium', 'Low']
const PART_STATUS_OPTIONS = ['Fulfilled', 'Pending PO', 'On Track', 'Delayed / Blocked']

const mechanicId = ref(null)
const buses = ref([])
const stagesList = ref([])
const loading = ref(true)
const editingStageBusId = ref(null)
const openDropdown = ref(null)
const priorityRef = ref(null)
const stageRef = ref(null)
const partStatusRef = ref(null)

const filters = ref({
  priority: [],
  maintenanceStage: [],
  partStatus: [],
})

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
    !stageRef.value?.contains(e.target) &&
    !partStatusRef.value?.contains(e.target)
  ) {
    openDropdown.value = null
  }
}
onMounted(() => document.addEventListener('click', handleClickOutside))
onUnmounted(() => document.removeEventListener('click', handleClickOutside))

/** Buses for current mechanic only, then apply client-side filters */
const filteredBuses = computed(() => {
  let list = [...buses.value]
  const f = filters.value
  if (f.priority?.length) {
    list = list.filter((b) => f.priority.includes(b.priority || 'Low'))
  }
  if (f.maintenanceStage?.length) {
    list = list.filter((b) => {
      const entry = getLatestServiceEntry(b.id)
      const stage = entry?.maintenanceStage || 'Unassigned'
      return f.maintenanceStage.includes(stage)
    })
  }
  if (f.partStatus?.length) {
    list = list.filter((b) => {
      const statuses = getPartStatusesForBus(b.id)
      return f.partStatus.some((s) => statuses.includes(s))
    })
  }
  return list
})

onMounted(() => {
  mechanicId.value = getMechanicIdForUser(currentUser?.value) || null
  getMaintenanceStages().then((r) => (stagesList.value = r || []))
})

watch(
  mechanicId,
  (id) => {
    if (!id) {
      buses.value = []
      loading.value = false
      return
    }
    loading.value = true
    getBusesFiltered({ mechanicId: id })
      .then((list) => {
        buses.value = list || []
      })
      .finally(() => {
        loading.value = false
      })
  },
  { immediate: true }
)

function startEditStage(busId) {
  editingStageBusId.value = editingStageBusId.value === busId ? null : busId
}

function setStage(busId, status) {
  updateMaintenanceStatus(busId, status || null).then((updated) => {
    if (updated) {
      const b = buses.value.find((x) => x.id === busId)
      if (b) b.maintenanceStatus = updated.maintenanceStatus
    }
    editingStageBusId.value = null
  })
}

function busStage(bus) {
  const entry = getLatestServiceEntry(bus.id)
  return entry?.maintenanceStage || bus.maintenanceStatus || '—'
}

function maintStatusClass(status) {
  if (!status || status === '—') return ''
  const slug = (status || '').replace(/\s+/g, '-').toLowerCase()
  return 'maint-status maint-status--' + slug
}

function viewDetails(busId) {
  router.push({ name: 'MechanicBusDetail', params: { id: busId } })
}

function onRowClick(bus, e) {
  if (editingStageBusId.value === bus.id) return
  if (e.target.closest('button') || e.target.closest('input') || e.target.closest('select')) return
  viewDetails(bus.id)
}
</script>

<template>
  <div class="mechanic-dashboard">
    <header class="page-header">
      <h1>My Workbench</h1>
      <p class="sub">Click any row to open bus details and update repair status.</p>
    </header>

    <template v-if="!mechanicId && !loading">
      <p class="empty-msg">Your mechanic account could not be resolved. Please contact support.</p>
    </template>
    <template v-else>
      <div class="filters-bar">
        <div ref="priorityRef" class="filter-group filter-group--dropdown">
          <label>Priority</label>
          <button
            type="button"
            class="dropdown-trigger"
            :class="{ 'dropdown-trigger--open': openDropdown === 'priority' }"
            @click.stop="openDropdown = openDropdown === 'priority' ? null : 'priority'"
          >
            <span class="dropdown-trigger-label">{{ labelFor(filters.priority) }}</span>
            <span class="dropdown-chevron" aria-hidden="true">▼</span>
          </button>
          <div v-show="openDropdown === 'priority'" class="dropdown-panel">
            <label
              v-for="opt in PRIORITY_OPTIONS"
              :key="opt"
              class="dropdown-option"
            >
              <input
                type="checkbox"
                :checked="filters.priority.includes(opt)"
                @change="toggleFilter('priority', opt)"
              />
              <span>{{ opt }}</span>
            </label>
          </div>
        </div>
        <div ref="stageRef" class="filter-group filter-group--dropdown">
          <label>Maintenance Stage</label>
          <button
            type="button"
            class="dropdown-trigger"
            :class="{ 'dropdown-trigger--open': openDropdown === 'stage' }"
            @click.stop="openDropdown = openDropdown === 'stage' ? null : 'stage'"
          >
            <span class="dropdown-trigger-label">{{ labelFor(filters.maintenanceStage) }}</span>
            <span class="dropdown-chevron" aria-hidden="true">▼</span>
          </button>
          <div v-show="openDropdown === 'stage'" class="dropdown-panel">
            <label
              v-for="opt in stagesList"
              :key="opt"
              class="dropdown-option"
            >
              <input
                type="checkbox"
                :checked="filters.maintenanceStage.includes(opt)"
                @change="toggleFilter('maintenanceStage', opt)"
              />
              <span>{{ opt }}</span>
            </label>
          </div>
        </div>
        <div ref="partStatusRef" class="filter-group filter-group--dropdown">
          <label>Part Status</label>
          <button
            type="button"
            class="dropdown-trigger"
            :class="{ 'dropdown-trigger--open': openDropdown === 'partStatus' }"
            @click.stop="openDropdown = openDropdown === 'partStatus' ? null : 'partStatus'"
          >
            <span class="dropdown-trigger-label">{{ labelFor(filters.partStatus) }}</span>
            <span class="dropdown-chevron" aria-hidden="true">▼</span>
          </button>
          <div v-show="openDropdown === 'partStatus'" class="dropdown-panel">
            <label
              v-for="opt in PART_STATUS_OPTIONS"
              :key="opt"
              class="dropdown-option"
            >
              <input
                type="checkbox"
                :checked="filters.partStatus.includes(opt)"
                @change="toggleFilter('partStatus', opt)"
              />
              <span>{{ opt }}</span>
            </label>
          </div>
        </div>
      </div>

      <div v-if="loading" class="loading-msg">Loading…</div>
      <div v-else-if="!buses.length" class="empty-msg">You have no buses assigned.</div>
      <div v-else class="table-card">
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Assigned bus</th>
                <th>Garage</th>
                <th>Priority</th>
                <th>Maintenance stage</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="bus in filteredBuses"
                :key="bus.id"
                class="clickable-row"
                @click="onRowClick(bus, $event)"
              >
                <td>
                  <strong>{{ bus.busNumber }}</strong>
                </td>
                <td>{{ bus.garage || '—' }}</td>
                <td>
                  <span class="priority-badge" :class="'priority--' + (bus.priority || 'Low').toLowerCase()">
                    {{ bus.priority || 'Low' }}
                  </span>
                </td>
                <td>
                  <template v-if="editingStageBusId === bus.id">
                    <select
                      :value="busStage(bus) === '—' ? '' : busStage(bus)"
                      class="stage-select"
                      @change="setStage(bus.id, $event.target.value || null)"
                      @click.stop
                    >
                      <option value="">—</option>
                      <option v-for="s in stagesList" :key="s" :value="s">{{ s }}</option>
                    </select>
                  </template>
                  <template v-else>
                    <span class="edit-on-hover">
                      <span v-if="busStage(bus) !== '—'" :class="maintStatusClass(busStage(bus))" class="maint-status-wrap">
                        <span class="maint-status-badge">{{ busStage(bus) }}</span>
                      </span>
                      <span v-else class="stage-text">—</span>
                      <button type="button" class="icon-btn" title="Change stage" @click.stop="startEditStage(bus.id)">
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
                      </button>
                    </span>
                  </template>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.mechanic-dashboard {
  max-width: 1200px;
}
.page-header {
  margin-bottom: 20px;
}
.page-header h1 {
  margin: 0 0 4px;
  font-size: 1.4rem;
  color: var(--text-h, #111);
}
.sub {
  margin: 0;
  font-size: 0.9rem;
  color: var(--text-muted, #6b7280);
}
.empty-msg,
.loading-msg {
  color: var(--text-muted);
  padding: 24px 0;
}

.filters-bar {
  /* uses shared filters-bar pattern from theme.css */
}

.table-card {
  background: var(--surface, #fff);
  border-radius: 12px;
  border: 1px solid var(--color-border-primary);
  overflow: hidden;
}
.table-wrap {
  overflow-x: auto;
}
.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.9rem;
}
.data-table th {
  text-align: left;
  padding: 12px 14px;
  background: var(--color-primary-50);
  font-weight: 600;
  color: var(--text-h);
}
.data-table td {
  padding: 10px 14px;
  border-top: 1px solid rgba(0, 0, 0, 0.06);
  text-align: left;
}
.data-table tbody tr:first-child td {
  border-top: 1px solid var(--color-border-primary);
}
.clickable-row {
  cursor: pointer;
}
.clickable-row:hover {
  background: var(--color-primary-50, rgba(139, 92, 246, 0.04));
}
.priority-badge {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 6px;
  font-size: 0.8rem;
  font-weight: 500;
}
.priority--high { background: #fef2f2; color: #dc2626; }
.priority--medium { background: #fffbeb; color: #d97706; }
.priority--low { background: #f0fdf4; color: #059669; }
.stage-text { margin-right: 4px; }
.maint-status-wrap {
  display: inline-block;
  margin-right: 4px;
}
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
.stage-select {
  padding: 6px 10px;
  border-radius: 6px;
  border: 1px solid var(--color-border-primary);
  font-size: 0.9rem;
  min-width: 160px;
}
.icon-btn {
  padding: 4px;
  border: none;
  background: none;
  cursor: pointer;
  color: var(--text-muted);
  vertical-align: middle;
}
.icon-btn:hover {
  color: var(--color-primary-600);
}
</style>
