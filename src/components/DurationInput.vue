<script setup lang="ts">
import { ref, watch } from 'vue'
import { formatDuration, parseDuration } from '../utils/duration'

const props = defineProps<{
  modelValue: string
  disabled?: boolean
  placeholder?: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
  commit: [minutes: number]
}>()

const local = ref(props.modelValue)
const invalid = ref(false)

watch(
  () => props.modelValue,
  (v) => {
    local.value = v
  },
)

function onBlur() {
  emit('update:modelValue', local.value)
  const mins = parseDuration(local.value)
  if (mins === null) {
    invalid.value = local.value.trim() !== ''
    return
  }
  invalid.value = false
  local.value = formatDuration(mins)
  emit('update:modelValue', local.value)
  emit('commit', mins)
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter') {
    ;(e.target as HTMLInputElement).blur()
  }
}
</script>

<template>
  <input
    v-model="local"
    type="text"
    class="input"
    :class="{ 'border-red-400': invalid }"
    :disabled="disabled"
    :placeholder="placeholder ?? '1:28'"
    @blur="onBlur"
    @keydown="onKeydown"
  />
</template>
