import { createRouter, createWebHistory } from 'vue-router'
import { supabase } from '../lib/supabase'

const routes = [
  {
    path: '/login',
    name: 'login',
    component: () => import('../views/LoginView.vue'),
    meta: { public: true },
  },
  {
    path: '/',
    component: () => import('../layouts/AppLayout.vue'),
    children: [
      { path: '', redirect: { name: 'timesheet-day' } },
      {
        path: 'timesheet',
        component: () => import('../views/TimesheetLayout.vue'),
        children: [
          { path: '', redirect: { name: 'timesheet-day' } },
          {
            path: 'day',
            name: 'timesheet-day',
            component: () => import('../views/TimesheetDayView.vue'),
          },
          {
            path: 'week',
            name: 'timesheet-week',
            component: () => import('../views/TimesheetWeekView.vue'),
          },
        ],
      },
      {
        path: 'clients',
        name: 'clients',
        component: () => import('../views/ClientsView.vue'),
      },
      {
        path: 'clients/:clientId/projects',
        name: 'projects',
        component: () => import('../views/ProjectsView.vue'),
      },
      {
        path: 'settings',
        name: 'settings',
        component: () => import('../views/SettingsView.vue'),
      },
    ],
  },
  { path: '/:pathMatch(.*)*', redirect: { name: 'timesheet-day' } },
]

export const router = createRouter({
  history: createWebHistory(),
  routes,
})

// Auth guard: everything except /login requires a session.
router.beforeEach(async (to) => {
  const { data } = await supabase.auth.getSession()
  const isAuthed = !!data.session

  if (!to.meta.public && !isAuthed) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }
  if (to.name === 'login' && isAuthed) {
    return { name: 'timesheet-day' }
  }
  return true
})
