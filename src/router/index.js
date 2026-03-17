import { createRouter, createWebHistory } from 'vue-router'

const routes = [
  {
    path: '/',
    name: 'Dashboard',
    component: () => import('../components/layout/AppShell.vue'),
    meta: { roles: ['mechanic', 'parts_clerk'] },
  },
  {
    path: '/ops',
    component: () => import('../views/OpsLayout.vue'),
    meta: { roles: ['ops_manager'] },
    children: [
      {
        path: '',
        name: 'OpsDashboard',
        component: () => import('../views/ops/OpsDashboard.vue'),
      },
      {
        path: 'buses',
        name: 'OpsBusList',
        component: () => import('../views/ops/BusList.vue'),
      },
      {
        path: 'buses/:id',
        name: 'OpsBusDetail',
        component: () => import('../views/ops/BusDetail.vue'),
        props: true,
      },
    ],
  },
  {
    path: '/maintenance',
    component: () => import('../views/MaintenanceLayout.vue'),
    meta: { roles: ['maintenance_team'] },
    children: [
      {
        path: '',
        name: 'MaintenanceDashboard',
        component: () => import('../views/maintenance/MaintenanceDashboard.vue'),
      },
      {
        path: 'check-in',
        name: 'MaintenanceCheckIn',
        component: () => import('../views/maintenance/CheckIn.vue'),
      },
      {
        path: 'buses',
        name: 'MaintenanceBusList',
        component: () => import('../views/maintenance/MaintenanceBusList.vue'),
      },
      {
        path: 'buses/:id',
        name: 'MaintenanceBusDetail',
        component: () => import('../views/maintenance/MaintenanceBusDetail.vue'),
        props: true,
      },
      {
        path: 'parts',
        name: 'MaintenanceParts',
        component: () => import('../views/maintenance/PartsView.vue'),
      },
    ],
  },
  {
    path: '/mechanic',
    component: () => import('../views/MechanicLayout.vue'),
    meta: { roles: ['mechanic'] },
    children: [
      {
        path: '',
        name: 'MechanicDashboard',
        component: () => import('../views/mechanic/MechanicDashboard.vue'),
      },
      {
        path: 'buses/:id',
        name: 'MechanicBusDetail',
        component: () => import('../views/mechanic/MechanicBusDetail.vue'),
        props: true,
      },
    ],
  },
  {
    path: '/parts-clerk',
    component: () => import('../views/PartsClerkLayout.vue'),
    meta: { roles: ['parts_clerk'] },
    children: [
      {
        path: '',
        name: 'PartsClerkDashboard',
        component: () => import('../views/partsClerk/PartsClerkDashboard.vue'),
      },
      {
        path: 'requests',
        name: 'PartsClerkPartList',
        component: () => import('../views/partsClerk/PartsClerkPartList.vue'),
      },
    ],
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

export default router
