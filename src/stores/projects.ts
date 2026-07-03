import { defineStore } from 'pinia'
import { ref } from 'vue'
import { supabase } from '../lib/supabase'
import type { Project, ProjectInput } from '../types/database'

export const useProjectsStore = defineStore('projects', () => {
  const projects = ref<Project[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)

  async function fetchForClient(clientId: string) {
    loading.value = true
    error.value = null
    const { data, error: err } = await supabase
      .from('projects')
      .select('*')
      .eq('client_id', clientId)
      .order('archived_at', { ascending: true, nullsFirst: true })
      .order('name', { ascending: true })
    if (err) error.value = err.message
    else projects.value = (data as Project[]) ?? []
    loading.value = false
  }

  async function create(input: ProjectInput) {
    const { data, error: err } = await supabase
      .from('projects')
      .insert(input)
      .select()
      .single()
    if (err) throw err
    await fetchForClient(input.client_id)
    return data as Project
  }

  async function update(id: string, clientId: string, input: Partial<ProjectInput>) {
    const { error: err } = await supabase.from('projects').update(input).eq('id', id)
    if (err) throw err
    await fetchForClient(clientId)
  }

  async function setArchived(id: string, clientId: string, archived: boolean) {
    const { error: err } = await supabase
      .from('projects')
      .update({ archived_at: archived ? new Date().toISOString() : null })
      .eq('id', id)
    if (err) throw err
    await fetchForClient(clientId)
  }

  function byId(id: string): Project | undefined {
    return projects.value.find((p) => p.id === id)
  }

  /** Fetch a single project directly (used when landing on the tasks route). */
  async function fetchOne(id: string): Promise<Project | null> {
    const { data, error: err } = await supabase
      .from('projects')
      .select('*')
      .eq('id', id)
      .maybeSingle()
    if (err) throw err
    return data as Project | null
  }

  return {
    projects,
    loading,
    error,
    fetchForClient,
    fetchOne,
    create,
    update,
    setArchived,
    byId,
  }
})
