<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { getPartsSummary, updatePartPriority, setPartNote } from '../../services/fleetService'

const router = useRouter()
const parts = ref([])
const loading = ref(true)
const priorityEditPartType = ref(null)
const notesEditPartType = ref(null)
const notesEditVal = ref('')

const PRIORITY_OPTIONS = ['High', 'Medium', 'Low']

const filters = ref({
  partNames: [],
  priorities: [],
})
const sortBy = ref('priorityDesc') // default: Part Priority (High -> Low)
const openDropdown = ref(null)

const partsWithBuses = computed(() => parts.value.filter((r) => (r.total ?? 0) > 0))

const partNameOptions = computed(() =>
  [...new Set(partsWithBuses.value.map((r) => r.partType))].sort(),
)

function labelFor(arr) {
  if (!arr?.length) return 'All'
  if (arr.length === 1) return arr[0]
  return `${arr.length} selected`
}

const PRIORITY_SCORE = {
  High: 3,
  Medium: 2,
  Low: 1,
}

const filteredAndSortedParts = computed(() => {
  let list = partsWithBuses.value

  if (filters.value.partNames?.length) {
    list = list.filter((r) => filters.value.partNames.includes(r.partType))
  }

  if (filters.value.priorities?.length) {
    list = list.filter((r) =>
      filters.value.priorities.includes(r.priority || 'Medium'),
    )
  }

  const sb = sortBy.value
  const getPriorityScore = (row) => PRIORITY_SCORE[row.priority || 'Medium'] ?? 2
  const getTotal = (row) => row.total ?? 0

  const sorted = [...list]

  if (sb === 'totalAsc') {
    sorted.sort((a, b) => getTotal(a) - getTotal(b))
  } else if (sb === 'totalDesc') {
    sorted.sort((a, b) => getTotal(b) - getTotal(a))
  } else if (sb === 'priorityAsc') {
    sorted.sort((a, b) => getPriorityScore(a) - getPriorityScore(b))
  } else if (sb === 'priorityDesc') {
    sorted.sort((a, b) => getPriorityScore(b) - getPriorityScore(a))
  }

  return sorted
})

function setPartPriority(partType, priority) {
  updatePartPriority(partType, priority).then(() => {
    priorityEditPartType.value = null
    return getPartsSummary().then((list) => {
      parts.value = list
    })
  })
}

function openPriorityEdit(partType, e) {
  e?.stopPropagation()
  priorityEditPartType.value = priorityEditPartType.value === partType ? null : partType
  notesEditPartType.value = null
}

function openNotesEdit(row) {
  notesEditPartType.value = notesEditPartType.value === row.partType ? null : row.partType
  notesEditVal.value = row.note ?? ''
  priorityEditPartType.value = null
}

function saveNotes(partType) {
  setPartNote(partType, notesEditVal.value).then(() => {
    const row = parts.value.find((r) => r.partType === partType)
    if (row) row.note = notesEditVal.value
    notesEditPartType.value = null
  })
}

function cancelNotes() {
  notesEditPartType.value = null
}

function handleClickOutside(e) {
  if (openDropdown.value && !e.target.closest('.filter-group--dropdown')) {
    openDropdown.value = null
  }
}

onMounted(() => {
  document.addEventListener('click', handleClickOutside)
  loading.value = true
  getPartsSummary()
    .then((list) => {
      parts.value = list
    })
    .finally(() => {
      loading.value = false
    })
})

onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside)
})
</script>

<template>
  <div class="parts-view">
    <div class="page-header">
      <button type="button" class="back-btn" @click="router.push({ name: 'MaintenanceDashboard' })">
        ← Maintenance Dashboard
      </button>
      <h1>Parts Blocking Repairs</h1>
      <p class="sub">Parts currently holding up maintenance, ranked by number of affected buses. Set priority to communicate urgency to the parts team.</p>
    </div>

    <div class="filters-bar">
      <div class="filter-group filter-group--dropdown">
        <label>Part name</label>
        <button
          type="button"
          class="dropdown-trigger"
          :class="{ 'dropdown-trigger--open': openDropdown === 'partName' }"
          @click.stop="openDropdown = openDropdown === 'partName' ? null : 'partName'"
        >
          <span class="dropdown-trigger-label">{{ labelFor(filters.partNames) }}</span>
          <span class="dropdown-chevron" aria-hidden="true">▼</span>
        </button>
        <div v-show="openDropdown === 'partName'" class="dropdown-panel">
          <label
            v-for="opt in partNameOptions"
            :key="opt"
            class="dropdown-option"
          >
            <input
              type="checkbox"
              :checked="filters.partNames.includes(opt)"
              @change="
                filters.partNames = filters.partNames.includes(opt)
                  ? filters.partNames.filter((p) => p !== opt)
                  : [...filters.partNames, opt]
              "
            />
            <span>{{ opt }}</span>
          </label>
        </div>
      </div>
      <div class="filter-group filter-group--dropdown">
        <label>Part priority</label>
        <button
          type="button"
          class="dropdown-trigger"
          :class="{ 'dropdown-trigger--open': openDropdown === 'priority' }"
          @click.stop="openDropdown = openDropdown === 'priority' ? null : 'priority'"
        >
          <span class="dropdown-trigger-label">{{ labelFor(filters.priorities) }}</span>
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
              :checked="filters.priorities.includes(opt)"
              @change="
                filters.priorities = filters.priorities.includes(opt)
                  ? filters.priorities.filter((p) => p !== opt)
                  : [...filters.priorities, opt]
              "
            />
            <span>{{ opt }}</span>
          </label>
        </div>
      </div>
      <div class="filter-group filter-group--sort">
        <label>Sort by</label>
        <select v-model="sortBy" class="filter-select">
          <option value="totalDesc">Buses Waiting (High → Low)</option>
          <option value="totalAsc">Buses Waiting (Low → High)</option>
          <option value="priorityDesc">Part Priority (High → Low)</option>
          <option value="priorityAsc">Part Priority (Low → High)</option>
        </select>
      </div>
    </div>

    <div v-if="loading" class="loading">Loading…</div>
    <div v-else class="table-wrap">
      <table class="bus-table">
        <thead>
          <tr>
            <th>Part Name</th>
            <th class="num">Buses Waiting</th>
            <th class="num">High</th>
            <th class="num">Medium</th>
            <th class="num">Low</th>
            <th>Part priority</th>
            <th>Notes</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in filteredAndSortedParts" :key="row.partType">
            <td>{{ row.partType }}</td>
            <td class="num">{{ row.total }}</td>
            <td class="num">{{ row.high }}</td>
            <td class="num">{{ row.medium }}</td>
            <td class="num">{{ row.low }}</td>
            <td>
              <span v-if="priorityEditPartType !== row.partType" class="priority-cell edit-on-hover">
                <span class="priority-badge" :class="'priority--' + (row.priority || 'Medium').toLowerCase()">
                  {{ row.priority || 'Medium' }}
                </span>
                <button type="button" class="icon-btn" title="Edit priority" @click="openPriorityEdit(row.partType, $event)">
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
                </button>
              </span>
              <span v-else class="priority-edit">
                <select
                  :value="row.priority || 'Medium'"
                  class="priority-select"
                  @change="setPartPriority(row.partType, $event.target.value)"
                >
                  <option v-for="p in PRIORITY_OPTIONS" :key="p" :value="p">{{ p }}</option>
                </select>
                <button type="button" class="icon-btn" title="Cancel" @click="priorityEditPartType = null">×</button>
              </span>
            </td>
            <td>
              <template v-if="notesEditPartType !== row.partType">
                <span class="edit-on-hover">
                  <span class="notes-preview">{{ row.note ? (row.note.slice(0, 40) + (row.note.length > 40 ? '…' : '')) : '—' }}</span>
                  <button type="button" class="icon-btn" title="Add or edit notes" @click="openNotesEdit(row)">
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
                  </button>
                </span>
              </template>
              <template v-else>
                <input v-model="notesEditVal" type="text" class="notes-input" placeholder="Add a note…" @keydown.enter="saveNotes(row.partType)" />
                <button type="button" class="icon-btn" title="Save" @click="saveNotes(row.partType)">✓</button>
                <button type="button" class="icon-btn" title="Cancel" @click="cancelNotes">×</button>
              </template>
            </td>
          </tr>
        </tbody>
      </table>
      <p v-if="!loading && filteredAndSortedParts.length === 0" class="empty">
        No parts data (no buses currently out of service with part info).
      </p>
    </div>
  </div>
</template>

<style scoped>
.parts-view {
  max-width: 1400px;
}
.page-header {
  margin-bottom: 16px;
}
.back-btn {
  background: none;
  border: none;
  color: var(--color-primary-600);
  font-size: 0.9rem;
  cursor: pointer;
  padding: 0 0 8px;
  margin-bottom: 4px;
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
.loading {
  padding: 20px;
  color: var(--text-muted);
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
.filter-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.filter-group label {
  font-size: 0.75rem;
  color: var(--text-muted);
}
.filter-input {
  padding: 6px 10px;
  border-radius: 6px;
  border: 1px solid var(--color-border-primary);
  font-size: 0.85rem;
  min-width: 160px;
}
.filter-group--dropdown {
  position: relative;
}
.filter-group--sort {
  flex: 0 0 auto;
  min-width: 160px;
  margin-left: auto;
}
.table-wrap {
  overflow-x: auto;
  background: var(--surface, #fff);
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
.bus-table th.num,
.bus-table td.num {
  text-align: right;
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
  font-size: 0.8rem;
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
.priority-select {
  padding: 6px 10px;
  border-radius: 6px;
  border: 1px solid var(--color-border-primary);
  font-size: 0.9rem;
  min-width: 100px;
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
.notes-preview {
  color: var(--text-muted);
  font-size: 0.85rem;
  margin-right: 4px;
}
.notes-input {
  padding: 6px 10px;
  border-radius: 6px;
  border: 1px solid var(--color-border-primary);
  font-size: 0.9rem;
  min-width: 180px;
  margin-right: 4px;
}
.empty {
  padding: 20px;
  color: var(--text-muted);
  font-size: 0.9rem;
}
</style>
