import { defineStore } from 'pinia'
import { ref } from 'vue'
import { supabase } from '../lib/supabase'
import type { Client, ClientInput } from '../types/database'

export const useClientsStore = defineStore('clients', () => {
  const clients = ref<Client[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)

  async function fetchAll() {
    loading.value = true
    error.value = null
    const { data, error: err } = await supabase
      .from('clients')
      .select('*')
      .order('archived_at', { ascending: true, nullsFirst: true })
      .order('name', { ascending: true })
    if (err) error.value = err.message
    else clients.value = (data as Client[]) ?? []
    loading.value = false
  }

  async function create(input: ClientInput) {
    const { data, error: err } = await supabase
      .from('clients')
      .insert(input)
      .select()
      .single()
    if (err) throw err
    await fetchAll()
    return data as Client
  }

  async function update(id: string, input: ClientInput) {
    const { error: err } = await supabase.from('clients').update(input).eq('id', id)
    if (err) throw err
    await fetchAll()
  }

  async function setArchived(id: string, archived: boolean) {
    const { error: err } = await supabase
      .from('clients')
      .update({ archived_at: archived ? new Date().toISOString() : null })
      .eq('id', id)
    if (err) throw err
    await fetchAll()
  }

  function byId(id: string): Client | undefined {
    return clients.value.find((c) => c.id === id)
  }

  return { clients, loading, error, fetchAll, create, update, setArchived, byId }
})
