import { defineStore } from 'pinia'
import { ref } from 'vue'
import { supabase } from '../lib/supabase'
import type { Settings, SettingsInput } from '../types/database'

export const useSettingsStore = defineStore('settings', () => {
  const settings = ref<Settings | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)

  async function fetch() {
    loading.value = true
    error.value = null
    const { data, error: err } = await supabase
      .from('settings')
      .select('*')
      .eq('id', 1)
      .maybeSingle()
    if (err) error.value = err.message
    else settings.value = data as Settings | null
    loading.value = false
  }

  async function update(input: SettingsInput) {
    const { error: err } = await supabase.from('settings').update(input).eq('id', 1)
    if (err) throw err
    await fetch()
  }

  return { settings, loading, error, fetch, update }
})
