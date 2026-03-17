<script setup>
import { ref, onMounted, computed, inject } from 'vue'
import { useRouter } from 'vue-router'
import {
  getBusById,
  getServiceHistoryByBusId,
  getMechanicIdForUser,
  getMaintenanceStages,
  getPartTypes,
  assignMechanicToBus,
  updateMaintenanceStatus,
  updateBusTargetedReleaseDate,
  updateBusNextServiceDueDate,
  addServiceHistoryEntry,
  addPartsToBus,
} from '../../services/fleetService'

const props = defineProps({
  id: { type: String, required: true },
})

const router = useRouter()
const currentUser = inject('currentUser')

const bus = ref(null)
const serviceLog = ref([])
const loading = ref(true)
const stagesList = ref([])
const partTypesList = ref([])
const currentMechanicId = ref(null)
const editingStage = ref(false)
const editingTargetDate = ref(false)
const targetDateEditVal = ref('')
const editingNextServiceDue = ref(false)
const nextServiceDueEditVal = ref('')

// Add issue form
const newIssueSummary = ref('')
const newIssueStatus = ref('Open')
const newIssueNotes = ref('')
const issueStatusOptions = ['Open', 'Investigating', 'Waiting Parts', 'Repairing', 'Resolved']

// Request parts form
const newPartName = ref('')
const newPartQuantity = ref(1)
const newPartEta = ref('')

// Add service log form
const newLogServiceType = ref('Repair')
const newLogCategory = ref('General')
const newLogSummary = ref('')
const newLogNotes = ref('')
const logServiceTypes = ['Repair', 'Inspection', 'Preventive', 'Parts Request']
const logCategories = ['General', 'Brakes', 'Engine', 'Electrical', 'Transmission', 'Cooling', 'Tires']

const assignedMechanicName = computed(() => {
  const id = bus.value?.assignedMechanicId
  if (!id) return null
  return currentMechanicId.value && id === currentMechanicId.value ? 'You' : id
})

const maintenanceStage = computed(() => bus.value?.maintenanceStatus || '—')
const showTargetedReleaseDate = computed(() => {
  const stage = maintenanceStage.value
  return stage && stage !== 'Released' && stage !== 'Ready for Release' && stage !== 'Unassigned'
})

const issuesRows = computed(() =>
  (serviceLog.value || [])
    .filter((e) => (e.issueSummary || '').trim())
    .map((e) => ({
      issue: e.issueSummary || '—',
      status: e.issueStatus || e.maintenanceStatus || '—',
      notes: e.notes || '—',
    })),
)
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

const todayStr = new Date().toISOString().slice(0, 10)

function maintStatusClass(status) {
  if (!status || status === '—') return ''
  const slug = (status || '').replace(/\s+/g, '-').toLowerCase()
  return 'maint-status maint-status--' + slug
}

function goBack() {
  router.push({ name: 'MechanicDashboard' })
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

function submitIssue() {
  const summary = (newIssueSummary.value || '').trim()
  if (!summary) return
  addServiceHistoryEntry(props.id, {
    issueSummary: summary,
    issueStatus: newIssueStatus.value,
    notes: (newIssueNotes.value || '').trim(),
  }).then((entry) => {
    if (entry) serviceLog.value = [...serviceLog.value, entry]
    newIssueSummary.value = ''
    newIssueNotes.value = ''
    newIssueStatus.value = 'Open'
  })
}

function submitPartRequest() {
  const name = (newPartName.value || '').trim() || partTypesList.value[0]
  if (!name) return
  const part = {
    partName: name,
    quantity: Math.max(1, parseInt(newPartQuantity.value, 10) || 1),
    status: 'Requested',
    eta: (newPartEta.value || '').trim() || null,
  }
  addPartsToBus(props.id, [part], currentMechanicId.value).then(() => {
    getServiceHistoryByBusId(props.id).then((log) => {
      serviceLog.value = log || []
    })
    newPartName.value = ''
    newPartQuantity.value = 1
    newPartEta.value = ''
  })
}

function submitServiceLog() {
  const summary = (newLogSummary.value || '').trim()
  if (!summary) return
  addServiceHistoryEntry(props.id, {
    serviceType: newLogServiceType.value,
    issueCategory: newLogCategory.value,
    issueSummary: summary,
    notes: (newLogNotes.value || '').trim(),
  }).then((entry) => {
    if (entry) serviceLog.value = [...serviceLog.value, entry]
    newLogSummary.value = ''
    newLogNotes.value = ''
  })
}

onMounted(() => {
  currentMechanicId.value = getMechanicIdForUser(currentUser?.value) || null
  loading.value = true
  Promise.all([
    getBusById(props.id),
    getServiceHistoryByBusId(props.id),
    getMaintenanceStages(),
    getPartTypes(),
  ])
    .then(([b, log, stages, partTypes]) => {
      bus.value = b
      serviceLog.value = log || []
      stagesList.value = stages || []
      partTypesList.value = partTypes || []
      if (partTypesList.value.length && !newPartName.value) newPartName.value = partTypesList.value[0]
    })
    .finally(() => {
      loading.value = false
    })
})
</script>

<template>
  <div class="bus-detail">
    <div class="page-header">
      <button type="button" class="back-btn" @click="goBack">← My assigned buses</button>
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
          <dt>Bus Status</dt>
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
              <button type="button" class="icon-btn" title="Edit maintenance stage" @click="editingStage = true">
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
          <span class="priority-badge" :class="'priority--' + (bus.priority || 'low').toLowerCase()">
            {{ bus.priority || 'Low' }}
          </span>
          </dd>
          
          <dt>Assigned Mechanic</dt>
          <dd>{{ assignedMechanicName || '—' }}</dd>
          <dt>Targeted Release Date</dt>
          <dd>
            <template v-if="showTargetedReleaseDate">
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
                <button
                  type="button"
                  class="icon-btn"
                  @click="setTargetedReleaseDate(targetDateEditVal || null); editingTargetDate = false"
                >
                  ✓
                </button>
                <button type="button" class="icon-btn" @click="editingTargetDate = false">×</button>
              </span>
            </template>
            <template v-else>—</template>
          </dd>
        </dl>
      </section>

      <section class="detail-section">
        <h2>Issues</h2>
        <div class="form-block">
          <h3 class="form-title">Add issue</h3>
          <div class="form-row">
            <input v-model="newIssueSummary" type="text" class="form-input" placeholder="Issue description" @keydown.enter.prevent="submitIssue" />
            <select v-model="newIssueStatus" class="form-select">
              <option v-for="s in issueStatusOptions" :key="s" :value="s">{{ s }}</option>
            </select>
          </div>
          <div class="form-row">
            <input v-model="newIssueNotes" type="text" class="form-input wide" placeholder="Notes (optional)" @keydown.enter.prevent="submitIssue" />
          </div>
          <button type="button" class="btn-primary" :disabled="!newIssueSummary.trim()" @click="submitIssue">Add issue</button>
        </div>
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
        <div class="form-block">
          <h3 class="form-title">Request parts</h3>
          <div class="form-row">
            <select v-model="newPartName" class="form-select">
              <option v-for="p in partTypesList" :key="p" :value="p">{{ p }}</option>
            </select>
            <input v-model.number="newPartQuantity" type="number" min="1" class="form-input num" />
            <input v-model="newPartEta" type="date" class="form-input" placeholder="ETA (optional)" />
          </div>
          <button type="button" class="btn-primary" @click="submitPartRequest">Request part</button>
        </div>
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
        <div class="form-block">
          <h3 class="form-title">Add service log entry</h3>
          <div class="form-row">
            <select v-model="newLogServiceType" class="form-select">
              <option v-for="t in logServiceTypes" :key="t" :value="t">{{ t }}</option>
            </select>
            <select v-model="newLogCategory" class="form-select">
              <option v-for="c in logCategories" :key="c" :value="c">{{ c }}</option>
            </select>
          </div>
          <div class="form-row">
            <input v-model="newLogSummary" type="text" class="form-input wide" placeholder="Summary" @keydown.enter.prevent="submitServiceLog" />
          </div>
          <div class="form-row">
            <input v-model="newLogNotes" type="text" class="form-input wide" placeholder="Notes (optional)" @keydown.enter.prevent="submitServiceLog" />
          </div>
          <button type="button" class="btn-primary" :disabled="!newLogSummary.trim()" @click="submitServiceLog">Add service log</button>
        </div>
        <div v-if="serviceLog.length === 0" class="empty-log">No service history for this bus.</div>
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
        <div class="form-block">
          <h3 class="form-title">Add note</h3>
          <div class="form-row">
            <input
              v-model="newLogNotes"
              type="text"
              class="form-input wide"
              placeholder="Add a note about this bus"
              @keydown.enter.prevent="submitServiceLog"
            />
          </div>
          <button
            type="button"
            class="btn-primary"
            :disabled="!newLogNotes.trim()"
            @click="submitServiceLog"
          >
            Add note
          </button>
        </div>
        <div v-if="!notesLog.length" class="empty-log">No notes yet.</div>
        <ul v-else class="log-list">
          <li v-for="entry in notesLog" :key="entry.id" class="log-item">
            <div class="log-meta">
              <span class="log-type">{{ entry.date }}</span>
            </div>
            <p class="log-summary">{{ entry.text }}</p>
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
.section-note {
  margin: 0 0 10px;
  font-size: 0.85rem;
  color: var(--text-muted);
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
.filter-select {
  padding: 8px 12px;
  border-radius: 6px;
  border: 1px solid var(--color-border-primary);
  font-size: 0.9rem;
  min-width: 180px;
}
.filter-input {
  padding: 6px 10px;
  font-size: 0.9rem;
}
.priority-readonly {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 8px;
}
.priority-badge {
  display: inline-block;
  padding: 4px 10px;
  border-radius: 6px;
  font-size: 0.9rem;
  font-weight: 500;
}
.priority--high { background: #fee2e2; color: #b91c1c; }
.priority--medium { background: #fef3c7; color: #b45309; }
.priority--low { background: #dcfce7; color: #166534; }
.btn-primary {
  padding: 8px 16px;
  border-radius: 8px;
  border: none;
  background: var(--color-primary-600);
  color: #fff;
  font-size: 0.9rem;
  cursor: pointer;
}
.btn-primary:hover:not(:disabled) {
  background: var(--color-primary-700);
}
.btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.form-block {
  margin-bottom: 16px;
  padding: 12px 0;
  border-bottom: 1px solid var(--color-border-primary);
}
.form-title {
  margin: 0 0 10px;
  font-size: 0.95rem;
  font-weight: 600;
}
.form-row {
  display: flex;
  gap: 10px;
  margin-bottom: 10px;
  flex-wrap: wrap;
}
.form-input {
  padding: 8px 12px;
  border-radius: 6px;
  border: 1px solid var(--color-border-primary);
  font-size: 0.9rem;
}
.form-input.wide { flex: 1; min-width: 200px; }
.form-input.num { width: 70px; }
.form-select {
  padding: 8px 12px;
  border-radius: 6px;
  border: 1px solid var(--color-border-primary);
  font-size: 0.9rem;
  min-width: 140px;
}
.empty-log {
  color: var(--text-muted);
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
