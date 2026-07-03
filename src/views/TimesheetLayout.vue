<script setup lang="ts">
import { RouterLink, RouterView } from 'vue-router'
import PageHeader from '../components/PageHeader.vue'
</script>

<template>
  <PageHeader title="Timesheet" subtitle="Track time by day or week.">
    <template #actions>
      <nav class="flex rounded-md border border-neutral-200 p-0.5 text-sm">
        <RouterLink
          :to="{ name: 'timesheet-day' }"
          class="rounded px-3 py-1.5 font-medium text-neutral-600"
          active-class="bg-ink text-white"
        >
          Day
        </RouterLink>
        <RouterLink
          :to="{ name: 'timesheet-week' }"
          class="rounded px-3 py-1.5 font-medium text-neutral-600"
          active-class="bg-ink text-white"
        >
          Week
        </RouterLink>
      </nav>
    </template>
  </PageHeader>
  <RouterView />
</template>
