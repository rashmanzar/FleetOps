<script setup>
import { ref, onMounted, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  getBusById,
  getServiceHistoryByBusId,
  updateBusPriority,
  getMechanics,
  getMaintenanceStages,
  assignMechanicToBus,
  updateMaintenanceStatus,
  updateBusTargetedReleaseDate,
  updateBusNextServiceDueDate,
  addServiceHistoryEntry,
} from '../../services/fleetService'

const props = defineProps({
  id: { type: String, required: true },
})

const route = useRoute()
const router = useRouter()

const bus = ref(null)
const serviceLog = ref([])
const loading = ref(true)
const mechanicsList = ref([])
const stagesList = ref([])
const editingStage = ref(false)
const editingTargetDate = ref(false)
const targetDateEditVal = ref('')
const editingNextServiceDue = ref(false)
const nextServiceDueEditVal = ref('')
const editingPriority = ref(false)
const editingAssignedMechanic = ref(false)
const priorityOptions = ['High', 'Medium', 'Low']
const selectedPriority = computed({
  get: () => bus.value?.priority || 'Low',
  set: (v) => {
    if (bus.value) bus.value.priority = v
  },
})

const assignedMechanicName = computed(() => {
  const id = bus.value?.assignedMechanicId
  if (!id) return null
  const m = mechanicsList.value.find((x) => x.id === id)
  return m?.name || id
})

const maintenanceStage = computed(() => bus.value?.maintenanceStatus || '—')
const showNextServiceDue = computed(() => {
  const stage = maintenanceStage.value
  return stage === 'Ready for Release' || stage === 'Released'
})
const showTargetedReleaseDate = computed(() => {
  const stage = maintenanceStage.value
  return stage && stage !== 'Released' && stage !== 'Ready for Release' && stage !== 'Unassigned'
})

/** Issues rows from service log: Issue (issueSummary), Status (issueStatus), Notes */
const issuesRows = computed(() =>
  (serviceLog.value || [])
    .filter((e) => (e.issueSummary || '').trim())
    .map((e) => ({
      issue: e.issueSummary || '—',
      status: e.issueStatus || e.maintenanceStatus || '—',
      notes: e.notes || '—',
    })),
)
/** Parts rows: flatten partsRequested from all service log entries */
const partsRows = computed(() => {
  const out = []
  const log = serviceLog.value || []
  for (const entry of log) {
    const parts = entry.partsRequested || []
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i]
      out.push({
        requestId: `${entry.id}-${i}`,
        partName: p.partName || '—',
        status: p.status || '—',
        eta: p.eta != null ? p.eta : '—',
        latestUpdate: p.latestUpdate || '',
      })
    }
  }
  return out
})

const notesLog = computed(() =>
  (serviceLog.value || [])
    .filter((e) => (e.notes || '').trim())
    .map((e) => ({
      id: e.id,
      date: e.serviceDate,
      text: e.notes,
    })),
)

const newNote = ref('')
const todayStr = new Date().toISOString().slice(0, 10)

function maintStatusClass(status) {
  if (!status || status === '—') return ''
  const slug = (status || '').replace(/\s+/g, '-').toLowerCase()
  return 'maint-status maint-status--' + slug
}

function goBack() {
  router.push({ path: '/maintenance/buses', query: route.query })
}

function setPriority(priority) {
  selectedPriority.value = priority
  updateBusPriority(props.id, priority)
}

function assignMechanic(mechanicId) {
  assignMechanicToBus(props.id, mechanicId).then((b) => {
    if (b) bus.value = b
  })
}

function setStage(status) {
  updateMaintenanceStatus(props.id, status || null).then((b) => {
    if (b) bus.value = b
    editingStage.value = false
  })
}

function setTargetedReleaseDate(date) {
  const d = (date || '').slice(0, 10)
  if (d) {
    if (d < todayStr) {
      editingTargetDate.value = false
      return
    }
  }
  updateBusTargetedReleaseDate(props.id, d || null).then((b) => {
    if (b) bus.value = b
    editingTargetDate.value = false
  })
}

function setNextServiceDue(date) {
  updateBusNextServiceDueDate(props.id, date || null).then((b) => {
    if (b) bus.value = b
    editingNextServiceDue.value = false
  })
}

function addNote() {
  const text = (newNote.value || '').trim()
  if (!text) return
  addServiceHistoryEntry(props.id, { notes: text, serviceType: 'Note', issueSummary: 'Note' }).then((entry) => {
    if (entry) {
      serviceLog.value = [...serviceLog.value, entry]
      newNote.value = ''
    }
  })
}

onMounted(() => {
  loading.value = true
  Promise.all([
    getBusById(props.id),
    getServiceHistoryByBusId(props.id),
    getMechanics(),
    getMaintenanceStages(),
  ])
    .then(([b, log, mechs, stages]) => {
      bus.value = b
      serviceLog.value = log || []
      mechanicsList.value = mechs || []
      stagesList.value = stages || []
    })
    .finally(() => {
      loading.value = false
    })
})
</script>

<template>
  <div class="bus-detail">
    <div class="page-header">
      <button type="button" class="back-btn" @click="goBack">← Bus list</button>
      <h1 v-if="bus">{{ bus.name }}</h1>
      <p v-if="bus" class="sub">{{ bus.busNumber }} · {{ bus.garage }} · {{ bus.busType }}</p>
    </div>

    <template v-if="loading">
      <p>Loading…</p>
    </template>
    <template v-else-if="bus">
      <section class="detail-section">
        <h2>Details</h2>
        <dl class="detail-grid">
          <dt>Bus Number</dt>
          <dd>{{ bus.busNumber }}</dd>
          <dt>VIN</dt>
          <dd>{{ bus.id }}</dd>
          <dt>License Plate</dt>
          <dd>{{ bus.licensePlate || '—' }}</dd>
          <dt>Route</dt>
          <dd>{{ bus.route }}</dd>
          <dt>Vehicle status</dt>
          <dd>
            <span class="status" :class="'status--' + (bus.fleetStatus || '').replace(/\s/g, '-').toLowerCase()">
              {{ bus.fleetStatus }}
            </span>
          </dd>
          <dt>Maintenance status</dt>
          <dd>
            <span v-if="!editingStage" class="overview-editable edit-on-hover">
              <span v-if="bus.maintenanceStatus" :class="maintStatusClass(bus.maintenanceStatus)" class="maint-status-wrap">
                <span class="maint-status-badge">{{ bus.maintenanceStatus }}</span>
              </span>
              <span v-else>—</span>
              <button type="button" class="icon-btn" title="Edit maintenance status" @click="editingStage = true">
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
              </button>
            </span>
            <span v-else class="overview-edit">
              <select :value="bus.maintenanceStatus || ''" class="filter-select overview-select" @change="setStage($event.target.value || null)">
                <option value="">—</option>
                <option v-for="opt in stagesList" :key="opt" :value="opt">{{ opt }}</option>
              </select>
              <button type="button" class="icon-btn" @click="editingStage = false">×</button>
            </span>
          </dd>
          <dt>Odometer</dt>
          <dd>{{ bus.odometerKm?.toLocaleString() }} km</dd>
          <dt>Last service</dt>
          <dd>{{ bus.lastServiceDate }}</dd>
          <dt>Next service due</dt>
          <dd>
            <span v-if="!editingNextServiceDue" class="overview-editable edit-on-hover">
              {{ bus.nextServiceDueDate || '—' }}
              <button
                type="button"
                class="icon-btn"
                title="Edit next service due"
                @click="nextServiceDueEditVal = bus.nextServiceDueDate || ''; editingNextServiceDue = true"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
              </button>
            </span>
            <span v-else class="overview-edit">
              <input v-model="nextServiceDueEditVal" type="date" class="filter-input overview-input" />
              <button type="button" class="icon-btn" @click="setNextServiceDue(nextServiceDueEditVal); editingNextServiceDue = false">✓</button>
              <button type="button" class="icon-btn" @click="editingNextServiceDue = false">×</button>
            </span>
          </dd>
          <dt>Accessible</dt>
          <dd>{{ bus.isAccessible ? 'Yes' : 'No' }}</dd>
          <dt>Fuel type</dt>
          <dd>{{ bus.fuelType }}</dd>
        </dl>
      </section>

      <section class="detail-section">
        <h2>Triage</h2>
        <dl class="detail-grid triage-grid">
          <dt>Priority</dt>
          <dd>
            <span v-if="!editingPriority" class="overview-editable edit-on-hover">
              <span class="priority-badge" :class="'priority--' + (bus.priority || 'Low').toLowerCase()">
                {{ bus.priority || 'Low' }}
              </span>
              <button
                type="button"
                class="icon-btn"
                title="Edit priority"
                @click="editingPriority = true"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
              </button>
            </span>
            <span v-else class="overview-edit">
              <select
                :value="bus.priority || 'Low'"
                class="filter-select"
                @change="setPriority(($event.target).value); editingPriority = false"
              >
                <option v-for="p in priorityOptions" :key="p" :value="p">
                  {{ p }}
                </option>
              </select>
              <button type="button" class="icon-btn" @click="editingPriority = false">×</button>
            </span>
          </dd>
          <dt>Assigned Mechanic</dt>
          <dd>
            <span v-if="!editingAssignedMechanic" class="overview-editable edit-on-hover">
              <span>{{ assignedMechanicName || '—' }}</span>
              <button
                type="button"
                class="icon-btn"
                title="Edit assigned mechanic"
                @click="editingAssignedMechanic = true"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
              </button>
            </span>
            <span v-else class="overview-edit">
              <select
                :value="bus.assignedMechanicId || ''"
                class="filter-select"
                @change="assignMechanic(($event.target).value || null); editingAssignedMechanic = false"
              >
                <option value="">— Unassigned —</option>
                <option v-for="m in mechanicsList" :key="m.id" :value="m.id">
                  {{ m.name }} ({{ m.expertise }}, {{ m.level }})
                </option>
              </select>
              <button type="button" class="icon-btn" @click="editingAssignedMechanic = false">×</button>
            </span>
          </dd>
          <dt>Targeted Release Date</dt>
          <dd>
            <span v-if="!editingTargetDate" class="overview-editable edit-on-hover">
              {{ bus.targetedReleaseDate || '—' }}
              <button
                type="button"
                class="icon-btn"
                title="Edit targeted release date"
                @click="editingTargetDate = true; targetDateEditVal = bus.targetedReleaseDate || ''"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
              </button>
            </span>
            <span v-else class="overview-edit">
              <input v-model="targetDateEditVal" type="date" :min="todayStr" class="filter-input overview-input" />
              <button type="button" class="icon-btn" @click="setTargetedReleaseDate(targetDateEditVal || null); editingTargetDate = false">✓</button>
              <button type="button" class="icon-btn" @click="editingTargetDate = false">×</button>
            </span>
          </dd>
        </dl>
      </section>

      <section class="detail-section">
        <h2>Issues</h2>
        <div v-if="!issuesRows.length" class="empty-log">No issues recorded.</div>
        <table v-else class="data-table">
          <thead>
            <tr>
              <th>Issue</th>
              <th>Status</th>
              <th>Notes</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, i) in issuesRows" :key="i">
              <td>{{ row.issue }}</td>
              <td>{{ row.status }}</td>
              <td>{{ row.notes }}</td>
            </tr>
          </tbody>
        </table>
      </section>

      <section class="detail-section">
        <h2>Parts</h2>
        <div v-if="!partsRows.length" class="empty-log">No parts requested.</div>
        <table v-else class="data-table">
          <thead>
            <tr>
              <th>Request ID</th>
              <th>Part name</th>
              <th>Status</th>
              <th>ETA</th>
              <th>Latest update</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, i) in partsRows" :key="i">
              <td>{{ row.requestId }}</td>
              <td>{{ row.partName }}</td>
              <td>{{ row.status }}</td>
              <td>{{ row.eta }}</td>
              <td>{{ row.latestUpdate || '—' }}</td>
            </tr>
          </tbody>
        </table>
      </section>

      <section class="detail-section">
        <h2>Service log</h2>
        <div v-if="serviceLog.length === 0" class="empty-log">
          No service history for this bus.
        </div>
        <ul v-else class="log-list">
          <li v-for="entry in serviceLog" :key="entry.id" class="log-item">
            <div class="log-meta">
              <strong>{{ entry.serviceDate }}</strong>
              <span class="log-type">{{ entry.serviceType }}</span>
              <span class="log-category">{{ entry.issueCategory }}</span>
              <span v-if="entry.maintenanceStage || entry.maintenanceStatus" :class="maintStatusClass(entry.maintenanceStage || entry.maintenanceStatus)" class="log-stage maint-status-wrap">
              <span class="maint-status-badge">{{ entry.maintenanceStage || entry.maintenanceStatus }}</span>
            </span>
            </div>
            <p class="log-summary">{{ entry.issueSummary }}</p>
            <p v-if="entry.notes" class="log-notes">{{ entry.notes }}</p>
            <p class="log-status">
              Stage: {{ entry.maintenanceStage || entry.maintenanceStatus || '—' }}
              <span v-if="entry.assignedMechanicId"> · Mechanic: {{ entry.assignedMechanicId }}</span>
            </p>
            <div v-if="entry.partsRequested?.length" class="log-parts">
              Parts requested:
              <ul>
                <li v-for="(part, i) in entry.partsRequested" :key="i">
                  {{ part.partName }} × {{ part.quantity }} — {{ part.status }}
                  <span v-if="part.eta"> (ETA {{ part.eta }})</span>
                </li>
              </ul>
            </div>
          </li>
        </ul>
      </section>
      <section class="detail-section">
        <h2>Notes log</h2>
        <div class="notes-form">
          <textarea
            v-model="newNote"
            class="notes-input"
            rows="2"
            placeholder="Add a note about this bus"
          />
          <button type="button" class="notes-btn" :disabled="!newNote.trim()" @click="addNote">Add note</button>
        </div>
        <div v-if="!notesLog.length" class="empty-log">No notes yet.</div>
        <ul v-else class="notes-list">
          <li v-for="entry in notesLog" :key="entry.id" class="notes-item">
            <div class="notes-meta">
              <span class="notes-date">{{ entry.date }}</span>
            </div>
            <p class="notes-text">{{ entry.text }}</p>
          </li>
        </ul>
      </section>
    </template>
    <template v-else>
      <p>Bus not found.</p>
    </template>
  </div>
</template>

<style scoped>
.bus-detail {
  max-width: 800px;
}
.page-header {
  margin-bottom: 24px;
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
.page-header h1 {
  margin: 0 0 4px;
  font-size: 1.5rem;
}
.sub {
  margin: 0;
  font-size: 0.9rem;
  color: var(--text-muted);
}
.detail-section {
  margin-bottom: 28px;
  padding: 20px;
  background: var(--surface);
  border-radius: 12px;
  border: 1px solid var(--color-border-primary);
}
.detail-section h2 {
  margin: 0 0 12px;
  font-size: 1.1rem;
}
.detail-grid {
  display: grid;
  grid-template-columns: 140px 1fr;
  gap: 8px 16px;
  font-size: 0.9rem;
}
.detail-grid dt {
  color: var(--text-muted);
}
.detail-grid dd {
  margin: 0;
}
.triage-grid {
  margin-top: 16px;
}
.priority-badge {
  display: inline-block;
  padding: 4px 10px;
  border-radius: 6px;
  font-size: 0.9rem;
  font-weight: 500;
}
.priority--high {
  background: #fee2e2;
  color: #b91c1c;
}
.priority--medium {
  background: #fef3c7;
  color: #b45309;
}
.priority--low {
  background: #dcfce7;
  color: #166534;
}
.overview-editable {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.overview-edit {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.overview-select {
  min-width: 180px;
}
.overview-input {
  padding: 6px 10px;
  font-size: 0.9rem;
}
.status { font-weight: 500; }
.status--operational { color: #059669; }
.status--service-due-soon { color: #d97706; }
.status--service-overdue { color: #dc2626; }
.status--out-of-service { color: #6b7280; }
.assign-row {
  margin-top: 8px;
}
.filter-select {
  padding: 8px 12px;
  border-radius: 6px;
  border: 1px solid var(--color-border-primary);
  font-size: 0.9rem;
  min-width: 220px;
}
.priority-btns {
  display: flex;
  gap: 8px;
}
.priority-btn {
  padding: 8px 16px;
  border-radius: 8px;
  border: 1px solid var(--color-border-primary);
  background: var(--surface);
  font-size: 0.9rem;
  cursor: pointer;
}
.priority-btn.active {
  background: var(--color-primary-600);
  border-color: var(--color-primary-600);
  color: #fff;
}
.empty-log {
  color: var(--text-muted);
  font-size: 0.9rem;
}
.notes-form {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 12px;
}
.notes-input {
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid var(--color-border-primary);
  font-size: 0.9rem;
  resize: vertical;
}
.notes-btn {
  align-self: flex-start;
  padding: 6px 12px;
  border-radius: 8px;
  border: none;
  background: var(--color-primary-600);
  color: #fff;
  font-size: 0.85rem;
  cursor: pointer;
}
.notes-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.notes-list {
  list-style: none;
  padding: 0;
  margin: 0;
}
.notes-item {
  padding: 8px 0;
  border-bottom: 1px solid var(--color-border-primary);
}
.notes-item:last-child {
  border-bottom: none;
}
.notes-meta {
  font-size: 0.8rem;
  color: var(--text-muted);
  margin-bottom: 4px;
}
.notes-text {
  margin: 0;
  font-size: 0.9rem;
}
.log-list {
  list-style: none;
  padding: 0;
  margin: 0;
}
.log-item {
  padding: 14px 0;
  border-bottom: 1px solid var(--color-border-primary);
}
.log-item:last-child {
  border-bottom: none;
}
.log-meta {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 6px;
}
.log-type {
  padding: 2px 6px;
  border-radius: 4px;
  background: var(--color-primary-100);
  font-size: 0.75rem;
}
.log-category {
  color: var(--text-muted);
  font-size: 0.85rem;
}
.log-stage {
  font-size: 0.85rem;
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
.log-summary {
  margin: 0 0 4px;
  font-size: 0.9rem;
}
.log-notes {
  margin: 0 0 4px;
  font-size: 0.85rem;
  color: var(--text-muted);
}
.log-status {
  margin: 0 0 6px;
  font-size: 0.8rem;
  color: var(--text-muted);
}
.log-parts {
  font-size: 0.85rem;
  margin-top: 6px;
}
.log-parts ul {
  margin: 4px 0 0;
  padding-left: 20px;
}
.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.9rem;
}
.data-table th,
.data-table td {
  padding: 8px 12px;
  text-align: left;
  border-bottom: 1px solid var(--color-border-primary);
}
.data-table th {
  font-weight: 600;
  color: var(--text-muted);
}
</style>
