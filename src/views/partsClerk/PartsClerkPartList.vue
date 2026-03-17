<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  getPartRequests,
  getPartRequestsConsolidated,
  getPartTypes,
  updatePartRequest,
  getPartsClerkStatuses,
} from '../../services/fleetService'

const route = useRoute()
const router = useRouter()
const activeTab = ref('requests') // 'requests' | 'consolidated'
const requests = ref([])
const consolidated = ref([])
const partTypesList = ref([])
const statusOptions = ref([])
const loading = ref(true)
const statusEditId = ref(null)
const expectedByEditId = ref(null)
const expectedByEditVal = ref('')
const updateEditId = ref(null)
const updateEditVal = ref('')

const today = computed(() => {
  const d = new Date()
  return d.toISOString().slice(0, 10)
})
const todayPlus2 = computed(() => {
  const d = new Date()
  d.setDate(d.getDate() + 2)
  return d.toISOString().slice(0, 10)
})

const filters = ref({
  partPriority: [],
  partType: [],
  status: [],
})
const requestSortBy = ref('countAsc')
const consolidatedSortBy = ref('fulfillmentRateAsc')
const openDropdown = ref(null)
const partPriorityOptions = ['High', 'Medium', 'Low']

function labelFor(arr) {
  if (!arr?.length) return 'All'
  if (arr.length === 1) return arr[0]
  return `${arr.length} selected`
}

function toggleFilter(key, opt) {
  const a = filters.value[key] || []
  if (a.includes(opt)) filters.value[key] = a.filter((x) => x !== opt)
  else filters.value[key] = [...a, opt]
}

function initFromQuery() {
  const q = route.query
  filters.value.partPriority = q.partPriority ? [q.partPriority] : []
  filters.value.partType = q.partType ? [q.partType] : []
}

function buildFilter() {
  const f = {}
  if (filters.value.partPriority?.length) f.partPriority = filters.value.partPriority
  if (filters.value.partType?.length) f.partType = filters.value.partType
  if (filters.value.status?.length) f.status = filters.value.status
  return f
}

function sortRequests(list) {
  const sb = requestSortBy.value
  if (sb === 'countAsc') {
    return [...list].sort((a, b) => (a.quantity ?? 0) - (b.quantity ?? 0))
  }
  if (sb === 'countDesc') {
    return [...list].sort((a, b) => (b.quantity ?? 0) - (a.quantity ?? 0))
  }
  if (sb === 'expectedByAsc') {
    return [...list].sort((a, b) => {
      const da = a.expectedBy || null
      const db = b.expectedBy || null
      if (!da && !db) return 0
      if (!da) return 1
      if (!db) return -1
      return da.localeCompare(db)
    })
  }
  if (sb === 'expectedByDesc') {
    return [...list].sort((a, b) => {
      const da = a.expectedBy || null
      const db = b.expectedBy || null
      if (!da && !db) return 0
      if (!da) return 1
      if (!db) return -1
      return db.localeCompare(da)
    })
  }
  return list
}

function sortConsolidated(list) {
  const sb = consolidatedSortBy.value
  const getTotal = (row) =>
    (row.totalReceived ?? 0) +
    (row.fulfilled ?? 0) +
    (row.pendingPO ?? 0) +
    (row.onTrack ?? 0) +
    (row.delayedBlocked ?? 0)

  if (sb === 'fulfillmentRateAsc' || sb === 'fulfillmentRateDesc') {
    return [...list].sort((a, b) => {
      const ta = getTotal(a)
      const tb = getTotal(b)
      const ra = ta ? (a.fulfilled ?? 0) / ta : 0
      const rb = tb ? (b.fulfilled ?? 0) / tb : 0
      return sb === 'fulfillmentRateAsc' ? ra - rb : rb - ra
    })
  }
  if (sb === 'delayedBlockedAsc' || sb === 'delayedBlockedDesc') {
    return [...list].sort((a, b) =>
      sb === 'delayedBlockedAsc'
        ? (a.delayedBlocked ?? 0) - (b.delayedBlocked ?? 0)
        : (b.delayedBlocked ?? 0) - (a.delayedBlocked ?? 0),
    )
  }
  if (sb === 'pendingPOAsc' || sb === 'pendingPODesc') {
    return [...list].sort((a, b) =>
      sb === 'pendingPOAsc'
        ? (a.pendingPO ?? 0) - (b.pendingPO ?? 0)
        : (b.pendingPO ?? 0) - (a.pendingPO ?? 0),
    )
  }
  return list
}

function loadRequests() {
  loading.value = true
  getPartRequests(buildFilter())
    .then((list) => {
      requests.value = sortRequests(list)
    })
    .finally(() => {
      loading.value = false
    })
}

function loadConsolidated() {
  loading.value = true
  getPartRequestsConsolidated(buildFilter())
    .then((list) => {
      consolidated.value = sortConsolidated(list)
    })
    .finally(() => {
      loading.value = false
    })
}

function loadData() {
  if (activeTab.value === 'requests') loadRequests()
  else loadConsolidated()
}

function setRequestStatus(requestId, status) {
  updatePartRequest(requestId, { status }).then(() => {
    statusEditId.value = null
    loadRequests()
  })
}

function setRequestExpectedBy(requestId, dateStr) {
  const val = dateStr === '' || dateStr == null ? null : String(dateStr).slice(0, 10)
  updatePartRequest(requestId, { eta: val }).then(() => {
    const r = requests.value.find((x) => x.id === requestId)
    if (r) r.expectedBy = val
    r && (r.eta = val)
    expectedByEditId.value = null
  })
}

function setRequestLatestUpdate(requestId, text) {
  const val = (text || '').trim()
  updatePartRequest(requestId, { latestUpdate: val }).then(() => {
    const r = requests.value.find((x) => x.id === requestId)
    if (r) r.latestUpdate = val
    updateEditId.value = null
  })
}

function openStatusEdit(requestId, e) {
  e?.stopPropagation()
  statusEditId.value = statusEditId.value === requestId ? null : requestId
  expectedByEditId.value = null
  updateEditId.value = null
}

function openExpectedByEdit(req, e) {
  e?.stopPropagation()
  expectedByEditId.value = expectedByEditId.value === req.id ? null : req.id
  expectedByEditVal.value = req.expectedBy ? req.expectedBy.slice(0, 10) : ''
  statusEditId.value = null
  updateEditId.value = null
}

function cancelExpectedByEdit() {
  expectedByEditId.value = null
}

function openUpdateEdit(req, e) {
  e?.stopPropagation()
  updateEditId.value = updateEditId.value === req.id ? null : req.id
  updateEditVal.value = req.latestUpdate || ''
  statusEditId.value = null
  expectedByEditId.value = null
}

function cancelUpdateEdit() {
  updateEditId.value = null
}

/** Expected by date color: green > today+2, yellow <= today+2 (and not past), red < today */
function expectedByColor(dateStr) {
  if (!dateStr) return 'expected--none'
  const d = dateStr.slice(0, 10)
  if (d < today.value) return 'expected--red'
  if (d > todayPlus2.value) return 'expected--green'
  return 'expected--yellow'
}

function statusBadgeClass(status) {
  const slug = (status || '').toLowerCase().replace(/\s*\/\s*/g, '-').replace(/\s+/g, '-')
  return 'status-badge status-badge--' + (slug || 'pending')
}

function goBack() {
  router.push({ name: 'PartsClerkDashboard' })
}

function handleClickOutside(e) {
  if (openDropdown.value && !e.target.closest('.filter-group--dropdown')) {
    openDropdown.value = null
  }
}

onMounted(() => {
  document.addEventListener('click', handleClickOutside)
  initFromQuery()
  getPartTypes().then((r) => (partTypesList.value = r || []))
  getPartsClerkStatuses().then((r) => (statusOptions.value = r || []))
  loadData()
})
onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside)
})

watch(activeTab, () => loadData())
watch(
  () => filters.value,
  () => loadData(),
  { deep: true }
)

watch(requestSortBy, (val) => {
  // resort current requests in place when sort selection changes
  requests.value = sortRequests(requests.value)
})

watch(consolidatedSortBy, (val) => {
  // resort current consolidated rows in place when sort selection changes
  consolidated.value = sortConsolidated(consolidated.value)
})
</script>

<template>
  <div class="parts-clerk-list">
    <div class="page-header">
      <button type="button" class="back-btn" @click="goBack">← Parts Requests</button>
    </div>

    <div class="tabs">
      <button
        type="button"
        class="tab"
        :class="{ active: activeTab === 'requests' }"
        @click="activeTab = 'requests'"
      >
        Request view
      </button>
      <button
        type="button"
        class="tab"
        :class="{ active: activeTab === 'consolidated' }"
        @click="activeTab = 'consolidated'"
      >
        Consolidated view
      </button>
    </div>

    <!-- Request view -->
    <template v-if="activeTab === 'requests'">
      <header class="view-header">
        <h1>All Requests</h1>
        <p class="sub">Individual part requests by garage and priority.</p>
      </header>
      <div class="filters-bar">
        <div class="filter-group filter-group--dropdown">
          <label>Part priority</label>
          <button
            type="button"
            class="dropdown-trigger"
            :class="{ 'dropdown-trigger--open': openDropdown === 'reqPartPriority' }"
            @click.stop="openDropdown = openDropdown === 'reqPartPriority' ? null : 'reqPartPriority'"
          >
            <span class="dropdown-trigger-label">{{ labelFor(filters.partPriority) }}</span>
            <span class="dropdown-chevron" aria-hidden="true">▼</span>
          </button>
          <div v-show="openDropdown === 'reqPartPriority'" class="dropdown-panel">
            <label
              v-for="opt in partPriorityOptions"
              :key="opt"
              class="dropdown-option"
            >
              <input
                type="checkbox"
                :checked="filters.partPriority.includes(opt)"
                @change="toggleFilter('partPriority', opt)"
              />
              <span>{{ opt }}</span>
            </label>
          </div>
        </div>
        <div class="filter-group filter-group--dropdown">
          <label>Part name</label>
          <button
            type="button"
            class="dropdown-trigger"
            :class="{ 'dropdown-trigger--open': openDropdown === 'reqPartType' }"
            @click.stop="openDropdown = openDropdown === 'reqPartType' ? null : 'reqPartType'"
          >
            <span class="dropdown-trigger-label">{{ labelFor(filters.partType) }}</span>
            <span class="dropdown-chevron" aria-hidden="true">▼</span>
          </button>
          <div v-show="openDropdown === 'reqPartType'" class="dropdown-panel">
            <label
              v-for="t in partTypesList"
              :key="t"
              class="dropdown-option"
            >
              <input
                type="checkbox"
                :checked="filters.partType.includes(t)"
                @change="toggleFilter('partType', t)"
              />
              <span>{{ t }}</span>
            </label>
          </div>
        </div>
        <div class="filter-group filter-group--sort">
          <label>Sort by</label>
          <select v-model="requestSortBy" class="filter-select">
            <option value="countAsc">Part count (Low → High)</option>
            <option value="countDesc">Part count (High → Low)</option>
            <option value="expectedByAsc">Expected by (Low → High)</option>
            <option value="expectedByDesc">Expected by (High → Low)</option>
          </select>
        </div>
      </div>
      <div v-if="loading" class="loading">Loading…</div>
      <div v-else class="table-card">
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Request ID</th>
                <th>Part name</th>
                <th>Requesting garage</th>
                <th>Part priority</th>
                <th class="num">Count</th>
                <th>Expected by</th>
                <th>Latest update</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="req in requests" :key="req.id">
              <td>{{ req.id }}</td>
              <td>{{ req.partName }}</td>
              <td>{{ req.garage }}</td>
              <td>
                <span class="priority-badge" :class="'priority--' + (req.partPriority || 'medium').toLowerCase()">
                  {{ req.partPriority || 'Medium' }}
                </span>
              </td>
              <td class="num">{{ req.quantity }}</td>
              <td>
                <span v-if="expectedByEditId !== req.id" class="expected-by-cell edit-on-hover">
                  <span :class="expectedByColor(req.expectedBy)" class="expected-by-value">
                    {{ req.expectedBy || '—' }}
                  </span>
                  <button type="button" class="icon-btn" title="Edit expected by" @click="openExpectedByEdit(req, $event)">
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
                  </button>
                </span>
                <span v-else class="expected-by-edit">
                  <input
                    v-model="expectedByEditVal"
                    type="date"
                    class="expected-by-input"
                    @keydown.enter="setRequestExpectedBy(req.id, expectedByEditVal)"
                  />
                  <button type="button" class="icon-btn" title="Save" @click="setRequestExpectedBy(req.id, expectedByEditVal)">✓</button>
                  <button type="button" class="icon-btn" title="Cancel" @click="cancelExpectedByEdit">×</button>
                </span>
              </td>
              <td>
                <span v-if="updateEditId !== req.id" class="update-cell edit-on-hover">
                  <span class="update-text">{{ req.latestUpdate || '—' }}</span>
                  <button
                    type="button"
                    class="icon-btn"
                    title="Edit latest update"
                    @click="openUpdateEdit(req, $event)"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
                  </button>
                </span>
                <span v-else class="update-edit">
                  <input
                    v-model="updateEditVal"
                    type="text"
                    class="update-input"
                    placeholder="Add latest update…"
                    @keydown.enter="setRequestLatestUpdate(req.id, updateEditVal)"
                  />
                  <button
                    type="button"
                    class="icon-btn"
                    title="Save"
                    @click="setRequestLatestUpdate(req.id, updateEditVal)"
                  >
                    ✓
                  </button>
                  <button type="button" class="icon-btn" title="Cancel" @click="cancelUpdateEdit">×</button>
                </span>
              </td>
              <td>
                <span v-if="statusEditId !== req.id" class="status-cell edit-on-hover">
                  <span :class="statusBadgeClass(req.status)" class="status-badge">{{ req.status }}</span>
                  <button type="button" class="icon-btn" title="Edit status" @click="openStatusEdit(req.id, $event)">
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
                  </button>
                </span>
                <span v-else class="status-edit">
                  <select
                    :value="req.status"
                    class="status-select"
                    @change="setRequestStatus(req.id, $event.target.value)"
                  >
                    <option v-for="s in statusOptions" :key="s" :value="s">{{ s }}</option>
                  </select>
                  <button type="button" class="icon-btn" title="Cancel" @click="statusEditId = null">×</button>
                </span>
              </td>
            </tr>
            </tbody>
          </table>
        </div>
        <p v-if="!loading && requests.length === 0" class="empty">No requests match the filters.</p>
      </div>
    </template>

    <!-- Consolidated view -->
    <template v-if="activeTab === 'consolidated'">
      <header class="view-header">
        <h1>Summary by Parts</h1>
        <p class="sub">Aggregated quantities grouped by part name.</p>
      </header>
      <div class="filters-bar">
        <div class="filter-group filter-group--dropdown">
          <label>Part priority</label>
          <button
            type="button"
            class="dropdown-trigger"
            :class="{ 'dropdown-trigger--open': openDropdown === 'partPriority' }"
            @click.stop="openDropdown = openDropdown === 'partPriority' ? null : 'partPriority'"
          >
            <span class="dropdown-trigger-label">{{ labelFor(filters.partPriority) }}</span>
            <span class="dropdown-chevron" aria-hidden="true">▼</span>
          </button>
          <div v-show="openDropdown === 'partPriority'" class="dropdown-panel">
            <label
              v-for="opt in partPriorityOptions"
              :key="opt"
              class="dropdown-option"
            >
              <input
                type="checkbox"
                :checked="filters.partPriority.includes(opt)"
                @change="toggleFilter('partPriority', opt)"
              />
              <span>{{ opt }}</span>
            </label>
          </div>
        </div>
        <div class="filter-group filter-group--dropdown">
          <label>Part type</label>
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
            <label
              v-for="t in partTypesList"
              :key="t"
              class="dropdown-option"
            >
              <input
                type="checkbox"
                :checked="filters.partType.includes(t)"
                @change="toggleFilter('partType', t)"
              />
              <span>{{ t }}</span>
            </label>
          </div>
        </div>
        <div class="filter-group filter-group--dropdown">
          <label>Status</label>
          <button
            type="button"
            class="dropdown-trigger"
            :class="{ 'dropdown-trigger--open': openDropdown === 'status' }"
            @click.stop="openDropdown = openDropdown === 'status' ? null : 'status'"
          >
            <span class="dropdown-trigger-label">{{ labelFor(filters.status) }}</span>
            <span class="dropdown-chevron" aria-hidden="true">▼</span>
          </button>
          <div v-show="openDropdown === 'status'" class="dropdown-panel">
            <label
              v-for="s in statusOptions"
              :key="s"
              class="dropdown-option"
            >
              <input
                type="checkbox"
                :checked="filters.status.includes(s)"
                @change="toggleFilter('status', s)"
              />
              <span>{{ s }}</span>
            </label>
          </div>
        </div>
        <div class="filter-group filter-group--sort">
          <label>Sort by</label>
          <select v-model="consolidatedSortBy" class="filter-select">
            <option value="fulfillmentRateAsc">Fulfillment rate (Low → High)</option>
            <option value="fulfillmentRateDesc">Fulfillment rate (High → Low)</option>
            <option value="delayedBlockedDesc">Delayed / Blocked (High → Low)</option>
            <option value="delayedBlockedAsc">Delayed / Blocked (Low → High)</option>
            <option value="pendingPODesc">Pending PO (High → Low)</option>
            <option value="pendingPOAsc">Pending PO (Low → High)</option>
          </select>
        </div>
      </div>
      <div v-if="loading" class="loading">Loading…</div>
      <div v-else class="table-card">
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Part name</th>
                <th class="num">Total Received</th>
                <th class="num">Fulfilled</th>
                <th class="num">Pending PO</th>
                <th class="num">On Track</th>
                <th class="num">Delayed / Blocked</th>
                <th class="num">Fulfillment rate</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in consolidated" :key="row.partName">
              <td>{{ row.partName }}</td>
              <td class="num">{{ row.totalReceived }}</td>
              <td class="num">{{ row.fulfilled }}</td>
              <td class="num">{{ row.pendingPO }}</td>
              <td class="num">{{ row.onTrack }}</td>
              <td class="num">{{ row.delayedBlocked }}</td>
              <td class="num">{{ row.totalReceived ? Math.round((row.fulfilled / row.totalReceived) * 100) + "%" : "—" }}</td>
            </tr>
            </tbody>
          </table>
        </div>
        <p v-if="!loading && consolidated.length === 0" class="empty">No data match the filters.</p>
      </div>
    </template>
  </div>
</template>

<style scoped>
.parts-clerk-list {
  max-width: 1200px;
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
  padding: 0;
}
.back-btn:hover {
  text-decoration: underline;
}
.tabs {
  display: flex;
  gap: 4px;
  margin-bottom: 20px;
}
.tab {
  padding: 8px 16px;
  border-radius: 8px;
  border: 1px solid var(--color-border-primary);
  background: var(--surface);
  font-size: 0.9rem;
  cursor: pointer;
}
.tab.active {
  background: var(--color-primary-600);
  border-color: var(--color-primary-600);
  color: #fff;
}
.view-header {
  margin-bottom: 16px;
}
.view-header h1 {
  margin: 0 0 4px;
  font-size: 1.35rem;
}
.sub {
  margin: 0;
  font-size: 0.9rem;
  color: var(--text-muted);
}
.filters-row {
  display: flex;
  flex-wrap: wrap;
  gap: 16px 20px;
  margin-bottom: 16px;
  align-items: flex-end;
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
.filter-select {
  padding: 6px 10px;
  border-radius: 6px;
  border: 1px solid var(--color-border-primary);
  font-size: 0.85rem;
  min-width: 140px;
}
.filter-group--dropdown {
  /* uses shared dropdown pattern from theme.css */
}
.filter-group--sort {
  flex: 0 0 auto;
  min-width: 160px;
  margin-left: auto;
}
.loading {
  padding: 20px;
  color: var(--text-muted);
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
.data-table th.num,
.data-table td.num {
  text-align: right;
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
.status-cell,
.status-edit {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.status-badge {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 6px;
  font-size: 0.8rem;
  font-weight: 500;
}
.status-badge--fulfilled { background: #dcfce7; color: #166534; }
.status-badge--pending-po { background: #fef9c3; color: #ca8a04; }
.status-badge--on-track { background: #dbeafe; color: #1e40af; }
.status-badge--delayed-blocked { background: #fee2e2; color: #b91c1c; }
.status-select {
  padding: 6px 8px;
  border-radius: 6px;
  border: 1px solid var(--color-border-primary);
  font-size: 0.85rem;
  min-width: 140px;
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
.expected-by-cell,
.expected-by-edit,
.update-cell,
.update-edit {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.expected-by-value {
  font-weight: 500;
}
.expected--green { color: #059669; }
.expected--yellow { color: #ca8a04; }
.expected--red { color: #dc2626; }
.expected--none { color: var(--text-muted); }
.expected-by-input {
  padding: 6px 8px;
  border-radius: 6px;
  border: 1px solid var(--color-border-primary);
  font-size: 0.85rem;
  min-width: 120px;
}
.update-text {
  font-size: 0.85rem;
  color: var(--text-muted);
}
.update-input {
  padding: 6px 8px;
  border-radius: 6px;
  border: 1px solid var(--color-border-primary);
  font-size: 0.85rem;
  min-width: 160px;
}
.empty {
  padding: 16px 24px;
  color: var(--text-muted);
  font-size: 0.9rem;
}
</style>
