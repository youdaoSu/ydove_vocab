<template>
  <el-dialog v-model="visible" title="导入单词" width="90%" :max-width="460" align-center>
    <el-tabs v-model="activeTab">
      <el-tab-pane label="预设词库" name="preset">
        <div class="preset-list">
          <div class="preset-item" @click="importPreset('cet4')" :class="{ loading: importing === 'cet4' }">
            <div class="pi-icon cet4">4</div>
            <div class="pi-info">
              <div class="pi-name">CET-4 四级词汇</div>
              <div class="pi-desc">4,544 个核心词汇</div>
            </div>
            <el-button v-if="importing === 'cet4'" loading size="small" circle />
            <el-button v-else type="primary" size="small" plain>导入</el-button>
          </div>

          <div class="preset-item" @click="importPreset('cet6')" :class="{ loading: importing === 'cet6' }">
            <div class="pi-icon cet6">6</div>
            <div class="pi-info">
              <div class="pi-name">CET-6 六级词汇</div>
              <div class="pi-desc">2,969 个六级专属词汇</div>
            </div>
            <el-button v-if="importing === 'cet6'" loading size="small" circle />
            <el-button v-else type="primary" size="small" plain>导入</el-button>
          </div>
        </div>
        <div class="modal-hint">导入学过的词库不会丢失进度，单词会自动合并去重。</div>
      </el-tab-pane>

      <el-tab-pane label="文本输入" name="text">
        <el-input
          v-model="textInput"
          type="textarea"
          :rows="8"
          placeholder="每行一个单词，格式：英文 - 中文释义&#10;例如：&#10;abandon - 放弃&#10;abstract - 抽象的"
        />
        <div class="modal-hint">导入的单词若已存在，将更新为最新释义。支持 "英文 - 中文" 或 "英文  中文" 格式。</div>
        <div class="modal-btns">
          <el-button @click="visible = false">取消</el-button>
          <el-button type="primary" @click="doTextImport">导入</el-button>
        </div>
      </el-tab-pane>

      <el-tab-pane label="文件导入" name="file">
        <div
          :class="['file-upload', { dragover }]"
          @click="triggerFileInput"
          @dragover.prevent="dragover = true"
          @dragleave="dragover = false"
          @drop.prevent="onDrop"
        >
          <div class="upload-icon">&#128196;</div>
          <div class="upload-text">点击或拖拽文件到此处</div>
          <div class="upload-formats">支持 PDF / TXT / MD / PNG / JPG / JPEG</div>
          <input ref="fileInputRef" type="file" accept=".pdf,.txt,.md,.png,.jpg,.jpeg" multiple style="display:none" @change="onFileChange">
        </div>

        <div v-if="parseStatus" :class="['parse-status', parseStatus.type]">{{ parseStatus.msg }}</div>

        <div v-if="parsedWords.length > 0" class="parsed-preview">
          <div v-for="(w, i) in parsedWords" :key="i" class="parsed-line">
            {{ w.word }}<template v-if="w.meaning"> - {{ w.meaning }}</template>
          </div>
        </div>

        <div v-if="parsedWords.length > 0" class="parsed-count">
          共 {{ parsedWords.length }} 个单词待导入
        </div>

        <div class="modal-btns" style="margin-top:12px">
          <el-button @click="visible = false">取消</el-button>
          <el-button type="primary" :disabled="parsedWords.length === 0" @click="doFileImport">导入</el-button>
        </div>
      </el-tab-pane>
    </el-tabs>
  </el-dialog>
</template>

<script setup>
import { ref, computed } from 'vue'
import { ElMessage } from 'element-plus'
import { useWordStore } from '../stores/wordStore'
import { parseWordsFromText, handleFiles } from '../utils/fileParser'

const emit = defineEmits(['update:modelValue'])
const props = defineProps({ modelValue: Boolean })

const store = useWordStore()
const visible = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v),
})

const activeTab = ref('preset')
const importing = ref('')
const textInput = ref('')
const parsedWords = ref([])
const parseStatus = ref(null)
const dragover = ref(false)
const fileInputRef = ref(null)

async function importPreset(type) {
  if (importing.value) return
  importing.value = type

  try {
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
    visible.value = false
  } catch (e) {
    console.error('导入预设词库失败:', e)
    ElMessage.error('导入失败: ' + (e.message || '未知错误'))
  } finally {
    importing.value = ''
  }
}

function triggerFileInput() {
  fileInputRef.value?.click()
}

function onFileChange(e) {
  processFiles(e.target.files)
  e.target.value = ''
}

function onDrop(e) {
  dragover.value = false
  processFiles(e.dataTransfer.files)
}

async function processFiles(fileList) {
  if (!fileList || fileList.length === 0) return
  parsedWords.value = []
  parseStatus.value = { msg: '', type: '' }

  try {
    const words = await handleFiles(fileList, (msg) => {
      parseStatus.value = { msg, type: '' }
    })
    if (words.length === 0) {
      parseStatus.value = { msg: '未能从文件中识别出单词，请检查文件内容格式。', type: 'error' }
    } else {
      parsedWords.value = words
      parseStatus.value = { msg: `解析完成! 识别到 ${words.length} 个单词`, type: 'success' }
    }
  } catch (err) {
    parseStatus.value = { msg: err.message, type: 'error' }
  }
}

function doTextImport() {
  const text = textInput.value.trim()
  if (!text) return
  const parsed = parseWordsFromText(text)
  const count = store.importWords(parsed)
  textInput.value = ''
  visible.value = false
  ElMessage.success(`已导入/更新 ${count} 个单词`)
}

function doFileImport() {
  if (parsedWords.value.length === 0) return
  const count = store.importWords(parsedWords.value)
  parsedWords.value = []
  parseStatus.value = null
  visible.value = false
  ElMessage.success(`已导入/更新 ${count} 个单词`)
}
</script>

<style scoped>
.modal-hint {
  font-size: 12px;
  color: var(--text2);
  margin: 8px 0 16px;
}
.modal-btns {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}

/* 预设词库列表 */
.preset-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.preset-item {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px 16px;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 12px;
  cursor: pointer;
  transition: all .2s;
}
.preset-item:hover {
  border-color: var(--blue);
  background: rgba(59,130,246,.04);
}
.preset-item.loading {
  opacity: .6;
  pointer-events: none;
}
.pi-icon {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  font-weight: 800;
  flex-shrink: 0;
}
.pi-icon.cet4 {
  background: linear-gradient(135deg, rgba(59,130,246,.2), rgba(59,130,246,.08));
  color: var(--blue);
}
.pi-icon.cet6 {
  background: linear-gradient(135deg, rgba(139,92,246,.2), rgba(139,92,246,.08));
  color: var(--purple);
}
.pi-info { flex: 1; }
.pi-name { font-size: 14px; font-weight: 600; }
.pi-desc { font-size: 12px; color: var(--text2); margin-top: 2px; }

.file-upload {
  border: 2px dashed var(--border);
  border-radius: 14px;
  padding: 28px 16px;
  text-align: center;
  cursor: pointer;
  transition: all .2s;
  margin-bottom: 12px;
}
.file-upload:hover, .file-upload.dragover {
  border-color: var(--blue);
  background: rgba(59,130,246,.06);
}
.upload-icon { font-size: 32px; margin-bottom: 8px; opacity: .6 }
.upload-text { font-size: 14px; color: var(--text2) }
.upload-formats { font-size: 11px; color: var(--text2); opacity: .6; margin-top: 6px }

.parse-status {
  font-size: 13px;
  color: var(--text2);
  margin-bottom: 12px;
  text-align: center;
  min-height: 20px;
}
.parse-status.error { color: var(--red) }
.parse-status.success { color: var(--green) }

.parsed-preview {
  margin-top: 12px;
  max-height: 200px;
  overflow-y: auto;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 10px 12px;
  font-size: 13px;
  line-height: 1.8;
  color: var(--text2);
}
.parsed-line { white-space: pre-wrap; word-break: break-all }

.parsed-count {
  margin-top: 8px;
  font-size: 13px;
  color: var(--blue);
  text-align: center;
}
</style>
