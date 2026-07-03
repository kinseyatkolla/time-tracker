import { defineStore } from 'pinia'
import { ref } from 'vue'
import { supabase } from '../lib/supabase'
import type { Task, TaskInput } from '../types/database'

export const useTasksStore = defineStore('tasks', () => {
  const tasks = ref<Task[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)

  async function fetchForProject(projectId: string) {
    loading.value = true
    error.value = null
    const { data, error: err } = await supabase
      .from('tasks')
      .select('*')
      .eq('project_id', projectId)
      .order('archived_at', { ascending: true, nullsFirst: true })
      .order('name', { ascending: true })
    if (err) error.value = err.message
    else tasks.value = (data as Task[]) ?? []
    loading.value = false
  }

  async function create(input: TaskInput) {
    const { data, error: err } = await supabase
      .from('tasks')
      .insert(input)
      .select()
      .single()
    if (err) throw err
    await fetchForProject(input.project_id)
    return data as Task
  }

  async function update(id: string, projectId: string, input: Partial<TaskInput>) {
    const { error: err } = await supabase.from('tasks').update(input).eq('id', id)
    if (err) throw err
    await fetchForProject(projectId)
  }

  async function setArchived(id: string, projectId: string, archived: boolean) {
    const { error: err } = await supabase
      .from('tasks')
      .update({ archived_at: archived ? new Date().toISOString() : null })
      .eq('id', id)
    if (err) throw err
    await fetchForProject(projectId)
  }

  return { tasks, loading, error, fetchForProject, create, update, setArchived }
})
