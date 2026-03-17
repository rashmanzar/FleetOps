// Service layer for FleetOps prototype.
// All data access should go through these functions so we can later
// swap mock JSON for a real backend without touching UI components.

import vehicles from '../mock/vehicles.json'
import drivers from '../mock/drivers.json'
import trips from '../mock/trips.json'
import busesData from '../mock/buses.json'
import busTypesByGarage from '../mock/busTypesByGarage.json'

// Mutable copy for priority updates (prototype only)
let buses = JSON.parse(JSON.stringify(busesData))
import fleetStatusDistribution from '../mock/fleetStatusDistribution.json'
import maintenanceStatusDistribution from '../mock/maintenanceStatusDistribution.json'
import appUsers from '../mock/appUsers.json'
import mechanicsData from '../mock/mechanics.json'
import routes from '../mock/routes.json'
import serviceHistoryData from '../mock/serviceHistory.json'
import maintenanceStages from '../mock/maintenanceStages.json'
import partTypes from '../mock/partTypes.json'

let serviceHistory = JSON.parse(JSON.stringify(serviceHistoryData))
const mechanics = mechanicsData

/**
 * Derive fleet / vehicle status from maintenance status and next service due date.
 *
 * Rules:
 * - When maintenanceStatus is non-blank and !== 'Released' -> 'Out of Service'
 * - When maintenanceStatus === 'Released' -> 'Operational'
 * - Otherwise (no maintenance status), derive from nextServiceDueDate:
 *   - if currentDate > nextServiceDueDate -> 'Service Overdue'
 *   - else if nextServiceDueDate within 30 days (inclusive) -> 'Service Due Soon'
 *   - else -> 'Operational'
 */
function computeFleetStatusForBus(bus) {
  if (!bus) return 'Operational'

  const status = bus.maintenanceStatus || ''
  if (status && status !== 'Released') {
    return 'Out of Service'
  }
  if (status === 'Released') {
    return 'Operational'
  }

  const next = bus.nextServiceDueDate
  if (!next) {
    return 'Operational'
  }

  const todayStr = new Date().toISOString().slice(0, 10)
  const nextStr = String(next).slice(0, 10)

  if (todayStr > nextStr) {
    return 'Service Overdue'
  }

  const today = new Date(todayStr + 'T00:00:00Z')
  const nextDate = new Date(nextStr + 'T00:00:00Z')
  const diffMs = nextDate.getTime() - today.getTime()
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))

  if (diffDays >= 0 && diffDays <= 30) {
    return 'Service Due Soon'
  }

  return 'Operational'
}

export function getVehicles() {
  return Promise.resolve(vehicles)
}

export function getDrivers() {
  return Promise.resolve(drivers)
}

export function getTrips() {
  return Promise.resolve(trips)
}

export function getDashboardSummary() {
  const totalVehicles = vehicles.length
  const totalDrivers = drivers.length
  const activeTrips = trips.filter((t) => t.status === 'in_progress').length

  return Promise.resolve({
    totalVehicles,
    totalDrivers,
    activeTrips,
  })
}

// Bus fleet (300 buses)
export function getBuses() {
  return Promise.resolve(buses)
}

export function getBusById(busId) {
  const bus = buses.find((b) => b.id === busId)
  return Promise.resolve(bus ?? null)
}

export function getBusesByGarage(garage) {
  return Promise.resolve(buses.filter((b) => b.garage === garage))
}

export function getBusesByFleetStatus(fleetStatus) {
  return Promise.resolve(buses.filter((b) => b.fleetStatus === fleetStatus))
}

// Bus type by garage (summary)
export function getBusTypesByGarage() {
  return Promise.resolve(busTypesByGarage)
}

// Fleet status distribution (overall and by garage)
export function getFleetStatusDistribution() {
  return Promise.resolve(fleetStatusDistribution)
}

// Maintenance status distribution (overall and by garage)
export function getMaintenanceStatusDistribution() {
  return Promise.resolve(maintenanceStatusDistribution)
}

// App users (Ops Manager, Maintenance Lead, Mechanic, Parts Clerk)
export function getAppUsers() {
  return Promise.resolve(appUsers)
}

// Mechanics
export function getMechanics() {
  return Promise.resolve(mechanics)
}

// Routes (for assignment to buses)
export function getRoutes() {
  return Promise.resolve(routes)
}

// Service history / log
export function getServiceHistory() {
  return Promise.resolve(serviceHistory)
}

export function getServiceHistoryByBusId(busId) {
  const entries = serviceHistory.filter((e) => e.busId === busId)
  return Promise.resolve(entries)
}

export function getLatestServiceEntry(busId) {
  const entries = serviceHistory.filter((e) => e.busId === busId)
  if (!entries.length) return null
  return entries.sort((a, b) => (b.serviceDate || '').localeCompare(a.serviceDate || ''))[0]
}

/**
 * Filter buses by optional: garage, busType, route, fleetStatus, maintenanceStatus,
 * mechanicId, maintenanceStage, partType (stage/part apply to Out of Service buses via service history).
 * Each filter can be a string or array of strings (multiselect).
 */
export function getBusesFiltered(filters = {}) {
  let list = [...buses]
  const arr = (v) => (v == null || v === '' ? null : Array.isArray(v) ? v : [v])
  const g = arr(filters.garage)
  if (g?.length) list = list.filter((b) => g.includes(b.garage))
  const bt = arr(filters.busType)
  if (bt?.length) list = list.filter((b) => bt.includes(b.busType))
  const r = arr(filters.route)
  if (r?.length) list = list.filter((b) => r.includes(b.route))
  const fs = arr(filters.fleetStatus)
  if (fs?.length) list = list.filter((b) => fs.includes(b.fleetStatus))
  const ms = arr(filters.maintenanceStatus)
  if (ms?.length) list = list.filter((b) => ms.includes(b.maintenanceStatus ?? ''))
  if (filters.mechanicId) list = list.filter((b) => b.assignedMechanicId === filters.mechanicId)
  const stages = arr(filters.maintenanceStage)
  if (stages?.length) {
    list = list.filter((b) => {
      if (b.fleetStatus !== 'Out of Service') return false
      const latest = getLatestServiceEntry(b.id)
      return latest && stages.includes(latest.maintenanceStage)
    })
  }
  const parts = arr(filters.partType)
  if (parts?.length) {
    list = list.filter((b) => {
      if (b.fleetStatus !== 'Out of Service') return false
      const latest = getLatestServiceEntry(b.id)
      return latest && parts.includes(latest.primaryPartType)
    })
  }
  return Promise.resolve(list)
}

/**
 * Get Ops summary counts (total, operational, service due soon, overdue, out of service)
 * for the given filter set. Same filters as getBusesFiltered.
 */
export function getOpsSummary(filters = {}) {
  return getBusesFiltered(filters).then((list) => {
    const total = list.length
    const operational = list.filter((b) => b.fleetStatus === 'Operational').length
    const serviceDueSoon = list.filter((b) => b.fleetStatus === 'Service Due Soon').length
    const serviceOverdue = list.filter((b) => b.fleetStatus === 'Service Overdue').length
    const outOfService = list.filter((b) => b.fleetStatus === 'Out of Service').length
    return {
      total,
      operational,
      serviceDueSoon,
      serviceOverdue,
      outOfService,
    }
  })
}

/**
 * Update bus priority (prototype: in-memory only).
 */
export function updateBusPriority(busId, priority) {
  const bus = buses.find((b) => b.id === busId)
  if (bus) bus.priority = priority
  return Promise.resolve(bus ?? null)
}

// --- Maintenance dashboard ---
export function getMaintenanceStages() {
  return Promise.resolve(maintenanceStages)
}
export function getPartTypes() {
  return Promise.resolve(partTypes)
}

/**
 * Maintenance summary: total, serviceDueSoon, serviceOverdue, outOfService.
 * Same filters as getBusesFiltered (garage, busType, mechanicId, maintenanceStage, partType).
 */
export function getMaintenanceSummary(filters = {}) {
  return getBusesFiltered(filters).then((list) => {
    const total = list.length
    const serviceDueSoon = list.filter((b) => b.fleetStatus === 'Service Due Soon').length
    const serviceOverdue = list.filter((b) => b.fleetStatus === 'Service Overdue').length
    const outOfService = list.filter((b) => b.fleetStatus === 'Out of Service').length
    return { total, serviceDueSoon, serviceOverdue, outOfService }
  })
}

/** Part priority (in-memory). Key = partType, value = 'High' | 'Medium' | 'Low' */
const partPriorities = {}
/** Part notes (in-memory). Key = partType, value = string */
const partNotes = {}

export function getPartsSummary() {
  const outOfServiceBuses = buses.filter((b) => b.fleetStatus === 'Out of Service')
  const byPart = {}
  for (const bus of outOfServiceBuses) {
    const latest = getLatestServiceEntry(bus.id)
    const partType = latest?.primaryPartType || 'Other'
    if (!byPart[partType]) byPart[partType] = { total: 0, high: 0, medium: 0, low: 0 }
    byPart[partType].total += 1
    const p = bus.priority || 'Low'
    if (p === 'High') byPart[partType].high += 1
    else if (p === 'Medium') byPart[partType].medium += 1
    else byPart[partType].low += 1
  }
  const partTypesList = [...new Set([...partTypes, ...Object.keys(byPart).filter((k) => k !== 'Other')])]
  const rows = partTypesList.map((partType) => ({
    partType,
    total: (byPart[partType]?.total ?? 0),
    high: (byPart[partType]?.high ?? 0),
    medium: (byPart[partType]?.medium ?? 0),
    low: (byPart[partType]?.low ?? 0),
    priority: partPriorities[partType] || 'Medium',
    note: partNotes[partType] ?? '',
  }))
  rows.sort((a, b) => b.total - a.total)
  return Promise.resolve(rows)
}

export function updatePartPriority(partType, priority) {
  partPriorities[partType] = priority
  return Promise.resolve({ partType, priority })
}

export function setPartNote(partType, note) {
  partNotes[partType] = note != null ? String(note) : ''
  return Promise.resolve({ partType, note: partNotes[partType] })
}

export function assignMechanicToBus(busId, mechanicId) {
  const bus = buses.find((b) => b.id === busId)
  if (bus) bus.assignedMechanicId = mechanicId || null
  return Promise.resolve(bus ?? null)
}

/** Update maintenance status for a bus (and its latest service entry if any). When status is Released, bus becomes Operational. */
export function updateMaintenanceStatus(busId, status) {
  const bus = buses.find((b) => b.id === busId)
  if (bus) {
    bus.maintenanceStatus = status || null
    bus.fleetStatus = computeFleetStatusForBus(bus)
  }
  const entry = getLatestServiceEntry(busId)
  if (entry) {
    entry.maintenanceStatus = status || null
    entry.maintenanceStage = status || null
  }
  return Promise.resolve(bus ?? null)
}

/** Max ETA among parts for a bus (from latest service entry). Parts with status containing "blocked" or "Delayed" are ignored. Returns YYYY-MM-DD or null. */
export function getMaxPartEtaForBus(busId) {
  const entry = getLatestServiceEntry(busId)
  const parts = entry?.partsRequested || []
  let maxDate = null
  for (const p of parts) {
    const status = (p.status || '').toLowerCase()
    if (status.includes('blocked') || status.includes('delayed')) continue
    const eta = p.eta
    if (eta && typeof eta === 'string') {
      const d = eta.slice(0, 10)
      if (!maxDate || d > maxDate) maxDate = d
    }
  }
  return maxDate
}

export function updateBusTargetedReleaseDate(busId, date) {
  const bus = buses.find((b) => b.id === busId)
  if (bus) bus.targetedReleaseDate = date || null
  return Promise.resolve(bus ?? null)
}

export function updateBusNextServiceDueDate(busId, date) {
  const bus = buses.find((b) => b.id === busId)
  if (bus) {
    bus.nextServiceDueDate = date || null
    bus.fleetStatus = computeFleetStatusForBus(bus)
  }
  return Promise.resolve(bus ?? null)
}

/** Mechanics with assigned bus IDs (from buses). */
export function getMechanicsWithAssignments() {
  const byMechanic = {}
  for (const m of mechanics) {
    byMechanic[m.id] = { ...m, assignedBusIds: [] }
  }
  for (const b of buses) {
    if (b.assignedMechanicId && byMechanic[b.assignedMechanicId]) {
      byMechanic[b.assignedMechanicId].assignedBusIds.push(b.id)
    }
  }
  return Promise.resolve(Object.values(byMechanic))
}

/** Resolve mechanic id from logged-in user (match by name). */
export function getMechanicIdForUser(user) {
  if (!user?.name) return null
  const m = mechanics.find((x) => x.name === user.name)
  return m?.id ?? null
}

/** Set mechanic note on bus (in-memory). */
export function setBusNote(busId, note) {
  const bus = buses.find((b) => b.id === busId)
  if (bus) bus.mechanicNote = note != null ? String(note) : ''
  return Promise.resolve(bus ?? null)
}

/** Add a new service history entry (issue / service log). */
export function addServiceHistoryEntry(busId, entry) {
  const bus = buses.find((b) => b.id === busId)
  if (!bus) return Promise.resolve(null)
  const id = 'SH-' + String(serviceHistory.length + 1).padStart(3, '0')
  const newEntry = {
    id,
    busId,
    serviceDate: entry.serviceDate || new Date().toISOString().slice(0, 10),
    serviceType: entry.serviceType || 'Repair',
    issueCategory: entry.issueCategory || 'General',
    issueSummary: entry.issueSummary || '',
    issueStatus: entry.issueStatus || 'Open',
    maintenanceStatus: bus.maintenanceStatus || null,
    maintenanceStage: bus.maintenanceStatus || null,
    primaryPartType: entry.primaryPartType || null,
    assignedMechanicId: bus.assignedMechanicId || null,
    partsRequested: entry.partsRequested || [],
    notes: entry.notes || '',
    completed: false,
  }
  serviceHistory.push(newEntry)
  return Promise.resolve(newEntry)
}

/** Request parts: add to latest service entry for bus, or create minimal entry. */
export function addPartsToBus(busId, parts, mechanicId) {
  const bus = buses.find((b) => b.id === busId)
  if (!bus) return Promise.resolve(null)
  let entry = getLatestServiceEntry(busId)
  if (!entry) {
    return addServiceHistoryEntry(busId, {
      serviceType: 'Parts Request',
      issueSummary: 'Parts requested',
      partsRequested: parts,
    }).then((e) => {
      if (e && mechanicId) bus.assignedMechanicId = mechanicId
      return e
    })
  }
  entry.partsRequested = entry.partsRequested || []
  for (const p of parts) {
    entry.partsRequested.push({
      partId: p.partId || null,
      partName: p.partName || 'Part',
      quantity: p.quantity ?? 1,
      status: p.status || 'Requested',
      eta: p.eta || null,
      latestUpdate: p.latestUpdate || '',
    })
  }
  return Promise.resolve(entry)
}

// --- Parts Clerk: part requests (from service history) ---
const PARTS_CLERK_STATUSES = ['Fulfilled', 'Pending PO', 'On Track', 'Delayed / Blocked']

function normalizePartsClerkStatus(s) {
  const t = (s || '').toLowerCase()
  if (t === 'received' || t === 'installed' || t === 'fulfilled') return 'Fulfilled'
  if (t === 'ordered' || t === 'requested' || t.includes('pending')) return 'Pending PO'
  if (t === 'on track') return 'On Track'
  if (t.includes('delayed') || t.includes('blocked')) return 'Delayed / Blocked'
  return t ? 'Delayed / Blocked' : 'Pending PO'
}

/** Part statuses (normalized) for a bus's latest service entry. Used for mechanic dashboard Part Status filter. */
export function getPartStatusesForBus(busId) {
  const entry = getLatestServiceEntry(busId)
  const parts = entry?.partsRequested || []
  const statuses = new Set()
  for (const p of parts) {
    statuses.add(normalizePartsClerkStatus(p.status))
  }
  return [...statuses]
}

/** Flatten all part requests from service history with garage and part priority. */
export function getPartRequests(filters = {}) {
  const requests = []
  const arr = (v) => (v == null || v === '' ? null : Array.isArray(v) ? v : [v])
  const priorityList = arr(filters.partPriority)
  const partTypeList = arr(filters.partType)
  const statusList = arr(filters.status)
  const garageList = arr(filters.garage)
  for (const entry of serviceHistory) {
    const bus = buses.find((b) => b.id === entry.busId)
    const garage = bus?.garage || '—'
    if (garageList?.length && !garageList.includes(garage)) continue
    const parts = entry.partsRequested || []
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i]
      const partName = p.partName || 'Part'
      const partPriority = partPriorities[partName] || 'Medium'
      const status = normalizePartsClerkStatus(p.status)
      const req = {
        id: `${entry.id}-${i}`,
        entryId: entry.id,
        partIndex: i,
        busId: entry.busId,
        partName,
        garage,
        partPriority,
        quantity: p.quantity ?? 1,
        expectedBy: p.eta || null,
        status,
        eta: p.eta || null,
        latestUpdate: p.latestUpdate || '',
      }
      if (priorityList?.length && !priorityList.includes(req.partPriority)) continue
      if (partTypeList?.length && !partTypeList.includes(req.partName)) continue
      if (statusList?.length && !statusList.includes(req.status)) continue
      requests.push(req)
    }
  }
  return Promise.resolve(requests)
}

/** Metrics for parts clerk dashboard: total, fulfilled, pendingPO, onTrack, delayedBlocked. */
export function getPartsClerkMetrics(filters = {}) {
  return getPartRequests(filters).then((requests) => {
    const total = requests.length
    const fulfilled = requests.filter((r) => r.status === 'Fulfilled').length
    const pendingPO = requests.filter((r) => r.status === 'Pending PO').length
    const onTrack = requests.filter((r) => r.status === 'On Track').length
    const delayedBlocked = requests.filter((r) => r.status === 'Delayed / Blocked').length
    return { total, fulfilled, pendingPO, onTrack, delayedBlocked }
  })
}

/** Update a single part request fields. requestId = entryId-partIndex (e.g. SH-001-0). */
export function updatePartRequest(requestId, { status, eta, latestUpdate }) {
  const str = String(requestId)
  const lastDash = str.lastIndexOf('-')
  if (lastDash === -1) return Promise.resolve(null)
  const entryId = str.slice(0, lastDash)
  const partIndexStr = str.slice(lastDash + 1)
  const partIndex = parseInt(partIndexStr, 10)
  if (isNaN(partIndex)) return Promise.resolve(null)
  const entry = serviceHistory.find((e) => e.id === entryId)
  if (!entry || !entry.partsRequested || !entry.partsRequested[partIndex]) return Promise.resolve(null)
  const p = entry.partsRequested[partIndex]
  if (status != null) p.status = status
  if (eta !== undefined) p.eta = eta === '' || eta == null ? null : String(eta).slice(0, 10)
  if (latestUpdate !== undefined) p.latestUpdate = latestUpdate != null ? String(latestUpdate) : ''
  return Promise.resolve(p)
}

/** Consolidated summary by part name: partName, totalReceived, fulfilled, pendingPO, onTrack, delayedBlocked. Filter by partPriority, partType, status. */
export function getPartRequestsConsolidated(filters = {}) {
  return getPartRequests(filters).then((requests) => {
    const byPart = {}
    for (const r of requests) {
      const key = r.partName
      if (!byPart[key]) {
        byPart[key] = {
          partName: key,
          partPriority: r.partPriority,
          totalReceived: 0,
          fulfilled: 0,
          pendingPO: 0,
          onTrack: 0,
          delayedBlocked: 0,
        }
      }
      const row = byPart[key]
      row.totalReceived += r.quantity
      if (r.status === 'Fulfilled') row.fulfilled += r.quantity
      else if (r.status === 'Pending PO') row.pendingPO += r.quantity
      else if (r.status === 'On Track') row.onTrack += r.quantity
      else row.delayedBlocked += r.quantity
    }
    return Promise.resolve(Object.values(byPart))
  })
}

export function getPartsClerkStatuses() {
  return Promise.resolve([...PARTS_CLERK_STATUSES])
}

/** By part type: request counts (total, active, fulfilled, blocked) per part name. Active = On Track + Pending PO, Blocked = Delayed/Blocked. */
export function getPartsClerkByPartType(filters = {}) {
  return getPartRequests(filters).then((requests) => {
    const byPart = {}
    for (const r of requests) {
      const key = r.partName
      if (!byPart[key]) {
        byPart[key] = { partName: key, total: 0, active: 0, fulfilled: 0, blocked: 0 }
      }
      const row = byPart[key]
      row.total += 1
      if (r.status === 'Fulfilled') row.fulfilled += 1
      else if (r.status === 'Delayed / Blocked') row.blocked += 1
      else row.active += 1
    }
    const types = partTypes || []
    const list = types.map((name) => ({
      partName: name,
      total: byPart[name]?.total ?? 0,
      active: byPart[name]?.active ?? 0,
      fulfilled: byPart[name]?.fulfilled ?? 0,
      blocked: byPart[name]?.blocked ?? 0,
    }))
    return Promise.resolve(list)
  })
}

