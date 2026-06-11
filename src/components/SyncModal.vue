<template>
  <el-dialog
    v-model="visible"
    title="同步进度"
    width="420px"
    :close-on-click-modal="false"
  >
    <!-- 同步HTML网页进度 -->
    <div class="sync-section">
      <div class="sync-desc">从浏览器中的HTML网页版直接同步学习进度（需在同一浏览器中打开过 index.html）。</div>
      <el-button type="warning" @click="handleSyncHTML" long>
        同步网页版进度
      </el-button>
      <div v-if="htmlResult" class="import-result">
        <el-alert :type="htmlResult.hasHTMLData ? 'success' : 'info'" :closable="false" show-icon>
          <template #title>
            <span v-if="htmlResult.hasHTMLData">
              同步成功：新增 {{ htmlResult.importedWords }} 个单词，合并 {{ htmlResult.importedProgress }} 条进度
            </span>
            <span v-else>未检测到网页版数据，请先在同一浏览器中打开 index.html 并学习一些单词</span>
          </template>
        </el-alert>
      </div>
    </div>

    <el-divider />

    <!-- 导出进度文件 -->
    <div class="sync-section">
      <div class="sync-desc">导出当前学习进度为JSON文件，可在其他设备或Vue版中导入恢复。</div>
      <el-button type="primary" @click="handleExport" :icon="Download" long>
        导出进度文件
      </el-button>
    </div>

    <el-divider />

    <!-- 导入进度文件 -->
    <div class="sync-section">
      <div class="sync-desc">导入从网页版或其他设备导出的进度文件，将合并单词列表并覆盖进度。</div>
      <el-upload
        ref="uploadRef"
        :auto-upload="false"
        :show-file-list="false"
        accept=".json"
        :on-change="handleFileChange"
      >
        <el-button type="success" :icon="Upload" long>
          导入进度文件
        </el-button>
      </el-upload>
    </div>

    <div v-if="importResult" class="import-result">
      <el-alert type="success" :closable="false" show-icon>
        <template #title>
          导入成功：新增 {{ importResult.importedWords }} 个单词，合并 {{ importResult.importedProgress }} 条进度
        </template>
      </el-alert>
    </div>

    <div v-if="importError" class="import-result">
      <el-alert type="error" :closable="false" show-icon>
        <template #title>{{ importError }}</template>
      </el-alert>
    </div>

    <template #footer>
      <el-button @click="visible = false">关闭</el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref } from 'vue'
import { Download, Upload } from '@element-plus/icons-vue'
import { useWordStore } from '../stores/wordStore.js'

const visible = defineModel()
const store = useWordStore()
const uploadRef = ref(null)
const importResult = ref(null)
const importError = ref(null)
const htmlResult = ref(null)

function handleExport() {
  const json = store.exportData()
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `cet4_progress_${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  URL.revokeObjectURL(url)
}

function handleFileChange(file) {
  importResult.value = null
  importError.value = null

  const reader = new FileReader()
  reader.onload = (e) => {
    try {
      const result = store.importData(e.target.result)
      importResult.value = result
    } catch (err) {
      importError.value = '文件格式错误：' + (err.message || '无法解析')
    }
  }
  reader.onerror = () => {
    importError.value = '文件读取失败'
  }
  reader.readAsText(file.raw)
}

function handleSyncHTML() {
  htmlResult.value = null
  try {
    htmlResult.value = store.syncFromHTML()
  } catch (err) {
    htmlResult.value = { hasHTMLData: false, importedWords: 0, importedProgress: 0 }
  }
}
</script>

<style scoped>
.sync-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.sync-desc {
  font-size: 13px;
  color: var(--text2);
  line-height: 1.6;
}
.import-result {
  margin-top: 12px;
}
:deep(.el-upload) {
  width: 100%;
}
:deep(.el-button--long, .el-upload .el-button) {
  width: 100%;
}
</style>
