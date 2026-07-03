<script setup lang="ts">
// The "/CMYK/RGB" wordmark — mirrors ../cmykrgb CmykRgbMark.vue exactly:
// the 9 characters of "/CMYK/RGB" in a 3×3 grid, each cell centered, no
// letter-spacing, Google Sans Flex weight 600. Spacing comes from the square
// being divided into equal thirds (not from gaps). Stays monochrome; the
// full-color square mark lives only in the favicon.
const props = withDefaults(
  defineProps<{ size?: number; bordered?: boolean }>(),
  { size: 46, bordered: false },
)

// Reference ratio from cmykrgb: 2.85rem square with ~0.62rem glyphs.
const fontSize = props.size * 0.2175

const cells = ['/', 'C', 'M', 'Y', 'K', '/', 'R', 'G', 'B']
</script>

<template>
  <span
    class="mark-grid"
    :class="{ 'mark-grid--bordered': bordered }"
    :style="{ width: `${size}px`, height: `${size}px`, fontSize: `${fontSize}px` }"
    aria-label="CMYK/RGB"
    role="img"
  >
    <span v-for="(char, i) in cells" :key="i" class="mark-cell">{{ char }}</span>
  </span>
</template>

<style scoped>
.mark-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  grid-template-rows: repeat(3, 1fr);
  font-family: 'Google Sans Flex', system-ui, sans-serif;
  font-weight: 600;
  line-height: 1;
  letter-spacing: 0;
  flex-shrink: 0;
  color: #0a0a0a;
}

.mark-cell {
  display: grid;
  place-items: center;
}

.mark-grid--bordered {
  border: 1px solid #0a0a0a;
  background: #fff;
}
</style>
