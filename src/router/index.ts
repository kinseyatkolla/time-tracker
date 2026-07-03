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
      { path: '', redirect: { name: 'clients' } },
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
        path: 'projects/:projectId/tasks',
        name: 'tasks',
        component: () => import('../views/TasksView.vue'),
      },
      {
        path: 'settings',
        name: 'settings',
        component: () => import('../views/SettingsView.vue'),
      },
    ],
  },
  { path: '/:pathMatch(.*)*', redirect: { name: 'clients' } },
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
    return { name: 'clients' }
  }
  return true
})
