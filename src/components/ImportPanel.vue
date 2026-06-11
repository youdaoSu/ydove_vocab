<template>
  <div class="import-panel">
    <div class="panel-icon">
      <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
        <line x1="12" y1="6" x2="12" y2="13"/>
        <polyline points="9 10 12 13 15 10"/>
      </svg>
    </div>
    <h2 class="panel-title">导入词库开始学习</h2>
    <p class="panel-desc">当前没有单词，请选择一个词库导入，或自定义导入</p>

    <div class="preset-cards">
      <div class="preset-card" @click="importPreset('cet4')" :class="{ loading: importing === 'cet4' }">
        <div class="pc-icon cet4">4</div>
        <div class="pc-info">
          <div class="pc-name">CET-4 四级词汇</div>
          <div class="pc-count">4,544 词</div>
        </div>
        <div v-if="importing === 'cet4'" class="pc-loading">
          <svg class="spin" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--blue)" stroke-width="2.5"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
        </div>
        <svg v-else class="pc-arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg>
      </div>

      <div class="preset-card" @click="importPreset('cet6')" :class="{ loading: importing === 'cet6' }">
        <div class="pc-icon cet6">6</div>
        <div class="pc-info">
          <div class="pc-name">CET-6 六级词汇</div>
          <div class="pc-count">2,969 词（六级专属）</div>
        </div>
        <div v-if="importing === 'cet6'" class="pc-loading">
          <svg class="spin" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--purple)" stroke-width="2.5"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
        </div>
        <svg v-else class="pc-arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg>
      </div>

      <div class="preset-card custom" @click="$emit('open-import')">
        <div class="pc-icon custom-icon">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
        </div>
        <div class="pc-info">
          <div class="pc-name">自定义导入</div>
          <div class="pc-count">文本 / 文件 / JSON</div>
        </div>
        <svg class="pc-arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg>
      </div>
    </div>

    <div class="panel-tip">四级和六级词库可以一起导入，单词会自动合并去重</div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import { useWordStore } from '../stores/wordStore'

const emit = defineEmits(['open-import', 'imported'])
const store = useWordStore()
const importing = ref('')

async function importPreset(type) {
  if (importing.value) return
  importing.value = type

  try {
    // 动态导入 JSON 数据，减少首屏加载时间
    let words
    if (type === 'cet4') {
      const mod = await import('../data/cet4-words.json')
      words = mod.default || mod
    } else {
      const mod = await import('../data/cet6-words.json')
      words = mod.default || mod
    }

    const count = store.importWords(words)
    const label = type === 'cet4' ? '四级' : '六级'
    ElMessage.success(`已导入${label}词库，共 ${count} 个单词`)
    emit('imported')
  } catch (e) {
    console.error('导入预设词库失败:', e)
    ElMessage.error('导入失败: ' + (e.message || '未知错误'))
  } finally {
    importing.value = ''
  }
}
</script>

<style scoped>
.import-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 40px 20px 24px;
  text-align: center;
  animation: fadeInUp .4s ease;
}

@keyframes fadeInUp {
  from { opacity: 0; transform: translateY(16px); }
  to { opacity: 1; transform: translateY(0); }
}

.panel-icon {
  color: var(--text2);
  opacity: .4;
  margin-bottom: 20px;
}

.panel-title {
  font-size: 22px;
  font-weight: 700;
  margin: 0 0 8px;
  background: linear-gradient(135deg, var(--blue), var(--purple));
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}

.panel-desc {
  font-size: 14px;
  color: var(--text2);
  margin: 0 0 28px;
  line-height: 1.6;
}

.preset-cards {
  width: 100%;
  max-width: 380px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.preset-card {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px 18px;
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: 14px;
  cursor: pointer;
  transition: all .2s;
  text-align: left;
}

.preset-card:hover {
  border-color: var(--blue);
  transform: translateY(-1px);
  box-shadow: 0 4px 16px rgba(0,0,0,.15);
}

.preset-card.loading {
  opacity: .7;
  pointer-events: none;
}

.preset-card.custom:hover {
  border-color: var(--purple);
}

.pc-icon {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  font-weight: 800;
  flex-shrink: 0;
}

.pc-icon.cet4 {
  background: linear-gradient(135deg, rgba(59,130,246,.2), rgba(59,130,246,.08));
  color: var(--blue);
}

.pc-icon.cet6 {
  background: linear-gradient(135deg, rgba(139,92,246,.2), rgba(139,92,246,.08));
  color: var(--purple);
}

.pc-icon.custom-icon {
  background: linear-gradient(135deg, rgba(34,197,94,.2), rgba(34,197,94,.08));
  color: var(--green);
}

.pc-info { flex: 1; min-width: 0; }
.pc-name { font-size: 15px; font-weight: 600; color: var(--text); }
.pc-count { font-size: 12px; color: var(--text2); margin-top: 2px; }

.pc-arrow {
  color: var(--text2);
  opacity: .5;
  flex-shrink: 0;
  transition: all .2s;
}

.preset-card:hover .pc-arrow {
  opacity: 1;
  transform: translateX(2px);
}

.pc-loading {
  flex-shrink: 0;
}

.spin {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.panel-tip {
  margin-top: 24px;
  font-size: 12px;
  color: var(--text2);
  opacity: .6;
}
</style>
