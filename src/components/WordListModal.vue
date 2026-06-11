<template>
  <el-dialog v-model="visible" title="全部单词" width="90%" :max-width="460" align-center>
    <div class="word-list">
      <div v-for="w in sortedWords" :key="w.word" class="word-item">
        <div class="w-main">
          <span class="w-en">{{ w.word }}</span>
          <span class="w-cn">{{ w.meaning }}</span>
        </div>
        <div v-if="w.etymology" class="w-ety">{{ w.etymology }}</div>
        <span :class="['w-tag', tagClass(w.status)]">{{ tagText(w.status) }}</span>
      </div>
    </div>
    <template #footer>
      <el-button @click="visible = false">关闭</el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import { computed } from 'vue'
import { useWordStore } from '../stores/wordStore'

const emit = defineEmits(['update:modelValue'])
const props = defineProps({ modelValue: Boolean })

const store = useWordStore()
const visible = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v),
})

const orderMap = { unknown: 0, new: 1, familiar: 2, mastered: 3 }

const sortedWords = computed(() => {
  return [...store.words].sort((a, b) => {
    const sa = orderMap[store.progress[a.word] || 'new']
    const sb = orderMap[store.progress[b.word] || 'new']
    return sa - sb || a.word.localeCompare(b.word)
  }).map(w => ({ ...w, status: store.progress[w.word] || 'new' }))
})

function tagClass(s) {
  return s === 'new' ? 'tag-new' : 'tag-' + s
}

function tagText(s) {
  const map = { new: '未学', mastered: '掌握', familiar: '熟悉', unknown: '不认识' }
  return map[s] || '未学'
}
</script>

<style scoped>
.word-list { max-height: 400px; overflow-y: auto }
.word-item {
  padding: 10px 14px; border-radius: 10px; margin-bottom: 4px;
  background: var(--card); border: 1px solid var(--border); font-size: 14px;
}
.w-main {
  display: flex; align-items: center; justify-content: space-between;
}
.word-item .w-en { font-weight: 600; min-width: 120px }
.word-item .w-cn { color: var(--text2); flex: 1; margin-left: 12px; font-size: 13px }
.w-ety {
  font-size: 11px; color: var(--purple); margin-top: 4px; padding-left: 0;
  background: rgba(168,85,247,.06); border-radius: 4px; padding: 2px 8px;
  display: inline-block;
}
.word-item .w-tag { font-size: 11px; padding: 2px 8px; border-radius: 6px; font-weight:600; white-space:nowrap }
.tag-mastered { background: rgba(34,197,94,.15); color: var(--green) }
.tag-familiar { background: rgba(234,179,8,.15); color: var(--yellow) }
.tag-unknown { background: rgba(239,68,68,.15); color: var(--red) }
.tag-new { background: rgba(156,163,175,.15); color: var(--text2) }
</style>
