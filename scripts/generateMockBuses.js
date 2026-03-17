/**
 * Generates mock/buses.json with 300 buses matching the required
 * bus type by garage, fleet status, and maintenance status distributions.
 * Run: node scripts/generateMockBuses.js
 */

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
const __dirname = path.dirname(fileURLToPath(import.meta.url))

const ROUTES = [
  { routeId: 'R1', name: 'Downtown Loop' },
  { routeId: 'R2', name: 'UBC – Downtown Connector' },
  { routeId: 'R3', name: 'Richmond Airport Express' },
  { routeId: 'R4', name: 'North Shore Connector' },
  { routeId: 'R5', name: 'Burnaby – Metrotown Line' },
  { routeId: 'R6', name: 'Surrey Central Line' },
  { routeId: 'R7', name: 'Commercial – Broadway Line' },
  { routeId: 'R8', name: 'Fraser Valley Connector' },
  { routeId: 'R9', name: 'Hospital Shuttle' },
  { routeId: 'R10', name: 'University Shuttle' },
  { routeId: 'R11', name: 'Stanley Park Shuttle' },
  { routeId: 'R12', name: 'Industrial Park Route' },
]

// Bus type × garage: [garage, busType, count]
const BUS_TYPE_ALLOC = [
  ['Garage 1', 'Standard 40ft', 105],
  ['Garage 2', 'Standard 40ft', 75],
  ['Garage 1', 'Articulated 60ft', 18],
  ['Garage 2', 'Articulated 60ft', 12],
  ['Garage 1', 'Mini Bus / Shuttle', 28],
  ['Garage 2', 'Mini Bus / Shuttle', 22],
  ['Garage 1', 'Wheelchair Accessible', 15],
  ['Garage 2', 'Wheelchair Accessible', 10],
  ['Garage 1', 'Electric Bus', 9],
  ['Garage 2', 'Electric Bus', 6],
]

// Fleet status by garage: [garage, fleetStatus, count]
const FLEET_STATUS_ALLOC = [
  ['Garage 1', 'Operational', 137],
  ['Garage 2', 'Operational', 98],
  ['Garage 1', 'Service Due Soon', 15],
  ['Garage 2', 'Service Due Soon', 10],
  ['Garage 1', 'Service Overdue', 9],
  ['Garage 2', 'Service Overdue', 6],
  ['Garage 1', 'Out of Service', 14],
  ['Garage 2', 'Out of Service', 11],
]

// Maintenance status for the 25 Out of Service: [garage, maintenanceStatus, count]
const MAINT_STATUS_ALLOC = [
  ['Garage 1', 'Unassigned', 2],
  ['Garage 2', 'Unassigned', 1],
  ['Garage 1', 'Inspection Pending', 2],
  ['Garage 2', 'Inspection Pending', 2],
  ['Garage 1', 'In Progress', 5],
  ['Garage 2', 'In Progress', 3],
  ['Garage 1', 'Waiting for Parts', 4],
  ['Garage 2', 'Waiting for Parts', 3],
  ['Garage 1', 'Ready for Pickup', 1],
  ['Garage 2', 'Ready for Pickup', 2],
]

const MECHANICS = ['MECH-001', 'MECH-004']

// VIN: 17 chars, 0-9 and A-Z excluding I, O, Q
const VIN_CHARS = '0123456789ABCDEFGHJKLMNPRSTUVWXYZ'
function generateVIN(index) {
  let s = '1FLEET'
  let n = index
  for (let i = 0; i < 11; i++) {
    s += VIN_CHARS[n % VIN_CHARS.length]
    n = Math.floor(n / VIN_CHARS.length)
  }
  return s
}

function generateLicensePlate(index) {
  const letters = 'ABCDEFGHJKLMNPRSTUVWXYZ'
  const a = letters[index % letters.length]
  const b = letters[Math.floor(index / 26) % letters.length]
  const c = letters[Math.floor(index / 676) % letters.length]
  const num = String(100 + (index % 900)).padStart(3, '0')
  return `BC ${a}${b}${c} ${num}`
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)]
}

function randomOdometer() {
  return 50000 + Math.floor(Math.random() * 200000)
}

function addDays(dateStr, days) {
  const d = new Date(dateStr)
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

function randomServiceDateInPast() {
  const d = new Date()
  d.setDate(d.getDate() - Math.floor(Math.random() * 90))
  return d.toISOString().slice(0, 10)
}

// Build 300 slots: each has [garage, busType]
const typeSlots = []
BUS_TYPE_ALLOC.forEach(([garage, busType, count]) => {
  for (let i = 0; i < count; i++) typeSlots.push({ garage, busType })
})

// Assign fleet status to each slot (we need to assign by garage)
const fleetSlots = []
FLEET_STATUS_ALLOC.forEach(([garage, fleetStatus, count]) => {
  for (let i = 0; i < count; i++) fleetSlots.push({ garage, fleetStatus })
})

// Assign maintenance status to the 25 "Out of Service" (by garage)
const maintSlots = []
MAINT_STATUS_ALLOC.forEach(([garage, maintenanceStatus, count]) => {
  for (let i = 0; i < count; i++) maintSlots.push({ garage, maintenanceStatus })
})

// Index by garage: list of indices in typeSlots that are Garage 1 and Garage 2
const g1Indices = typeSlots.map((s, i) => (s.garage === 'Garage 1' ? i : -1)).filter((i) => i >= 0)
const g2Indices = typeSlots.map((s, i) => (s.garage === 'Garage 2' ? i : -1)).filter((i) => i >= 0)

// Fleet status by garage: we need to assign 137 Op, 15 Due Soon, 9 Overdue, 14 Out for G1, etc.
const g1Fleet = []
const g2Fleet = []
FLEET_STATUS_ALLOC.forEach(([garage, fleetStatus, count]) => {
  const arr = garage === 'Garage 1' ? g1Fleet : g2Fleet
  for (let i = 0; i < count; i++) arr.push(fleetStatus)
})
// Shuffle so buses get random fleet status within their garage
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
}
shuffle(g1Fleet)
shuffle(g2Fleet)

// For Out of Service buses we need maintenance status. Build list for G1 and G2.
const g1Maint = []
const g2Maint = []
MAINT_STATUS_ALLOC.forEach(([garage, maintenanceStatus, count]) => {
  const arr = garage === 'Garage 1' ? g1Maint : g2Maint
  for (let i = 0; i < count; i++) arr.push(maintenanceStatus)
})
shuffle(g1Maint)
shuffle(g2Maint)

let g1MaintIdx = 0
let g2MaintIdx = 0
let g1FleetIdx = 0
let g2FleetIdx = 0

const buses = []
let busNum = 1001
for (let i = 0; i < 300; i++) {
  const slot = typeSlots[i]
  const garage = slot.garage
  const busType = slot.busType
  const fleetStatus = garage === 'Garage 1' ? g1Fleet[g1FleetIdx++] : g2Fleet[g2FleetIdx++]
  const isOutOfService = fleetStatus === 'Out of Service'
  let maintenanceStatus = null
  let assignedMechanicId = null
  if (isOutOfService) {
    maintenanceStatus = garage === 'Garage 1' ? g1Maint[g1MaintIdx++] : g2Maint[g2MaintIdx++]
    if (maintenanceStatus !== 'Unassigned' && maintenanceStatus !== 'Inspection Pending') {
      assignedMechanicId = pickRandom(MECHANICS)
    }
  }

  const lastServiceDate = randomServiceDateInPast()
  const nextDueDays = fleetStatus === 'Service Overdue' ? -Math.floor(Math.random() * 14) : (fleetStatus === 'Service Due Soon' ? Math.floor(Math.random() * 14) : 30 + Math.floor(Math.random() * 60))
  const nextServiceDueDate = addDays(lastServiceDate, 90 + nextDueDays)

  const route = pickRandom(ROUTES)
  const vin = generateVIN(i)
  const busNumber = String(busNum++)
  buses.push({
    id: vin,
    busNumber,
    name: `Bus ${busNumber}`,
    licensePlate: generateLicensePlate(i),
    garage: slot.garage,
    busType,
    route: route.name,
    fleetStatus,
    maintenanceStatus,
    priority: fleetStatus === 'Service Overdue' ? 'High' : fleetStatus === 'Service Due Soon' ? 'Medium' : 'Low',
    assignedMechanicId,
    odometerKm: randomOdometer(),
    lastServiceDate,
    nextServiceDueDate,
    isAccessible: busType === 'Wheelchair Accessible',
    fuelType: busType === 'Electric Bus' ? 'Electric' : 'Diesel',
  })
}

const outPath = path.join(__dirname, '../src/mock/buses.json')
fs.writeFileSync(outPath, JSON.stringify(buses, null, 2), 'utf8')
console.log('Wrote', outPath, '-', buses.length, 'buses')

// Update serviceHistory: BUS-178 -> VIN of 178th bus (index 177)
const serviceHistoryPath = path.join(__dirname, '../src/mock/serviceHistory.json')
const serviceHistory = JSON.parse(fs.readFileSync(serviceHistoryPath, 'utf8'))
const vin178 = buses[177].id
serviceHistory.forEach((entry) => {
  if (entry.busId === 'BUS-178') entry.busId = vin178
})
fs.writeFileSync(serviceHistoryPath, JSON.stringify(serviceHistory, null, 2), 'utf8')
console.log('Updated serviceHistory: BUS-178 ->', vin178)
