<script setup>
const props = defineProps({
  name: {
    type: String,
    required: true,
  },
  size: {
    type: [Number, String],
    default: 20,
  },
})
</script>

<template>
  <!-- Simple placeholder icon system for prototype; replace with real icons later -->
  <span
    class="app-icon"
    :data-name="name"
    :style="{ width: `${size}px`, height: `${size}px` }"
  >
    <slot>{{ name.charAt(0).toUpperCase() }}</slot>
  </span>
</template>

<style scoped>
.app-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  background-color: var(--color-primary-50);
  color: var(--color-primary-700);
  font-size: 0.7rem;
  font-weight: 600;
  border: 1px solid var(--color-border-primary);
}
</style>

