<template>
  <!-- 右侧触发按钮 -->
  <button class="dict-trigger" @click="open" title="查词典">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
      <polyline points="15 18 9 12 15 6"/>
    </svg>
  </button>

  <!-- 遮罩 -->
  <Transition name="fade">
    <div v-if="visible" class="dict-overlay" @click="close"></div>
  </Transition>

  <!-- 右侧抽屉 -->
  <Transition name="slide-right">
    <div v-if="visible" class="dict-drawer">
      <div class="dict-header">
        <div class="dict-header-left">
          <button class="nav-btn" :disabled="!canGoBack" @click="goBack" title="上一个查询">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
          </button>
          <button class="nav-btn" :disabled="!canGoForward" @click="goForward" title="下一个查询">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
          </button>
          <span class="dict-title">词典查询</span>
        </div>
        <button class="dict-close" @click="close">&times;</button>
      </div>

      <div class="dict-search">
        <div class="dict-search-inner">
          <input
            ref="searchInput"
            v-model="query"
            class="dict-input"
            :placeholder="searchCategory === 'all' ? '输入英文单词...' : searchCategory === 'root' ? '输入词根，如 port, dict...' : searchCategory === 'prefix' ? '输入前缀，如 un-, dis-...' : '输入后缀，如 -tion, -able...'"
            @keydown="onSearchKeydown"
            @input="onSearchInput"
            @focus="onSearchInput"
            @blur="onInputBlur"
            autocomplete="off"
            spellcheck="false"
          />
          <!-- 联想下拉 -->
          <div v-if="suggestions.length && showSuggest" class="dict-suggest">
            <div
              v-for="(s, i) in suggestions"
              :key="s.word + i"
              class="dict-suggest-item"
              :class="{ active: suggestIdx === i }"
              @mousedown.prevent="selectSuggestion(s)"
              @mouseenter="suggestIdx = i"
            >
              <span class="suggest-word" v-html="highlightMatch(s.word)"></span>
              <span class="suggest-meaning">{{ s.meaning }}</span>
            </div>
          </div>
        </div>
        <button class="dict-go" @click="lookup" :disabled="loading">
          {{ loading ? '...' : '查询' }}
        </button>
      </div>

      <!-- 搜索类别标签 -->
      <div class="dict-category-bar">
        <button
          v-for="opt in categoryOptions"
          :key="opt.key"
          :class="['dict-cat-btn', { active: searchCategory === opt.key }]"
          @click="switchCategory(opt.key)"
        >{{ opt.label }}</button>
      </div>

      <!-- 结果区 -->
      <div class="dict-body">
        <!-- 词根词缀搜索结果（非"全部"类别时显示） -->
        <template v-if="morphResults">
          <div class="dict-section">
            <div class="dict-section-title">
              {{ searchCategory === 'root' ? '词根' : searchCategory === 'prefix' ? '前缀' : '后缀' }}搜索结果
              <span class="morph-count">（{{ morphResults.length }} 个单词）</span>
            </div>
            <div v-if="!morphResults.length" class="dict-empty" style="padding:20px 0">未找到匹配的单词</div>
            <div v-for="(mr, i) in morphResults" :key="i" class="morph-result-item" @click="quickLookup(mr.word)">
              <div class="morph-word">{{ mr.word }}</div>
              <div class="morph-meaning">{{ mr.meaning }}</div>
              <div class="morph-tags">
                <span v-for="(m, j) in mr.morphs" :key="j" :class="['morph-tag', 'morph-type-' + m.type]">
                  <span class="morph-form">{{ m.form }}</span>
                  <span v-if="m.cnMeaning" class="morph-cn">{{ m.cnMeaning }}</span>
                </span>
              </div>
            </div>
          </div>
        </template>

        <!-- 加载中 -->
        <div v-else-if="loading" class="dict-loading">
          <span class="spinner"></span> 查询中...
        </div>

        <!-- 无结果 -->
        <div v-else-if="searched && !result" class="dict-empty">
          未找到该单词
        </div>

        <!-- 查询结果 -->
        <template v-else-if="result">
          <div class="dict-word-row">
            <span class="dict-word">{{ result.word }}</span>
            <span :class="['dict-source-tag', result.source]">{{ result.source === 'local' ? '单词本' : '在线' }}</span>
            <!-- 英文单词：美英发音 -->
            <template v-if="!result.isChinese">
              <div class="dict-speak-group">
                <button class="dict-speak-btn" :class="{ speaking: playing }" @click="playWord(result.word, 'american')" title="美式发音">US</button>
                <button class="dict-speak-btn" :class="{ speaking: playing }" @click="playWord(result.word, 'british')" title="英式发音">UK</button>
              </div>
            </template>
            <!-- 中文词：中文发音 -->
            <template v-else>
              <button class="dict-speak-btn zh-speak" :class="{ speaking: playing }" @click="playChinese(result.word)" title="中文发音">中文发音</button>
            </template>
          </div>

          <!-- 音标（英文） -->
          <div v-if="!result.isChinese && (result.usPhonetic || result.ukPhonetic)" class="dict-phonetics">
            <span v-if="result.usPhonetic" class="dict-ph">US {{ result.usPhonetic }}</span>
            <span v-if="result.ukPhonetic" class="dict-ph">UK {{ result.ukPhonetic }}</span>
          </div>

          <!-- 拼音（中文） -->
          <div v-if="result.isChinese && result.pinyin" class="dict-phonetics">
            <span class="dict-ph">{{ result.pinyin }}</span>
          </div>

          <!-- 中文查询：英文对应词（可点击跳转） -->
          <div v-if="result.isChinese && result.engWords && result.engWords.length" class="dict-section">
            <div class="dict-section-title">对应英文</div>
            <div class="dict-tags">
              <span v-for="(ew, i) in result.engWords" :key="i" class="dict-tag eng-word-tag" @click="quickLookup(ew)">{{ ew }}</span>
            </div>
          </div>

          <!-- 词源演变（branches + summary） -->
          <div v-if="!result.isChinese && (result.branches?.length || etySummaryCN || result.summaryEN)" class="dict-section">
            <div class="dict-section-title">词源演变</div>
            <!-- 语言演变路径 -->
            <div v-if="result.branches?.length" class="dict-ety-branches">
              <template v-for="(b, i) in result.branches" :key="i">
                <span class="dict-ety-branch">
                  <span class="dict-ety-lang">{{ b.langCN || b.lang }}</span>
                  <span v-if="b.form" class="dict-ety-form">{{ b.form }}</span>
                  <span v-if="b.form && branchMeaning(b.form)" class="dict-ety-morph-cn">{{ branchMeaning(b.form) }}</span>
                </span>
                <span v-if="i < result.branches.length - 1" class="dict-ety-arrow">→</span>
              </template>
            </div>
            <!-- 中文摘要（在线翻译 + morph括号标注） -->
            <div v-if="etySummaryCN" class="dict-ety-summary-cn">{{ etySummaryCN }}</div>
            <!-- 英文原文（折叠） -->
            <details v-if="result.summaryEN" class="dict-ety-detail">
              <summary class="dict-ety-toggle">英文原文</summary>
              <div class="dict-ety-summary-en">{{ result.summaryEN }}</div>
            </details>
          </div>

          <!-- 词根词缀拆解（morphology） -->
          <div v-if="!result.isChinese && result.morphology?.length" class="dict-section">
            <div class="dict-section-title">词根词缀</div>
            <div class="dict-morph-tags">
              <span v-for="(m, i) in result.morphology" :key="i" :class="['dict-morph-tag', 'dict-morph-' + m.type]">
                <span class="dict-morph-form">{{ m.form }}</span>
                <span v-if="m.cnMeaning" class="dict-morph-cn">{{ m.cnMeaning }}</span>
                <span v-else-if="m.meaning" class="dict-morph-cn">{{ m.meaning }}</span>
              </span>
            </div>
          </div>

          <!-- 本地词根词缀（纯文本回退） -->
          <div v-if="!result.isChinese && result.etymology && !result.morphology?.length" class="dict-section">
            <div class="dict-section-title">词根词缀</div>
            <div class="dict-exp dict-ety">{{ result.etymology }}</div>
          </div>

          <!-- 详细说明（本地英文单词） -->
          <div v-if="!result.isChinese && result.detail" class="dict-section">
            <div class="dict-section-title">详细说明</div>
            <div class="dict-exp">{{ result.detail }}</div>
          </div>

          <!-- 基本释义（四级常考意思） -->
          <div v-if="result.basicMeaning" class="dict-section">
            <div class="dict-section-title">基本释义</div>
            <div class="dict-exp dict-basic-meaning">{{ result.basicMeaning }}</div>
          </div>

          <!-- 详细释义（按词性合并所有中文意思） -->
          <div v-if="result.detailMeanings && result.detailMeanings.length" class="dict-section">
            <div class="dict-section-title">详细释义</div>
            <div v-for="(dm, i) in result.detailMeanings" :key="i" class="dict-pos-group">
              <span class="dict-pos">{{ dm.pos }}</span>
              <span class="dict-detail-trans">{{ dm.trans }}</span>
            </div>
          </div>

          <!-- 近义词 -->
          <div v-if="result.synonyms && result.synonyms.length" class="dict-section">
            <div class="dict-section-title">近义词</div>
            <div class="dict-tags">
              <span v-for="(s, i) in result.synonyms" :key="i" class="dict-tag" @click="quickLookup(s)">{{ s }}</span>
            </div>
          </div>

          <!-- 相关词 -->
          <div v-if="result.related && result.related.length" class="dict-section">
            <div class="dict-section-title">相关词</div>
            <div v-for="(r, i) in result.related" :key="i" class="dict-exp dict-related" @click="quickLookup(r.split(' ')[0])">{{ r }}</div>
          </div>

          <!-- 例句 -->
          <div v-if="result.examples && result.examples.length" class="dict-section">
            <div class="dict-section-title">例句</div>
            <div v-for="(ex, i) in result.examples" :key="i" class="dict-example-item">
              <div class="dict-example-en">{{ ex.en }}</div>
              <div v-if="ex.zh" class="dict-example-zh">{{ ex.zh }}</div>
            </div>
          </div>

          <!-- 单词本状态提示（仅英文查询） -->
          <div v-if="!result.isChinese" class="dict-bookmark">
            <template v-if="inWordbook">
              <span class="in-book">&#10003; 已在单词本</span>
              <span :class="['book-status', 'tag-' + bookStatus]">{{ bookStatusLabel }}</span>
            </template>
            <button v-else class="add-book-btn" @click="addToWordbook">+ 加入单词本</button>
          </div>
        </template>

        <!-- 初始状态 -->
        <div v-else class="dict-empty">
          输入单词后按回车查询
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { ref, computed, nextTick, watch } from 'vue'
import { useWordStore } from '../stores/wordStore'
import { pronounce, pronounceChinese, ensurePhonetics, isChinese } from '../utils/pronunciation'
import { getEtymology } from '../utils/etymology'
import etymologyData from '../data/etymology.json'

const store = useWordStore()
const visible = ref(false)
const query = ref('')
const loading = ref(false)
const searched = ref(false)
const result = ref(null)
const playing = ref(false)
const searchInput = ref(null)
const etySummaryCN = ref('')   // 在线翻译后的词源中文摘要

// 根据 branch form 精确查找 morphology 中对应的中文含义
function branchMeaning(form) {
  if (!result.value?.morphology?.length || !form) return ''
  const f = form.toLowerCase().replace(/^[-]+/, '').replace(/[-]+$/, '')
  for (const m of result.value.morphology) {
    const mf = (m.form || '').toLowerCase().replace(/^[-]+/, '').replace(/[-]+$/, '')
    if (mf && mf === f) {
      return m.cnMeaning || m.meaning || ''
    }
  }
  return ''
}

// 联想相关状态
const suggestions = ref([])        // [{word, meaning, source}]
const showSuggest = ref(false)     // 是否显示下拉
const suggestIdx = ref(-1)         // 当前高亮索引
let suggestTimer = null            // 防抖定时器

// 搜索类别
const searchCategory = ref('all')  // all / root / prefix / suffix
const categoryOptions = [
  { key: 'all', label: '全部' },
  { key: 'root', label: '词根' },
  { key: 'prefix', label: '前缀' },
  { key: 'suffix', label: '后缀' },
]

// 词根词缀搜索结果
const morphResults = ref(null)     // null = 未搜索, [] = 无结果, [{word, meaning, morphs}]

// 切换搜索类别
function switchCategory(key) {
  searchCategory.value = key
  morphResults.value = null
  // 如果已有输入，自动触发对应搜索
  const q = query.value.trim()
  if (q && key !== 'all') {
    lookupMorph(q)
  } else if (q && key === 'all') {
    // 切回全部时清空词根词缀结果，触发普通联想
    onSearchInput()
  }
}

// 词根/前缀/后缀搜索
function lookupMorph(q) {
  const type = searchCategory.value
  if (type === 'all' || !q) { morphResults.value = null; return }

  const ql = q.toLowerCase().replace(/^[-]+/, '').replace(/[-]+$/, '')
  if (!ql) { morphResults.value = []; return }

  const results = []
  for (const [word, data] of Object.entries(etymologyData)) {
    if (!data.morphology) continue
    for (const m of data.morphology) {
      if (m.type !== type) continue
      const form = (m.form || '').toLowerCase().replace(/^[-]+/, '').replace(/[-]+$/, '')
      // 支持前缀匹配和包含匹配
      if (form === ql || form.startsWith(ql) || form.includes(ql)) {
        // 从本地词库获取释义
        const localWord = store.words.find(w => w.word.toLowerCase() === word.toLowerCase())
        results.push({
          word,
          meaning: localWord?.meaning || data.summaryCN?.substring(0, 60) || '',
          morphs: data.morphology.map(item => ({
            form: item.form,
            type: item.type,
            meaning: item.meaning || '',
            cnMeaning: item.cnMeaning || ''
          })),
          // 标记是否为精确匹配
          exact: form === ql
        })
        break // 每个单词只取一次
      }
    }
  }

  // 精确匹配排前面
  results.sort((a, b) => (b.exact ? 1 : 0) - (a.exact ? 1 : 0))
  morphResults.value = results
  // 清空普通搜索结果
  result.value = null
  searched.value = false
}

// 输入时触发联想
function onSearchInput() {
  suggestIdx.value = -1
  const q = query.value.trim().toLowerCase()
  if (!q) {
    suggestions.value = []
    showSuggest.value = false
    morphResults.value = null
    return
  }

  // 词根/前缀/后缀搜索模式：防抖搜索词根词缀
  if (searchCategory.value !== 'all') {
    suggestions.value = []
    showSuggest.value = false
    clearTimeout(suggestTimer)
    suggestTimer = setTimeout(() => {
      lookupMorph(q)
    }, 300)
    return
  }

  // 中文输入：跳过本地词库，直接走有道联想
  if (isChinese(q)) {
    suggestions.value = []
    showSuggest.value = false
    clearTimeout(suggestTimer)
    suggestTimer = setTimeout(async () => {
      try {
        const data = await jsonp(`https://dict.youdao.com/suggest?num=8&q=${encodeURIComponent(q)}&doctype=json`)
        if (data?.result?.code !== 200 || !data.data?.entries) return
        const entries = data.data.entries.filter(e => e.entry && e.explain)
        const onlineMatches = entries
          .slice(0, 8)
          .map(e => ({ word: e.entry, meaning: e.explain, source: 'online' }))
        if (onlineMatches.length && query.value.trim().toLowerCase() === q) {
          suggestions.value = onlineMatches
          showSuggest.value = true
        }
      } catch {}
    }, 300)
    return
  }

  // 1. 先从本地词库找前缀匹配
  const localMatches = store.words
    .filter(w => w.word.toLowerCase().startsWith(q))
    .slice(0, 8)
    .map(w => ({ word: w.word, meaning: w.meaning, source: 'local' }))

  // 2. 再找包含匹配（前缀匹配不足时补充）
  let combined = localMatches
  if (localMatches.length < 8) {
    const containMatches = store.words
      .filter(w => !w.word.toLowerCase().startsWith(q) && w.word.toLowerCase().includes(q))
      .slice(0, 8 - localMatches.length)
      .map(w => ({ word: w.word, meaning: w.meaning, source: 'local' }))
    combined = [...localMatches, ...containMatches]
  }

  suggestions.value = combined
  showSuggest.value = combined.length > 0

  // 3. 本地不足5条时，防抖请求有道在线联想补充
  if (combined.length < 5) {
    clearTimeout(suggestTimer)
    suggestTimer = setTimeout(async () => {
      try {
        const data = await jsonp(`https://dict.youdao.com/suggest?num=8&q=${encodeURIComponent(q)}&doctype=json`)
        if (data?.result?.code !== 200 || !data.data?.entries) return
        const entries = data.data.entries.filter(e => e.entry && e.explain)
        const onlineMatches = entries
          .filter(e => !combined.some(c => c.word.toLowerCase() === e.entry.toLowerCase()))
          .slice(0, 5)
          .map(e => ({ word: e.entry, meaning: e.explain, source: 'online' }))

        if (onlineMatches.length && query.value.trim().toLowerCase() === q) {
          suggestions.value = [...combined, ...onlineMatches]
          showSuggest.value = true
        }
      } catch {}
    }, 300)
  }
}

// 键盘导航
function onSearchKeydown(e) {
  if (showSuggest.value && suggestions.value.length) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      suggestIdx.value = (suggestIdx.value + 1) % suggestions.value.length
      return
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      suggestIdx.value = suggestIdx.value <= 0 ? suggestions.value.length - 1 : suggestIdx.value - 1
      return
    }
    if (e.key === 'Enter') {
      e.preventDefault()
      if (suggestIdx.value >= 0 && suggestIdx.value < suggestions.value.length) {
        selectSuggestion(suggestions.value[suggestIdx.value])
      } else {
        lookup()
      }
      return
    }
    if (e.key === 'Escape') {
      showSuggest.value = false
      return
    }
  }
  if (e.key === 'Enter') {
    e.preventDefault()
    lookup()
  }
}

// 选择联想词
function selectSuggestion(s) {
  query.value = s.word
  showSuggest.value = false
  suggestions.value = []
  suggestIdx.value = -1
  lookup()
}

// 高亮匹配部分
function highlightMatch(word) {
  const q = query.value.trim().toLowerCase()
  if (!q) return word
  const idx = word.toLowerCase().indexOf(q)
  if (idx === -1) return word
  return word.substring(0, idx) + '<b>' + word.substring(idx, idx + q.length) + '</b>' + word.substring(idx + q.length)
}

// 输入框失焦时关闭下拉
function onInputBlur() {
  setTimeout(() => { showSuggest.value = false }, 150)
}

// 抽屉关闭时清空联想和词根词缀结果
watch(visible, (v) => {
  if (!v) {
    showSuggest.value = false
    suggestions.value = []
    suggestIdx.value = -1
    morphResults.value = null
    searchCategory.value = 'all'
  }
})

// 查询历史
const history = ref([])       // [{word, result}]
const historyIdx = ref(-1)    // 当前指向的历史位置

const canGoBack = computed(() => historyIdx.value > 0)
const canGoForward = computed(() => historyIdx.value < history.value.length - 1)

// 推入查询历史
function pushHistory(word, res) {
  // 如果当前位置不是最新，截断后面的历史
  if (historyIdx.value < history.value.length - 1) {
    history.value = history.value.slice(0, historyIdx.value + 1)
  }
  history.value.push({ word, result: res })
  historyIdx.value = history.value.length - 1
}

// 历史导航
function goBack() {
  if (!canGoBack.value) return
  historyIdx.value--
  const entry = history.value[historyIdx.value]
  query.value = entry.word
  result.value = entry.result
  etySummaryCN.value = entry.result?.summaryCN || ''
  searched.value = true
}
function goForward() {
  if (!canGoForward.value) return
  historyIdx.value++
  const entry = history.value[historyIdx.value]
  query.value = entry.word
  result.value = entry.result
  etySummaryCN.value = entry.result?.summaryCN || ''
  searched.value = true
}

const inWordbook = computed(() => {
  if (!result.value) return false
  return store.words.some(w => w.word.toLowerCase() === result.value.word.toLowerCase())
})

const bookStatus = computed(() => {
  if (!result.value) return ''
  return store.progress[result.value.word.toLowerCase()] || 'new'
})

const bookStatusLabel = computed(() => {
  const map = { new: '未学习', mastered: '掌握', familiar: '熟悉', unknown: '不认识' }
  return map[bookStatus.value] || '未学习'
})

function open() {
  visible.value = true
  nextTick(() => searchInput.value?.focus())
}

function close() {
  visible.value = false
}

function quickLookup(word) {
  // 从词根词缀搜索结果点击时，切回全部模式并查单词详情
  if (searchCategory.value !== 'all') {
    searchCategory.value = 'all'
    morphResults.value = null
  }
  query.value = word
  showSuggest.value = false
  suggestions.value = []
  suggestIdx.value = -1
  lookup()
}

async function lookup() {
  const q = query.value.trim()
  if (!q) return

  // 关闭联想栏
  showSuggest.value = false
  suggestions.value = []
  suggestIdx.value = -1

  // 词根/前缀/后缀搜索模式
  if (searchCategory.value !== 'all') {
    lookupMorph(q)
    return
  }

  loading.value = true
  searched.value = false
  result.value = null
  etySummaryCN.value = ''

  try {
    // ===== 中文查询分支 =====
    if (isChinese(q)) {
      await lookupChinese(q)
      return
    }

    // 优先查本地单词本
    const localWord = store.words.find(
      w => w.word.toLowerCase() === q.toLowerCase()
    )

    if (localWord) {
      // 从 etymology.json 获取结构化词源数据
      const etyData = getEtymology(localWord.word)

      // 本地找到，先显示基本信息
      // basicMeaning: 四级常考意思（来自本地单词本）
      // detailMeanings: 从有道获取按词性合并的完整中文释义
      result.value = {
        word: localWord.word,
        usPhonetic: '',
        ukPhonetic: '',
        basicMeaning: localWord.meaning || '',  // 四级核心意思
        detailMeanings: [],                       // 稍后由enrichLocalWord填充
        meanings: [],
        synonyms: [],
        examples: [],
        related: [],
        source: 'local',
        etymology: localWord.etymology || '',
        detail: localWord.detail || '',
        branches: etyData?.branches || [],
        morphology: etyData?.morphology || [],
        summaryCN: etyData?.summaryCN || '',
        summaryEN: etyData?.summary || '',
      }

      // 后台补充音标 + 在线详细释义（不阻塞显示）
      ensurePhonetics(localWord.word).then(both => {
        if (both && result.value?.word === localWord.word) {
          result.value.usPhonetic = both.usPhonetic || ''
          result.value.ukPhonetic = both.ukPhonetic || ''
        }
      }).catch(() => {})

      // 后台联网补充完整释义、近义词、例句
      enrichLocalWord(localWord.word)

      // 异步翻译词源摘要
      fetchEtySummaryCN(localWord.word)

      searched.value = true
      loading.value = false
      pushHistory(q, result.value)
      return
    }

    // 本地没有 → 联网查询
    // 并发：有道suggest(JSONP)、有道detail(JSONP)、FreeDict(CORS)
    const [suggestRes, detailRes, dictRes] = await Promise.allSettled([
      fetchYoudaoSuggest(q),
      fetchYoudaoDetail(q),
      fetchFreeDict(q)
    ])

    const sg = suggestRes.status === 'fulfilled' ? suggestRes.value : null
    const dt = detailRes.status === 'fulfilled' ? detailRes.value : null
    const fd = dictRes.status === 'fulfilled' ? dictRes.value : null

    if (!sg && !dt && !fd) {
      result.value = null
      searched.value = true
      loading.value = false
      return
    }

    const word = sg?.word || fd?.word || q

    // 合并音标：FreeDict > 有道detail
    const usPhonetic = fd?.usPhonetic || dt?.usPhonetic || ''
    const ukPhonetic = fd?.ukPhonetic || dt?.ukPhonetic || ''

    // 基本释义：四级常考意思（优先本地单词本 > 有道ecTrans首条）
    let basicMeaning = ''
    const localMatch = store.words.find(w => w.word.toLowerCase() === word.toLowerCase())
    if (localMatch?.meaning) {
      basicMeaning = localMatch.meaning
    } else if (dt?.ecTrans?.length) {
      // 取有道第一条释义（通常是最核心的意思）
      basicMeaning = dt.ecTrans[0]
    } else if (sg?.basicExplains?.length) {
      basicMeaning = sg.basicExplains[0]
    }

    // 详细释义：按词性合并所有中文意思
    const detailMeanings = buildDetailMeanings(dt?.ecTransStructured || [], fd?.meanings || [])

    // 相关词（suggest 返回的关联词条）
    const related = sg?.related || []

    // 详细释义数据（保留原始 meanings 供例句提取等使用）
    const meanings = []
    // 追加 FreeDict 英文释义（仅用于例句提取）
    if (fd?.meanings?.length) {
      meanings.push(...fd.meanings)
    }

    // 近义词
    const synonyms = fd?.synonyms || []

    // 例句：有道双语例句 + FreeDict 例句
    const examples = []
    if (dt?.examples?.length) {
      examples.push(...dt.examples.map(e => ({ en: e.en, zh: e.zh })))
    }
    if (fd?.meanings) {
      for (const m of fd.meanings) {
        for (const d of (m.definitions || [])) {
          if (d.example) {
            examples.push({ en: d.example, zh: '' })
          }
        }
      }
    }

    // 从 etymology.json 获取结构化词源数据
    const etyData = getEtymology(word)

    result.value = {
      word,
      usPhonetic,
      ukPhonetic,
      basicMeaning,
      detailMeanings,
      meanings,
      synonyms,
      examples,
      related,
      source: 'online',
      branches: etyData?.branches || [],
      morphology: etyData?.morphology || [],
      summaryCN: etyData?.summaryCN || '',
      summaryEN: etyData?.summary || '',
    }
  } catch (e) {
    result.value = null
  }

  searched.value = true
  loading.value = false
  if (result.value) {
    pushHistory(q, result.value)
    // 异步翻译词源摘要
    fetchEtySummaryCN(result.value.word)
  }
}

// JSONP 工具函数 —— 绕过 CORS 限制
function jsonp(url, timeout = 8000) {
  return new Promise((resolve, reject) => {
    const cbName = '_dict_jsonp_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8)
    const script = document.createElement('script')
    let timer = null

    function cleanup() {
      clearTimeout(timer)
      delete window[cbName]
      script.remove()
    }

    window[cbName] = (data) => {
      cleanup()
      resolve(data)
    }

    const sep = url.includes('?') ? '&' : '?'
    script.src = `${url}${sep}callback=${cbName}`
    script.onerror = () => { cleanup(); reject(new Error('jsonp error')) }
    document.head.appendChild(script)

    timer = setTimeout(() => { cleanup(); reject(new Error('jsonp timeout')) }, timeout)
  })
}

// 有道 suggest API（JSONP，浏览器可用）
async function fetchYoudaoSuggest(word) {
  try {
    const data = await jsonp(`https://dict.youdao.com/suggest?num=5&q=${encodeURIComponent(word)}&doctype=json`)
    if (!data || data.result?.code !== 200) return null

    const entries = data.data?.entries || []
    const exact = entries.find(e => e.entry && e.entry.toLowerCase() === word.toLowerCase())
    if (!exact || !exact.explain) return null

    return {
      word: exact.entry,
      basicExplains: [exact.explain],
      // 同时取相关词
      related: entries
        .filter(e => e.entry && e.entry.toLowerCase() !== word.toLowerCase())
        .map(e => `${e.entry} ${e.explain}`)
    }
  } catch (e) {
    return null
  }
}

// 有道 jsonapi（JSONP，获取音标、中文释义和例句等详细信息）
async function fetchYoudaoDetail(word) {
  try {
    const data = await jsonp(`https://dict.youdao.com/jsonapi?q=${encodeURIComponent(word)}&le=en`)
    if (!data) return null

    const ec = data.ec || {}
    // ec.word 可能是数组（多词性分对象），需遍历所有元素
    const wordObjs = Array.isArray(ec.word) ? ec.word : (ec.word ? [ec.word] : [])
    
    // 取第一个有音标的对象（通常都在第一个）
    const mainWordObj = wordObjs[0] || {}
    const usPhonetic = mainWordObj.usphone ? `/${mainWordObj.usphone}/` : ''
    const ukPhonetic = mainWordObj.ukphone ? `/${mainWordObj.ukphone}/` : ''
    const phone = mainWordObj.phone ? `/${mainWordObj.phone}/` : ''

    // 提取所有 ec.word[*].trans 中的完整中文释义（简明）
    const ecTrans = []
    const ecTransStructured = []
    for (const wObj of wordObjs) {
      const transList = wObj.trans || []
      for (const t of transList) {
        const pos = t.pos || ''
        const tran = t.tran || ''
        if (tran) {
          // 去重：避免同一 pos+tran 重复出现
          const key = `${pos}|${tran}`
          if (!ecTransStructured.some(s => `${s.pos}|${s.tran}` === key)) {
            ecTrans.push(pos ? `${pos} ${tran}` : tran)
            ecTransStructured.push({ pos, tran })
          }
        }
      }
    }

    // 双语例句
    const examples = []
    if (data.blng_sents_part && data.blng_sents_part['sentence-pair']) {
      for (const sp of data.blng_sents_part['sentence-pair']) {
        if (sp['sentence-eng'] && sp['sentence-translation']) {
          examples.push({
            en: sp['sentence-eng'].replace(/<[^>]+>/g, ''),
            zh: sp['sentence-translation']
          })
        }
      }
    }

    // web_trans 补充翻译
    const webExplains = []
    if (data.web_trans) {
      const wtList = data.web_trans['web-translation'] || []
      for (const wt of wtList) {
        if (wt.key && wt.key.toLowerCase() === word.toLowerCase() && wt.trans) {
          for (const tr of wt.trans) {
            if (tr.value) webExplains.push(tr.value)
          }
          break
        }
      }
    }

    return {
      usPhonetic: usPhonetic || phone,
      ukPhonetic: ukPhonetic || phone,
      ecTrans,
      ecTransStructured,
      examples,
      webExplains
    }
  } catch (e) {
    return null
  }
}

// Free Dictionary API
async function fetchFreeDict(word) {
  try {
    const resp = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`)
    if (!resp.ok) return null
    const data = await resp.json()
    if (!Array.isArray(data) || data.length === 0) return null

    const entry = data[0]
    const phonetics = entry.phonetics || []
    let usPhonetic = '', ukPhonetic = ''

    for (const p of phonetics) {
      const text = p.text || ''
      const audio = p.audio || ''
      if (audio && (audio.includes('-us.') || audio.includes('_us.'))) {
        if (text) usPhonetic = text
      }
      if (audio && (audio.includes('-uk.') || audio.includes('_uk.'))) {
        if (text) ukPhonetic = text
      }
      if (text && !usPhonetic) usPhonetic = text
      if (text && !ukPhonetic) ukPhonetic = text
    }
    if (!usPhonetic && entry.phonetic) usPhonetic = entry.phonetic
    if (!ukPhonetic && entry.phonetic) ukPhonetic = entry.phonetic

    const meanings = []
    const synonyms = []
    if (entry.meanings) {
      for (const m of entry.meanings) {
        const defs = (m.definitions || []).map(d => ({
          definition: d.definition || '',
          example: d.example || ''
        }))
        meanings.push({
          partOfSpeech: m.partOfSpeech || '',
          definitions: defs
        })
        if (m.synonyms) synonyms.push(...m.synonyms)
      }
    }

    return {
      word: entry.word || word,
      usPhonetic,
      ukPhonetic,
      meanings,
      synonyms
    }
  } catch (e) {
    return null
  }
}

// 构建详细释义：按词性合并所有中文意思
// ecTransStructured: [{pos, tran}] from 有道 ec.word.trans
// fdMeanings: FreeDict meanings array
function buildDetailMeanings(ecTransStructured, fdMeanings) {
  const posMap = new Map() // pos => [trans1, trans2, ...]
  
  // 1. 从有道中文结构化释义提取
  for (const s of ecTransStructured) {
    if (!s.tran) continue
    const pos = s.pos || ''
    if (!posMap.has(pos)) posMap.set(pos, [])
    // tran 可能含顿号/分号分隔的多个意思，直接加入
    posMap.get(pos).push(s.tran)
  }
  
  // 2. 从 FreeDict 英文释义补充（如果中文释义不够）
  if (fdMeanings?.length && posMap.size === 0) {
    for (const m of fdMeanings) {
      const pos = m.partOfSpeech || ''
      if (!posMap.has(pos)) posMap.set(pos, [])
      const defs = (m.definitions || []).map(d => d.definition).filter(Boolean)
      if (defs.length) {
        posMap.get(pos).push(defs.join('；'))
      }
    }
  }
  
  // 3. 合并同词性下的所有意思
  const result = []
  for (const [pos, trans] of posMap) {
    // 把所有翻译合并，用分号连接不同来源的翻译
    const allTrans = trans.join('；')
    result.push({ pos: pos || '释义', trans: allTrans })
  }
  return result
}

// 发音
function playWord(word, accent) {
  if (playing.value) return
  playing.value = true
  pronounce(word, accent, (p) => {
    if (!p) playing.value = false
  }).catch(() => {
    playing.value = false
  })
}

// 中文发音
function playChinese(text) {
  if (playing.value) return
  pronounceChinese(text, (p) => {
    playing.value = p
  })
}

// ===== 中文查词 =====
async function lookupChinese(q) {
  try {
    // 并发请求：有道 suggest（汉英）+ 有道 jsonapi（le=ch）
    const [suggestRes, detailRes] = await Promise.allSettled([
      fetchYoudaoSuggest(q),
      fetchChineseDetail(q)
    ])

    const sg = suggestRes.status === 'fulfilled' ? suggestRes.value : null
    const ch = detailRes.status === 'fulfilled' ? detailRes.value : null

    if (!sg && !ch) {
      result.value = null
      searched.value = true
      loading.value = false
      return
    }

    const basicExplains = []
    const engWords = []

    // 从有道 suggest 中提取英文对应词
    if (sg?.basicExplains?.length) {
      basicExplains.push(...sg.basicExplains)
    }
    if (sg?.related?.length) {
      for (const r of sg.related) {
        const ew = r.split(' ')[0]
        if (ew && /^[a-zA-Z]+$/.test(ew)) {
          engWords.push(ew)
        }
      }
    }

    // 从有道中文词典提取拼音和释义
    if (ch) {
      if (ch.basicExplains?.length) {
        for (const b of ch.basicExplains) {
          if (!basicExplains.includes(b)) basicExplains.push(b)
        }
      }
      if (ch.engWords?.length) {
        for (const ew of ch.engWords) {
          if (!engWords.includes(ew)) engWords.push(ew)
        }
      }
    }

    // 中文查询的详细释义
    const chDetailMeanings = []
    if (ch?.meanings?.length) {
      for (const m of ch.meanings) {
        if (m.partOfSpeech || (m.definitions?.length && m.definitions[0]?.definition)) {
          chDetailMeanings.push({
            pos: m.partOfSpeech || '释义',
            trans: (m.definitions || []).map(d => d.definition).filter(Boolean).join('；')
          })
        }
      }
    }

    result.value = {
      word: q,
      isChinese: true,
      pinyin: ch?.pinyin || '',
      usPhonetic: '',
      ukPhonetic: '',
      basicMeaning: basicExplains[0] || '',
      detailMeanings: chDetailMeanings,
      meanings: ch?.meanings || [],
      synonyms: [],
      examples: ch?.examples || [],
      related: sg?.related || [],
      engWords,
      source: 'online',
    }

    pushHistory(q, result.value)
  } catch (e) {
    result.value = null
  }

  searched.value = true
  loading.value = false
}

// 有道中文词典查询（le=ch）
async function fetchChineseDetail(word) {
  try {
    const data = await jsonp(`https://dict.youdao.com/jsonapi?q=${encodeURIComponent(word)}&le=ch`)
    if (!data) return null

    const result = { pinyin: '', basicExplains: [], engWords: [], meanings: [], examples: [] }

    // 从 ec 字段提取拼音和释义
    const ec = data.ec || {}
    let wordObj = ec.word || {}
    if (Array.isArray(wordObj)) wordObj = wordObj[0] || {}

    // 拼音
    if (wordObj.phone) result.pinyin = wordObj.phone
    else if (wordObj.ukphone) result.pinyin = wordObj.ukphone
    else if (wordObj.usphone) result.pinyin = wordObj.usphone

    // 中文释义来自 trans
    const transList = wordObj.trans || []
    for (const t of transList) {
      const pos = t.pos || ''
      const tran = t.tran || ''
      if (tran) {
        result.basicExplains.push(pos ? `${pos} ${tran}` : tran)
        result.meanings.push({
          partOfSpeech: pos,
          definitions: [{ definition: tran, example: '' }]
        })
      }
    }

    // 从 web_trans 获取更多翻译
    if (data.web_trans) {
      const wtList = data.web_trans['web-translation'] || []
      for (const wt of wtList) {
        if (wt.key && wt.key.toLowerCase() === word.toLowerCase() && wt.trans) {
          for (const tr of wt.trans) {
            if (tr.value && !result.basicExplains.includes(tr.value)) {
              result.basicExplains.push(tr.value)
            }
          }
          break
        }
      }
    }

    // 提取英文对应词
    if (data.ce) {
      const ce = data.ce
      const ceWord = ce.word || {}
      if (Array.isArray(ceWord)) {
        for (const w of ceWord) {
          if (w.returnPhrase) {
            const eng = w.returnPhrase.replace(/<[^>]+>/g, '').trim()
            if (eng && /^[a-zA-Z\s]+$/.test(eng) && !result.engWords.includes(eng)) {
              result.engWords.push(eng)
            }
          }
        }
      } else if (ceWord.returnPhrase) {
        const eng = ceWord.returnPhrase.replace(/<[^>]+>/g, '').trim()
        if (eng && /^[a-zA-Z\s]+$/.test(eng)) {
          result.engWords.push(eng)
        }
      }
    }

    // 双语例句
    if (data.blng_sents_part && data.blng_sents_part['sentence-pair']) {
      for (const sp of data.blng_sents_part['sentence-pair']) {
        if (sp['sentence-eng'] && sp['sentence-translation']) {
          result.examples.push({
            en: sp['sentence-eng'].replace(/<[^>]+>/g, ''),
            zh: sp['sentence-translation']
          })
        }
      }
    }

    return result
  } catch (e) {
    return null
  }
}

// 通过有道翻译API获取更通顺的中文翻译
// 核心思路：翻译前用占位符保护 morph 英文词，翻译后还原为"英文（中文）"格式
async function translateSummaryToCN(text, morphs) {
  if (!text) return ''
  try {
    // 按 morph form 长度降序，避免短词先替换导致长词被截断
    const sorted = [...morphs].sort((a, b) => b.form.length - a.form.length)
    const placeholders = []  // [{placeholder, replacement}]

    let protected_text = text
    for (const m of sorted) {
      if (!m.form || (!m.cnMeaning && !m.meaning)) continue
      const meaning = m.cnMeaning || m.meaning
      const escaped = m.form.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      // 匹配英文中的 form（词边界内）
      const regex = new RegExp(escaped, 'g')
      const tag = `__MORPH${placeholders.length}__`
      const replacement = `${m.form}（${meaning}）`
      placeholders.push({ tag, replacement })
      protected_text = protected_text.replace(regex, tag)
    }

    // 截断过长文本
    const trimmed = protected_text.length > 500
      ? protected_text.substring(0, 500) + '...'
      : protected_text

    const data = await jsonp(
      `https://fanyi.youdao.com/translate?doctype=json&type=EN2ZH_CN&i=${encodeURIComponent(trimmed)}`
    )
    if (!data?.translateResult) return ''

    const parts = []
    for (const row of data.translateResult) {
      if (Array.isArray(row)) {
        for (const seg of row) {
          if (seg?.tgt) parts.push(seg.tgt)
        }
      }
    }
    let translated = parts.join('')

    // 还原占位符为 "英文（中文）" 格式
    for (const { tag, replacement } of placeholders) {
      // 占位符可能被翻译引擎拆开或改变，做模糊还原
      const tagEsc = tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      // 精确还原
      translated = translated.replace(new RegExp(tagEsc, 'g'), replacement)
      // 有时翻译器会在占位符之间插入空格，如 __ MORPH0 __
      const looseTag = tag.replace(/__/g, '__\\s*').replace(/MORPH/, 'MORPH\\s*')
      translated = translated.replace(new RegExp(looseTag, 'g'), replacement)
    }

    return translated
  } catch {
    return ''
  }
}

// 异步翻译词源摘要
async function fetchEtySummaryCN(word) {
  const etyData = getEtymology(word)
  if (!etyData?.summary) { etySummaryCN.value = ''; return }

  const morphs = (etyData.morphology || []).filter(m => m.form && (m.cnMeaning || m.meaning))

  // 先用预翻译的做兜底显示
  etySummaryCN.value = etyData.summaryCN || ''

  // 在线翻译（保护 morph 词）
  const onlineCN = await translateSummaryToCN(etyData.summary, morphs)
  if (onlineCN && result.value?.word?.toLowerCase() === word.toLowerCase()) {
    etySummaryCN.value = onlineCN
    result.value.summaryCN = onlineCN
    const histEntry = history.value[historyIdx.value]
    if (histEntry?.result) histEntry.result.summaryCN = onlineCN
  }
}

// 加入单词本
function addToWordbook() {
  if (!result.value) return
  const r = result.value
  const meaning = r.basicMeaning || r.word
  store.importWords([{ word: r.word, meaning }])
}

// 为本地单词联网补充完整释义
async function enrichLocalWord(word) {
  try {
    const [dtRes, fdRes] = await Promise.allSettled([
      fetchYoudaoDetail(word),
      fetchFreeDict(word)
    ])
    const dt = dtRes.status === 'fulfilled' ? dtRes.value : null
    const fd = fdRes.status === 'fulfilled' ? fdRes.value : null
    if (!dt && !fd) return

    // 确保还是当前单词
    if (result.value?.word?.toLowerCase() !== word.toLowerCase()) return

    // 补充详细释义：有道中文释义在前，按词性合并
    const ecTransStructured = dt?.ecTransStructured || []
    const fdMeanings = fd?.meanings || []
    const detailMeanings = buildDetailMeanings(ecTransStructured, fdMeanings)
    if (detailMeanings.length) {
      result.value.detailMeanings = detailMeanings
    }

    // 补充基本释义（如果本地没有的话）
    if (!result.value.basicMeaning && dt?.ecTrans?.length) {
      result.value.basicMeaning = dt.ecTrans[0]
    }

    // 补充近义词
    if (fd?.synonyms?.length) {
      result.value.synonyms = fd.synonyms
    }

    // 补充例句
    const examples = []
    if (dt?.examples?.length) {
      examples.push(...dt.examples.map(e => ({ en: e.en, zh: e.zh })))
    }
    if (fd?.meanings) {
      for (const m of fd.meanings) {
        for (const d of (m.definitions || [])) {
          if (d.example) examples.push({ en: d.example, zh: '' })
        }
      }
    }
    if (examples.length) {
      result.value.examples = examples
    }
  } catch {}
}
</script>

<style scoped>
/* 触发按钮 - 右侧固定 */
.dict-trigger {
  position: fixed;
  right: 0;
  top: 50%;
  transform: translateY(-50%);
  width: 32px;
  height: 56px;
  background: var(--card);
  border: 1px solid var(--border);
  border-right: none;
  border-radius: 10px 0 0 10px;
  color: var(--text2);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all .2s;
  z-index: 300;
}
.dict-trigger:hover {
  background: var(--blue);
  color: #fff;
  border-color: var(--blue);
  width: 36px;
}

/* 遮罩 */
.dict-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,.45);
  z-index: 299;
}

/* 右侧抽屉 */
.dict-drawer {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  width: 380px;
  max-width: 90vw;
  background: var(--card);
  border-left: 1px solid var(--border);
  z-index: 301;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.dict-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border-bottom: 1px solid var(--border);
}
.dict-header-left {
  display: flex;
  align-items: center;
  gap: 4px;
}
.nav-btn {
  width: 30px; height: 30px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--card2);
  color: var(--text2);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all .2s;
}
.nav-btn:hover:not(:disabled) {
  color: var(--blue);
  border-color: var(--blue);
  background: rgba(59,130,246,.08);
}
.nav-btn:disabled {
  opacity: .3;
  cursor: not-allowed;
}
.dict-title {
  font-size: 17px;
  font-weight: 700;
  background: linear-gradient(135deg, var(--blue), var(--purple));
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}
.dict-close {
  width: 32px; height: 32px;
  border: none; background: transparent;
  color: var(--text2); font-size: 22px;
  cursor: pointer; border-radius: 8px;
  display: flex; align-items: center; justify-content: center;
}
.dict-close:hover { background: var(--card2); color: var(--text) }

/* 搜索区 */
.dict-search {
  display: flex;
  gap: 8px;
  padding: 14px 16px 10px;
  position: relative;
}
.dict-search-inner {
  flex: 1;
  position: relative;
}
.dict-input {
  width: 100%;
  padding: 10px 14px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: var(--bg);
  color: var(--text);
  font-size: 15px;
  outline: none;
  transition: border-color .2s;
}
.dict-input:focus { border-color: var(--blue) }
.dict-input::placeholder { color: var(--text2) }

/* 联想下拉 */
.dict-suggest {
  position: absolute;
  top: 100%;
  left: 0;
  right: 0;
  margin-top: 4px;
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: 10px;
  box-shadow: 0 8px 24px rgba(0,0,0,.3);
  max-height: 280px;
  overflow-y: auto;
  z-index: 10;
}
.dict-suggest-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 14px;
  cursor: pointer;
  transition: background .15s;
  font-size: 14px;
}
.dict-suggest-item:first-child { border-radius: 10px 10px 0 0 }
.dict-suggest-item:last-child { border-radius: 0 0 10px 10px }
.dict-suggest-item.active,
.dict-suggest-item:hover {
  background: rgba(59,130,246,.1);
}
.suggest-word {
  font-weight: 600;
  color: var(--text);
  flex-shrink: 0;
}
.suggest-word :deep(b) {
  color: var(--blue);
}
.suggest-meaning {
  color: var(--text2);
  font-size: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dict-go {
  padding: 0 18px;
  border-radius: 12px;
  border: 1px solid var(--blue);
  background: var(--blue);
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all .2s;
}
.dict-go:hover { opacity: .85 }
.dict-go:disabled { opacity: .5; cursor: not-allowed }

/* 内容区 */
.dict-body {
  flex: 1;
  overflow-y: auto;
  padding: 12px 16px 20px;
}

.dict-loading {
  text-align: center;
  color: var(--text2);
  padding: 40px 0;
  font-size: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}
.spinner {
  width: 16px; height: 16px;
  border: 2px solid var(--border);
  border-top-color: var(--blue);
  border-radius: 50%;
  animation: spin .7s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg) } }

.dict-empty {
  text-align: center;
  color: var(--text2);
  font-size: 14px;
  padding: 48px 0;
}

/* 单词行 */
.dict-word-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 6px;
}
.dict-word {
  font-size: 28px;
  font-weight: 700;
  letter-spacing: 0.5px;
}
.dict-source-tag {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 6px;
  font-weight: 600;
  letter-spacing: 0.3px;
}
.dict-source-tag.local {
  background: rgba(34,197,94,.15);
  color: var(--green);
}
.dict-source-tag.online {
  background: rgba(59,130,246,.15);
  color: var(--blue);
}
.dict-speak-group {
  display: flex;
  gap: 4px;
}
.dict-speak-btn {
  padding: 4px 10px;
  border-radius: 14px;
  border: 1px solid var(--border);
  background: var(--card2);
  color: var(--text2);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.5px;
  cursor: pointer;
  transition: all .2s;
}
.dict-speak-btn:hover {
  background: rgba(59,130,246,.15);
  color: var(--blue);
  border-color: var(--blue);
}
.dict-speak-btn.speaking {
  animation: pulse .8s ease infinite;
  color: var(--blue);
  border-color: var(--blue);
}
@keyframes pulse {
  0%,100% { box-shadow: 0 0 0 0 rgba(59,130,246,.4) }
  50% { box-shadow: 0 0 0 6px rgba(59,130,246,0) }
}

/* 音标 */
.dict-phonetics {
  display: flex;
  gap: 16px;
  margin-bottom: 16px;
}
.dict-ph {
  font-size: 14px;
  color: var(--text2);
  font-style: italic;
}

/* 释义区块 */
.dict-section {
  margin-bottom: 16px;
}
.dict-section-title {
  font-size: 13px;
  font-weight: 700;
  color: var(--blue);
  margin-bottom: 8px;
  padding-bottom: 4px;
  border-bottom: 1px solid var(--border);
}

.dict-exp {
  font-size: 14px;
  line-height: 1.7;
  color: var(--text);
  padding: 2px 0;
}
.dict-ety {
  color: var(--purple);
}

/* 词源演变 */
.dict-ety-branches {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 2px;
  margin-bottom: 8px;
}
.dict-ety-branch {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.dict-ety-lang {
  font-size: 11px;
  font-weight: 600;
  color: var(--text2);
  background: var(--card2);
  border: 1px solid var(--border);
  padding: 1px 6px;
  border-radius: 6px;
  white-space: nowrap;
}
.dict-ety-form {
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
  font-style: italic;
}
.dict-ety-morph-cn {
  font-size: 11px;
  color: var(--text2);
  font-weight: 400;
  font-style: normal;
  margin-left: 2px;
}
.dict-ety-arrow {
  color: var(--text2);
  font-size: 12px;
  margin: 0 2px;
  user-select: none;
}

/* 词源摘要 */
.dict-ety-summary-cn {
  font-size: 13px;
  line-height: 1.7;
  color: var(--text);
  padding: 4px 0;
}
.dict-ety-detail {
  margin-top: 6px;
}
.dict-ety-toggle {
  font-size: 12px;
  color: var(--text2);
  cursor: pointer;
  user-select: none;
  outline: none;
  list-style: none;
}
.dict-ety-toggle::-webkit-details-marker { display: none }
.dict-ety-toggle::before {
  content: '▸ ';
}
.dict-ety-detail[open] .dict-ety-toggle::before {
  content: '▾ ';
}
.dict-ety-summary-en {
  font-size: 12px;
  line-height: 1.6;
  color: var(--text2);
  padding: 4px 0;
  max-height: 120px;
  overflow-y: auto;
}

/* 词根词缀拆解标签 */
.dict-morph-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.dict-morph-tag {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 600;
}
.dict-morph-form {
  color: var(--text);
}
.dict-morph-cn {
  color: var(--text2);
  font-weight: 400;
  font-size: 12px;
}
.dict-morph-root {
  background: rgba(168,85,247,.12);
  border: 1px solid rgba(168,85,247,.25);
}
.dict-morph-root .dict-morph-form { color: var(--purple) }
.dict-morph-prefix {
  background: rgba(59,130,246,.12);
  border: 1px solid rgba(59,130,246,.25);
}
.dict-morph-prefix .dict-morph-form { color: var(--blue) }
.dict-morph-suffix {
  background: rgba(34,197,94,.12);
  border: 1px solid rgba(34,197,94,.25);
}
.dict-morph-suffix .dict-morph-form { color: var(--green) }

.dict-related {
  cursor: pointer;
  transition: color .2s;
}
.dict-related:hover {
  color: var(--blue);
}

/* 基本释义 */
.dict-basic-meaning {
  font-size: 15px;
  font-weight: 600;
  color: var(--text);
  line-height: 1.7;
}

/* 详细释义每行 */
.dict-pos-group {
  margin-bottom: 8px;
  display: flex;
  align-items: baseline;
  gap: 6px;
  flex-wrap: wrap;
}
.dict-pos {
  display: inline-block;
  font-size: 12px;
  font-weight: 700;
  color: var(--purple);
  background: rgba(168,85,247,.1);
  padding: 1px 8px;
  border-radius: 6px;
  flex-shrink: 0;
}
.dict-detail-trans {
  font-size: 14px;
  line-height: 1.7;
  color: var(--text);
}

/* 例句 */
.dict-example-item {
  margin-bottom: 10px;
  padding-left: 8px;
  border-left: 2px solid var(--border);
}
.dict-example-en {
  font-size: 14px;
  line-height: 1.6;
  color: var(--text);
}
.dict-example-zh {
  font-size: 13px;
  line-height: 1.5;
  color: var(--text2);
  margin-top: 2px;
}

/* 近义词标签 */
.dict-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.dict-tag {
  font-size: 12px;
  padding: 3px 10px;
  border-radius: 12px;
  background: var(--card2);
  border: 1px solid var(--border);
  color: var(--text2);
  cursor: pointer;
  transition: all .2s;
}
.dict-tag:hover {
  color: var(--blue);
  border-color: var(--blue);
  background: rgba(59,130,246,.08);
}

/* 单词本状态 */
.dict-bookmark {
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--border);
  display: flex;
  align-items: center;
  gap: 8px;
}
.in-book {
  font-size: 13px;
  color: var(--green);
  font-weight: 600;
}
.book-status {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 6px;
  font-weight: 600;
}
.tag-mastered { background: rgba(34,197,94,.15); color: var(--green) }
.tag-familiar { background: rgba(234,179,8,.15); color: var(--yellow) }
.tag-unknown { background: rgba(239,68,68,.15); color: var(--red) }
.tag-new { background: rgba(156,163,175,.15); color: var(--text2) }
.add-book-btn {
  padding: 6px 16px;
  border-radius: 12px;
  border: 1px solid var(--blue);
  background: transparent;
  color: var(--blue);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all .2s;
}
.add-book-btn:hover {
  background: var(--blue);
  color: #fff;
}

/* 中文发音按钮 */
.zh-speak {
  padding: 4px 12px;
  border-radius: 14px;
  border: 1px solid var(--border);
  background: var(--card2);
  color: var(--text2);
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  transition: all .2s;
}
.zh-speak:hover {
  background: rgba(59,130,246,.15);
  color: var(--blue);
  border-color: var(--blue);
}
.zh-speak.speaking {
  animation: pulse .8s ease infinite;
  color: var(--blue);
  border-color: var(--blue);
}

/* 英文对应词标签 */
.eng-word-tag {
  font-weight: 600;
  background: rgba(59,130,246,.1);
  border-color: rgba(59,130,246,.25);
  color: var(--blue);
}
.eng-word-tag:hover {
  background: var(--blue);
  color: #fff;
  border-color: var(--blue);
}

/* 右侧滑入动画 */
.slide-right-enter-active { transition: transform .3s cubic-bezier(.4,0,.2,1) }
.slide-right-leave-active { transition: transform .25s cubic-bezier(.4,0,.2,1) }
.slide-right-enter-from, .slide-right-leave-to { transform: translateX(100%) }

/* 遮罩动画 */
.fade-enter-active { transition: opacity .3s ease }
.fade-leave-active { transition: opacity .2s ease }
.fade-enter-from, .fade-leave-to { opacity: 0 }

/* 搜索类别标签栏 */
.dict-category-bar {
  display: flex;
  gap: 6px;
  padding: 0 16px 10px;
}
.dict-cat-btn {
  padding: 4px 14px;
  border-radius: 14px;
  border: 1px solid var(--border);
  background: var(--card2);
  color: var(--text2);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all .2s;
  white-space: nowrap;
}
.dict-cat-btn:hover {
  border-color: var(--blue);
  color: var(--blue);
}
.dict-cat-btn.active {
  background: var(--blue);
  border-color: var(--blue);
  color: #fff;
}

/* 词根词缀搜索结果 */
.morph-count {
  font-weight: 400;
  font-size: 12px;
  color: var(--text2);
}
.morph-result-item {
  padding: 10px 12px;
  margin-bottom: 6px;
  border-radius: 10px;
  background: var(--card2);
  border: 1px solid var(--border);
  cursor: pointer;
  transition: all .2s;
}
.morph-result-item:hover {
  border-color: var(--blue);
  background: rgba(59,130,246,.06);
}
.morph-word {
  font-size: 16px;
  font-weight: 700;
  color: var(--text);
  margin-bottom: 3px;
}
.morph-meaning {
  font-size: 12px;
  color: var(--text2);
  margin-bottom: 6px;
  line-height: 1.5;
}
.morph-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.morph-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 600;
}
.morph-form {
  color: var(--text);
}
.morph-cn {
  color: var(--text2);
  font-weight: 400;
}
.morph-type-root {
  background: rgba(168,85,247,.12);
  border: 1px solid rgba(168,85,247,.25);
}
.morph-type-root .morph-form { color: var(--purple) }
.morph-type-prefix {
  background: rgba(59,130,246,.12);
  border: 1px solid rgba(59,130,246,.25);
}
.morph-type-prefix .morph-form { color: var(--blue) }
.morph-type-suffix {
  background: rgba(34,197,94,.12);
  border: 1px solid rgba(34,197,94,.25);
}
.morph-type-suffix .morph-form { color: var(--green) }
</style>
