<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import {
  getBuses,
  getBusById,
  getMechanicsWithAssignments,
  assignMechanicToBus,
  updateMaintenanceStatus,
  updateBusPriority,
} from '../../services/fleetService'

const router = useRouter()
const step = ref(1)
const busSearch = ref('')
const busList = ref([])
const selectedBus = ref(null)
const triage = ref({
  kms: '',
  notes: '',
  priority: 'Medium',
})
const mechanicsWithAssignments = ref([])
const assigningMechanicId = ref(null)
const selectedMechanicId = ref(null)

/** Step 1: available buses to check in (exclude Out of Service). */
const filteredBuses = computed(() => {
  const q = (busSearch.value || '').trim().toLowerCase()
  const base = busList.value.filter((b) => b.fleetStatus !== 'Out of Service')
  if (!q) return base.slice(0, 20)
  return base.filter(
    (b) =>
      (b.busNumber && b.busNumber.toLowerCase().includes(q)) ||
      (b.name && b.name.toLowerCase().includes(q))
  )
})

/** X / Y remaining buses on this route (X = active excluding this bus, Y = total on route). */
const routeRemaining = computed(() => {
  const bus = selectedBus.value
  if (!bus?.route) return { active: 0, total: 0 }
  const sameRoute = busList.value.filter((b) => b.route === bus.route)
  const total = sameRoute.length
  const active = sameRoute.filter(
    (b) => b.fleetStatus !== 'Out of Service' && b.id !== bus.id
  ).length
  return { active, total }
})

function selectBus(bus) {
  selectedBus.value = bus
  triage.value.kms = bus.odometerKm != null ? String(bus.odometerKm) : ''
  triage.value.priority = bus.priority || 'Medium'
  triage.value.notes = ''
  step.value = 2
}

function goToAssign() {
  step.value = 3
  selectedMechanicId.value = selectedBus.value?.assignedMechanicId || null
  getMechanicsWithAssignments().then((list) => {
    mechanicsWithAssignments.value = list
  })
}

function mechanicTitle(m) {
  return m.level === 'Senior' ? 'Senior Specialist' : 'Specialist'
}

function mechanicExpertiseLabel(m) {
  const exp = (m.expertise || '').toLowerCase()
  if (exp === 'engine') return 'Engine Expert'
  if (exp === 'transmission') return 'Transmission Expert'
  if (exp === 'electrical') return 'Electrical Specialist'
  if (exp === 'brakes') return 'Brakes Specialist'
  if (exp === 'general') return 'Generalist'
  return m.expertise || 'Generalist'
}

function isAssignedTo(mechanicId) {
  return selectedMechanicId.value === mechanicId
}

function assignMechanic(mechanicId) {
  if (!selectedBus.value) return
  assigningMechanicId.value = mechanicId

  const nextId = isAssignedTo(mechanicId) ? null : mechanicId

  assignMechanicToBus(selectedBus.value.id, nextId).then(() => {
    assigningMechanicId.value = null
    selectedMechanicId.value = nextId
    selectedBus.value.assignedMechanicId = nextId
    getMechanicsWithAssignments().then((list) => {
      mechanicsWithAssignments.value = list
    })
  })
}

async function finishCheckIn() {
  const bus = selectedBus.value ? await getBusById(selectedBus.value.id) : null
  if (bus) {
    // Move bus into Out of Service pool
    bus.fleetStatus = 'Out of Service'

    // Apply triage priority (default Medium)
    const priority = triage.value.priority || 'Medium'
    await updateBusPriority(bus.id, priority)
    bus.priority = priority

    // Set maintenance stage depending on whether a mechanic is assigned
    const hasMechanic = !!selectedMechanicId.value
    const stage = hasMechanic ? 'Inspection Pending' : 'Unassigned'
    await updateMaintenanceStatus(bus.id, stage)
    bus.maintenanceStatus = stage
  }

  router.push({ name: 'MaintenanceDashboard' })
}

function back() {
  if (step.value === 2) {
    step.value = 1
    selectedBus.value = null
  } else if (step.value === 3) {
    step.value = 2
  }
}

getBuses().then((b) => (busList.value = b))
</script>

<template>
  <div class="check-in">
    <div class="page-header">
      <h1>Check-in bus for maintenance</h1>
      <p class="step-indicator">Step {{ step }} of 3</p>
    </div>

    <!-- Step 1: Select bus -->
    <div v-show="step === 1" class="step-panel">
      <div class="filter-group">
        <label>Search by bus number</label>
        <input v-model="busSearch" type="text" class="filter-input" placeholder="e.g. 1001" />
      </div>
      <div class="bus-results">
        <table class="data-table">
          <thead>
            <tr>
              <th>Bus #</th>
              <th>Garage</th>
              <th>Type</th>
              <th>Route</th>
              <th>Fleet status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="bus in filteredBuses" :key="bus.id">
              <td>{{ bus.busNumber }}</td>
              <td>{{ bus.garage }}</td>
              <td>{{ bus.busType }}</td>
              <td>{{ bus.route || '—' }}</td>
              <td>{{ bus.fleetStatus }}</td>
              <td>
                <button type="button" class="btn-sm btn-primary" @click="selectBus(bus)">
                  Select
                </button>
              </td>
            </tr>
          </tbody>
        </table>
        <p v-if="filteredBuses.length === 0" class="empty">No buses match.</p>
      </div>
    </div>

    <!-- Step 2: Triage -->
    <div v-show="step === 2" class="step-panel">
      <div v-if="selectedBus" class="selected-bus-detail">
        <h2>Bus details</h2>
        <dl class="detail-grid">
          <dt>Bus number</dt>
          <dd>{{ selectedBus.busNumber }}</dd>
          <dt>Garage</dt>
          <dd>{{ selectedBus.garage }}</dd>
          <dt>Type</dt>
          <dd>{{ selectedBus.busType }}</dd>
          <dt>Route</dt>
          <dd>{{ selectedBus.route || '—' }}</dd>
          <dt>Fleet status</dt>
          <dd>{{ selectedBus.fleetStatus }}</dd>
        </dl>
        <p class="route-note">
          {{ routeRemaining.active }} / {{ routeRemaining.total }} buses remaining for this route.
        </p>
      </div>
      <div class="triage-form">
        <h2>Triage</h2>
        <div class="filter-group">
          <label>Bus priority</label>
          <select v-model="triage.priority" class="filter-input">
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
        </div>
      </div>
      <div class="additional-info">
        <h2>Additional info</h2>
        <div class="filter-group">
          <label>Current odometer reading (km)</label>
          <input v-model="triage.kms" type="text" class="filter-input" placeholder="e.g. 150000" />
        </div>
        <div class="filter-group">
          <label>Notes</label>
          <textarea
            v-model="triage.notes"
            class="filter-input textarea"
            rows="3"
            placeholder="Basic questions, observations..."
          />
        </div>
      </div>
      <div class="step-actions">
        <button type="button" class="btn-secondary" @click="back">Back</button>
        <button type="button" class="btn-primary" @click="goToAssign">Next: Assign to mechanic</button>
      </div>
    </div>

    <!-- Step 3: Assign mechanic -->
    <div v-show="step === 3" class="step-panel">
      <h2>Assign to mechanic</h2>
      <p v-if="selectedBus" class="assign-context">Assigning bus <strong>{{ selectedBus.busNumber }}</strong> to a mechanic.</p>
      <div class="mechanics-list">
        <div
          v-for="m in mechanicsWithAssignments"
          :key="m.id"
          class="mechanic-card"
        >
          <div class="mechanic-info">
            <span class="name">
              {{ m.name }}
              <span v-if="isAssignedTo(m.id)" class="assigned-check">✔</span>
            </span>
            <span class="expertise">
              {{ mechanicTitle(m) }} · {{ mechanicExpertiseLabel(m) }}
            </span>
            <span class="assigned">Assigned buses: {{ m.assignedBusIds?.length ?? 0 }}</span>
          </div>
          <button
            type="button"
            class="btn-primary mechanic-assign-btn"
            :class="{ 'btn-assigned': isAssignedTo(m.id) }"
            :disabled="assigningMechanicId !== null"
            @click="assignMechanic(m.id)"
          >
            <span v-if="assigningMechanicId === m.id">
              {{ isAssignedTo(m.id) ? 'Updating…' : 'Assigning…' }}
            </span>
            <span v-else>
              {{ isAssignedTo(m.id) ? 'Unassign' : 'Assign' }}
            </span>
          </button>
        </div>
      </div>
      <div class="step-actions">
        <button type="button" class="btn-secondary" @click="back">Back</button>
        <button type="button" class="btn-primary" @click="finishCheckIn">Finish</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.check-in {
  max-width: 800px;
}
.page-header {
  margin-bottom: 20px;
}
.page-header h1 {
  margin: 0 0 4px;
  font-size: 1.5rem;
  color: var(--text-h, #111);
}
.step-indicator {
  margin: 0;
  font-size: 0.9rem;
  color: var(--text-muted);
}
.step-panel {
  padding: 20px 0;
}
.filter-group {
  margin-bottom: 16px;
}
.filter-group label {
  display: block;
  font-size: 0.75rem;
  color: var(--text-muted);
  margin-bottom: 4px;
}
.filter-input {
  padding: 8px 12px;
  border-radius: 6px;
  border: 1px solid var(--color-border-primary);
  font-size: 0.9rem;
  width: 100%;
  max-width: 280px;
}
.textarea {
  max-width: 400px;
  min-height: 80px;
  resize: vertical;
}
.bus-results {
  margin-top: 16px;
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
.empty {
  color: var(--text-muted);
  font-size: 0.9rem;
}
.selected-bus-detail,
.triage-form {
  margin-bottom: 24px;
}
.additional-info {
  margin-bottom: 24px;
}
.selected-bus-detail h2,
.selected-bus-detail h3,
.triage-form h2 {
  margin: 0 0 12px;
  font-size: 1.1rem;
  color: var(--text-h);
}
.additional-info h2 {
  margin: 0 0 12px;
  font-size: 1.05rem;
  color: var(--text-h);
}
.route-note {
  margin: 4px 0 0;
  font-size: 0.85rem;
  color: var(--text-muted);
}
.detail-grid {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 4px 16px;
  margin: 0 0 16px;
  font-size: 0.9rem;
}
.detail-grid dt {
  color: var(--text-muted);
  margin: 0;
}
.detail-grid dd {
  margin: 0;
}
.service-log {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.service-log-entry {
  display: grid;
  grid-template-columns: 100px 80px 1fr 120px;
  gap: 12px;
  padding: 8px 12px;
  background: var(--color-bg-subtle, #f9fafb);
  border-radius: 6px;
  font-size: 0.85rem;
}
.mechanics-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 24px;
}
.mechanic-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px;
  background: var(--surface, #fff);
  border: 1px solid var(--color-border-primary);
  border-radius: 10px;
}
.mechanic-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.mechanic-info .name {
  font-weight: 600;
  color: var(--text-h);
}
.mechanic-info .expertise,
.mechanic-info .assigned {
  font-size: 0.85rem;
  color: var(--text-muted);
}
.assigned-check {
  margin-left: 6px;
  color: #16a34a;
  font-size: 0.9rem;
}
.mechanic-assign-btn.btn-assigned {
  background: #e5e7eb;
  color: var(--text-muted);
  border-color: var(--color-border-primary);
}
.assign-context {
  margin: 0 0 16px;
  font-size: 0.9rem;
  color: var(--text-muted);
}
.step-actions {
  display: flex;
  gap: 12px;
}
.btn-primary,
.btn-secondary {
  padding: 8px 16px;
  border-radius: 8px;
  font-size: 0.9rem;
  font-weight: 500;
  cursor: pointer;
}
.btn-primary {
  border: none;
  background: var(--color-primary-600);
  color: #fff;
}
.btn-primary:hover:not(:disabled) {
  background: var(--color-primary-700);
}
.btn-primary:disabled {
  opacity: 0.7;
  cursor: not-allowed;
}
.btn-secondary {
  border: 1px solid var(--color-border-primary);
  background: var(--surface);
  color: var(--text-h);
}
.btn-sm {
  padding: 4px 10px;
  font-size: 0.8rem;
}
</style>
