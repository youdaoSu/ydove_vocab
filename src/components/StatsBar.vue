<template>
  <div class="stats-bar">
    <div
      :class="['stat-chip', 'new', { active: store.currentFilter === 'new' }]"
      @click="store.setFilter('new')"
    >
      <div class="num">{{ s.new }}</div>
      <div class="label">未学习</div>
    </div>
    <div
      :class="['stat-chip', 'mastered', { active: store.currentFilter === 'mastered' }]"
      @click="store.setFilter('mastered')"
    >
      <div class="num">{{ s.mastered }}</div>
      <div class="label">掌握</div>
    </div>
    <div
      :class="['stat-chip', 'familiar', { active: store.currentFilter === 'familiar' }]"
      @click="store.setFilter('familiar')"
    >
      <div class="num">{{ s.familiar }}</div>
      <div class="label">熟悉</div>
    </div>
    <div
      :class="['stat-chip', 'unknown', { active: store.currentFilter === 'unknown' }]"
      @click="store.setFilter('unknown')"
    >
      <div class="num">{{ s.unknown }}</div>
      <div class="label">不认识</div>
    </div>
  </div>
  <div class="progress-wrap">
    <div class="progress-bar">
      <div class="seg seg-g" :style="{ width: greenPct + '%' }"></div>
      <div class="seg seg-y" :style="{ width: yellowPct + '%' }"></div>
      <div class="seg seg-r" :style="{ width: redPct + '%' }"></div>
      <div class="seg seg-u" :style="{ width: grayPct + '%' }"></div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useWordStore } from '../stores/wordStore'

defineEmits(['openSidebar'])

const store = useWordStore()
const s = computed(() => store.stats)
const t = computed(() => s.value.total || 1)

const greenPct = computed(() => ((s.value.mastered / t.value) * 100).toFixed(1))
const yellowPct = computed(() => ((s.value.familiar / t.value) * 100).toFixed(1))
const redPct = computed(() => ((s.value.unknown / t.value) * 100).toFixed(1))
const grayPct = computed(() => ((s.value.new / t.value) * 100).toFixed(1))
</script>

<style scoped>
.stats-bar {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}
.stat-chip {
  flex: 1;
  padding: 10px 8px;
  border-radius: 12px;
  background: var(--card);
  border: 1px solid var(--border);
  text-align: center;
  cursor: pointer;
  transition: all .2s;
  user-select: none;
}
.stat-chip:hover { border-color: var(--text2) }
.stat-chip.active { border-color: var(--blue); background: rgba(59,130,246,.1) }
.stat-chip .num { font-size: 22px; font-weight: 700; line-height: 1.2 }
.stat-chip .label { font-size: 11px; color: var(--text2); margin-top: 2px }
.stat-chip.mastered .num { color: var(--green) }
.stat-chip.familiar .num { color: var(--yellow) }
.stat-chip.unknown .num { color: var(--red) }
.stat-chip.new .num { color: var(--blue) }
.stat-chip.new { border-color: rgba(59,130,246,.25) }
.stat-chip.new:hover { background: rgba(59,130,246,.08); border-color: var(--blue) }

.progress-wrap { margin-bottom: 16px }
.progress-bar {
  height: 6px;
  border-radius: 3px;
  background: var(--card);
  overflow: hidden;
  display: flex;
}
.progress-bar .seg { height: 100%; transition: width .4s ease }
.seg-g { background: var(--green) }
.seg-y { background: var(--yellow) }
.seg-r { background: var(--red) }
.seg-u { background: #374151 }
</style>
