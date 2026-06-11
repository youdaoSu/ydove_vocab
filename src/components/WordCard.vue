<template>
  <div v-if="!store.currentWord" class="empty">
    <div class="icon">{{ iconMap[store.currentFilter] || '&#128218;' }}</div>
    <p>
      当前筛选条件下没有单词<br>
      {{ store.currentFilter === 'new' ? '所有单词都已学习过了！' : '试试切换其他分类' }}
    </p>
  </div>
  <template v-else>
    <div class="card-counter">{{ store.currentIndex + 1 }} / {{ store.filteredWords.length }}</div>
    <div class="card" @click="focusSpellArea">
      <div class="card-main">
        <!-- 左上角：拼写测试按钮 -->
        <button
          class="spell-btn"
          :class="{ active: spellMode }"
          @click="toggleSpellMode"
          title="拼写测试"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 20h9"/>
            <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>
          </svg>
        </button>

        <!-- 右上角：眼睛按钮 -->
        <button
          class="eye-btn"
          :class="{ active: showMeaning }"
          @click="toggleMeaning"
          title="点击查看/隐藏释义"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path v-if="!showMeaning" d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
            <circle v-if="!showMeaning" cx="12" cy="12" r="3"/>
            <line v-if="showMeaning" x1="1" y1="1" x2="23" y2="23"/>
            <path v-if="showMeaning" d="M16.72 11.06A10.94 10.94 0 0 1 19 12.55"/>
            <path v-if="showMeaning" d="M5 12.55a10.94 10.94 0 0 1 5.89-5.68"/>
            <path v-if="showMeaning" d="M10.12 5.32A10.94 10.94 0 0 1 12 5c7 0 11 8 11 8a17.78 17.78 0 0 1-2.13 3.3"/>
            <path v-if="showMeaning" d="M2.32 8.57a17.78 17.78 0 0 0 4.6 5.84"/>
            <circle v-if="showMeaning" cx="12" cy="12" r="3"/>
          </svg>
        </button>

        <!-- 右上角：Bing 搜索按钮 -->
        <button
          class="bing-btn"
          @click="searchBing"
          title="在 Bing 搜索词根词缀"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="10"/>
            <line x1="2" y1="12" x2="22" y2="12"/>
            <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
          </svg>
        </button>

        <!-- ====== 普通模式 ====== -->
        <template v-if="!spellMode">
          <div class="card-word">{{ store.currentWord.word }}</div>
          <div class="card-phonetics">
            <div class="phonetic-item" @click="speakAccent('american')">
              <button class="phonetic-play" :class="{ speaking: speakingAccent === 'american' }" title="美式发音">&#9654;</button>
              <span class="phonetic-label">US</span>
              <span v-if="usPhonetic" class="card-phonetic">{{ usPhonetic }}</span>
              <span v-else class="card-phonetic card-phonetic-empty">···</span>
            </div>
            <div class="phonetic-divider"></div>
            <div class="phonetic-item" @click="speakAccent('british')">
              <button class="phonetic-play" :class="{ speaking: speakingAccent === 'british' }" title="英式发音">&#9654;</button>
              <span class="phonetic-label">UK</span>
              <span v-if="ukPhonetic" class="card-phonetic">{{ ukPhonetic }}</span>
              <span v-else class="card-phonetic card-phonetic-empty">···</span>
            </div>
          </div>

          <div class="meaning-wrapper" :class="{ show: showMeaning }">
            <div class="card-meaning-area">
              <div class="card-meaning">{{ store.currentWord.meaning }}</div>

              <!-- 词根词缀拆解（优先 Etymonline morphology，回退本地数据） -->
              <div v-if="morphologyDisplay" class="card-etymology">
                <span class="ety-label">词根词缀</span>
                <div class="morph-chain">
                  <template v-for="(m, i) in morphologyDisplay" :key="i">
                    <span class="morph-item" :class="'morph-' + m.type">
                      <span class="morph-form">{{ m.form }}</span>
                      <span v-if="m.displayMeaning" class="morph-meaning">{{ m.displayMeaning }}</span>
                    </span>
                    <span v-if="i < morphologyDisplay.length - 1" class="morph-plus">+</span>
                  </template>
                </div>
              </div>
              <div v-else-if="store.currentWord.etymology" class="card-etymology">
                <span class="ety-label">词根词缀</span> {{ store.currentWord.etymology }}
              </div>

              <!-- Etymonline 词源演变 -->
              <div v-if="remoteEtymology && (remoteEtymology.branches.length || remoteEtymology.summary)" class="card-origin">
                <span class="ety-label">词源演变</span>
                <div v-if="remoteEtymology.branches.length" class="ety-branches">
                  <template v-for="(b, i) in remoteEtymology.branches" :key="i">
                    <span class="ety-branch">
                      <span class="ety-lang">{{ b.langCN }}</span>
                      <span v-if="b.form" class="ety-form">{{ b.form }}</span>
                    </span>
                    <span v-if="i < remoteEtymology.branches.length - 1" class="ety-arrow">→</span>
                  </template>
                </div>
                <div v-if="remoteEtymology.summaryCN" class="ety-summary-cn">{{ remoteEtymology.summaryCN }}</div>
                <details v-if="remoteEtymology.summary" class="ety-detail">
                  <summary class="ety-detail-toggle">英文原文</summary>
                  <div class="ety-summary-en">{{ remoteEtymology.summary }}</div>
                </details>
              </div>

              <div v-if="store.currentWord.detail" class="card-detail">
                {{ store.currentWord.detail }}
              </div>
            </div>
          </div>

          <div v-if="!showMeaning" class="card-hint">
            点击 <svg class="hint-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/></svg> 或按 <kbd>Shift</kbd> 查看释义
          </div>
        </template>

        <!-- ====== 拼写测试模式 ====== -->
        <template v-else>
          <!-- 释义提示 -->
          <div class="spell-meaning">{{ store.currentWord.meaning }}</div>

          <!-- 拼写输入区：手机端直接输入，桌面端显示已输入字母+下划线 -->
          <div class="spell-input-wrap" :class="spellResult">
            <!-- 手机端：可点击输入的下划线输入框 -->
            <input
              v-if="isMobile"
              ref="hiddenInput"
              class="spell-input-field is-mobile"
              autocomplete="off"
              autocapitalize="off"
              autocorrect="off"
              spellcheck="false"
              inputmode="text"
              placeholder="点击输入拼写..."
              v-model="mobileInput"
              @keydown="onSpellKeydown"
              @input="onMobileInput"
              @compositionstart="onCompositionStart"
              @compositionend="onCompositionEnd"
              :style="{ width: lineLen }"
              :disabled="spellResult === 'correct'"
            />
            <!-- 桌面端：显示已输入字母 + 下划线 -->
            <template v-else>
              <div class="spell-typed">{{ spellChars.filter(c => c !== undefined).join('') }}</div>
              <div class="spell-line" :style="{ width: lineLen }"></div>
              <input
                ref="hiddenInput"
                class="spell-input-field"
                autocomplete="off"
                autocapitalize="off"
                autocorrect="off"
                spellcheck="false"
                @keydown="onSpellKeydown"
              />
            </template>
          </div>

          <!-- 拼写正确后展开释义 -->
          <div class="spell-reveal" :class="{ show: spellResult === 'correct' }">
            <div v-if="morphologyDisplay" class="card-etymology">
              <span class="ety-label">词根词缀</span>
              <div class="morph-chain">
                <template v-for="(m, i) in morphologyDisplay" :key="i">
                  <span class="morph-item" :class="'morph-' + m.type">
                    <span class="morph-form">{{ m.form }}</span>
                    <span v-if="m.displayMeaning" class="morph-meaning">{{ m.displayMeaning }}</span>
                  </span>
                  <span v-if="i < morphologyDisplay.length - 1" class="morph-plus">+</span>
                </template>
              </div>
            </div>
            <div v-else-if="remoteEtymology && remoteEtymology.branches.length" class="card-origin">
              <span class="ety-label">词源</span>
              <div class="ety-branches">
                <template v-for="(b, i) in remoteEtymology.branches" :key="i">
                  <span class="ety-branch">
                    <span class="ety-lang">{{ b.langCN }}</span>
                    <span v-if="b.form" class="ety-form">{{ b.form }}</span>
                  </span>
                  <span v-if="i < remoteEtymology.branches.length - 1" class="ety-arrow">→</span>
                </template>
              </div>
            </div>
            <div v-else-if="store.currentWord.etymology" class="card-etymology">
              <span class="ety-label">词根:</span> {{ store.currentWord.etymology }}
            </div>
          </div>

          <!-- 错误提示 -->
          <Transition name="fade">
            <div v-if="spellResult === 'wrong'" class="spell-wrong-hint">
              拼写有误，请重新输入
            </div>
          </Transition>
        </template>
      </div>
    </div>

    <div class="action-btns">
      <button class="action-btn btn-unknown" @click="store.markWord('unknown')">不认识</button>
      <button class="action-btn btn-familiar" @click="store.markWord('familiar')">熟悉</button>
      <button class="action-btn btn-know" @click="store.markWord('mastered')">掌握</button>
    </div>
    <div class="kb-hint">
      <template v-if="!spellMode">
        <kbd>Shift</kbd> 显示释义 &nbsp;
        <kbd>1</kbd> 不认识 &nbsp;
        <kbd>2</kbd> 熟悉 &nbsp;
        <kbd>3</kbd> 掌握 &nbsp;
        <kbd>S</kbd> 发音 &nbsp;
        <kbd>Tab</kbd> 拼写
      </template>
      <template v-else>
        <kbd>Enter</kbd> 确认 &nbsp;
        <kbd>Tab</kbd> 返回背诵 &nbsp;
        <kbd>Esc</kbd> 退出拼写
      </template>
    </div>
  </template>
</template>

<script setup>
import { ref, computed, watch, nextTick, onMounted, onUnmounted } from 'vue'
import { useWordStore } from '../stores/wordStore'
import { pronounce, getBothPhonetics, ensurePhonetics, preloadPronunciation } from '../utils/pronunciation'
import { getEtymology } from '../utils/etymology'

const store = useWordStore()
const showMeaning = ref(false)
const usPhonetic = ref('')
const ukPhonetic = ref('')
const speakingAccent = ref('')  // '' | 'american' | 'british'
const spellMode = ref(false)
const spellChars = ref([])   // 每个位置已填入的字母
const cursorPos = ref(0)     // 当前光标位置
const spellResult = ref('')  // '' | 'correct' | 'wrong'
const hiddenInput = ref(null)
const mobileInput = ref('')  // 手机端输入绑定

// 检测移动端
const isMobile = ref(/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent))

// 计算属性：当前词的 Etymonline 词源（同步，来自预构建 JSON）
const remoteEtymology = computed(() => {
  if (!store.currentWord) return null
  return getEtymology(store.currentWord.word)
})

// 计算属性：词根词缀数据（优先 Etymonline morphology）
const morphologyDisplay = computed(() => {
  if (!remoteEtymology.value?.morphology) return null
  const morph = remoteEtymology.value.morphology
  return morph.map(m => {
    // 合并中英文含义：cnMeaning 优先，meaning 作为回退
    // 如果 cnMeaning 和 meaning 都有且不同，则显示 cnMeaning(meaning)
    let displayMeaning = ''
    if (m.cnMeaning && m.meaning && m.cnMeaning !== m.meaning) {
      displayMeaning = `${m.cnMeaning}(${m.meaning})`
    } else {
      displayMeaning = m.cnMeaning || m.meaning || ''
    }
    return {
      form: m.form,
      type: m.type,
      displayMeaning
    }
  })
})

// 刷新音标
function refreshPhonetic() {
  if (store.currentWord) {
    const both = getBothPhonetics(store.currentWord.word)
    usPhonetic.value = both.us
    ukPhonetic.value = both.uk
    // 确保音标已获取（已缓存则 no-op）
    ensurePhonetics(store.currentWord.word).then(result => {
      if (result) {
        usPhonetic.value = result.usPhonetic || ''
        ukPhonetic.value = result.ukPhonetic || ''
      }
    })
  } else {
    usPhonetic.value = ''
    ukPhonetic.value = ''
  }
}

const iconMap = {
  mastered: '\u2714',
  unknown: '\u274C',
}

// 横线宽度：单词长度 × 24px + 余量，最小160px
const lineLen = computed(() => {
  if (!store.currentWord) return '160px'
  const w = store.currentWord.word.length
  return Math.max(160, (w + 2) * 22) + 'px'
})

// 切换单词时重置
watch(() => store.currentWord?.word, () => {
  showMeaning.value = false
  wasClickLocked = false
  shiftHeld = false
  if (spellMode.value) resetSpellState()
  refreshPhonetic()
  preloadAdjacentWords()
  // 更新网页标题为当前单词
  document.title = store.currentWord ? `${store.currentWord.word} - CET4` : 'CET4 单词速记'
  // 切卡自动发音（立即播放，不等 nextTick）
  speakAccent('american')
})

watch(spellMode, (v) => {
  if (v) {
    resetSpellState()
    showMeaning.value = false
    nextTick(() => hiddenInput.value?.focus())
  } else {
    resetSpellState()
  }
})

function resetSpellState() {
  const len = store.currentWord ? store.currentWord.word.length : 0
  spellChars.value = new Array(len).fill(undefined)
  cursorPos.value = 0
  spellResult.value = ''
  // 移动端才清空输入框
  if (isMobile.value) {
    mobileInput.value = ''
  }
}

function toggleMeaning() {
  showMeaning.value = !showMeaning.value
}

function toggleSpellMode() {
  spellMode.value = !spellMode.value
}

function searchBing() {
  if (!store.currentWord) return
  const word = store.currentWord.word
  // 构建搜索词：单词+词根词缀
  const query = word + '词根词缀'
  window.open(`https://www.bing.com/search?q=${encodeURIComponent(query)}`, '_blank')
}

function focusSpellArea() {
  if (spellMode.value) {
    hiddenInput.value?.focus()
  }
}

// 隐藏 input 的键盘事件
function onSpellKeydown(e) {
  if (e.key === 'Escape') {
    spellMode.value = false
    e.preventDefault()
    return
  }

  if (spellResult.value === 'correct') return

  const word = store.currentWord.word
  const len = word.length

  // Enter 确认
  if (e.key === 'Enter') {
    e.preventDefault()
    // 移动端：从 mobileInput 构造答案验证
    if (isMobile.value) {
      checkSpellMobile()
    } else {
      checkSpell()
    }
    return
  }

  // 移动端：Backspace/删除由 input 自己处理，不走手动 spellChars 逻辑
  if (isMobile.value) return

  // Backspace 删除
  if (e.key === 'Backspace') {
    e.preventDefault()
    if (cursorPos.value > 0) {
      // 如果当前位置有字符，先删当前位置
      if (spellChars.value[cursorPos.value] !== undefined) {
        spellChars.value[cursorPos.value] = undefined
      } else {
        // 否则回退一个位置删除
        cursorPos.value--
        spellChars.value[cursorPos.value] = undefined
      }
    } else if (spellChars.value[0] !== undefined) {
      spellChars.value[0] = undefined
    }
    return
  }

  // 字母输入（桌面端）
  if (/^[a-zA-Z]$/.test(e.key)) {
    e.preventDefault()
    if (cursorPos.value < len) {
      spellChars.value[cursorPos.value] = e.key.toLowerCase()
      cursorPos.value++
    }
  }
}

// 手机端 input 事件处理（虚拟键盘输入法走这个路径）
// 使用 compositionstart/compositionend 跟踪输入法组合状态，避免组合期间打断
const isComposing = ref(false)

function onCompositionStart() {
  isComposing.value = true
}

function onCompositionEnd(e) {
  isComposing.value = false
  // 组合结束后处理输入
  processMobileInput()
}

function onMobileInput(e) {
  if (!isMobile.value) return
  // 如果正在进行输入法组合（如中文输入），等组合结束再处理
  if (isComposing.value) return
  processMobileInput()
}

function processMobileInput() {
  // 取出输入的原始值
  const raw = mobileInput.value
  // 只保留字母
  const letters = raw.replace(/[^a-zA-Z]/g, '').toLowerCase()
  const word = store.currentWord.word.toLowerCase()
  const len = word.length

  // 将字母填入 spellChars
  for (let i = 0; i < Math.min(letters.length, len); i++) {
    spellChars.value[i] = letters[i]
  }
  // 清空多余位置
  for (let i = letters.length; i < len; i++) {
    spellChars.value[i] = undefined
  }
  cursorPos.value = Math.min(letters.length, len)

  // 填满后不自动验证，需要按 Enter 确认（与桌面端行为一致）
  // 仅限制输入长度，超出部分截断
  if (letters.length >= len) {
    // 截断 input 显示到单词长度
    mobileInput.value = letters.slice(0, len)
  }
}

function checkSpell() {
  const word = store.currentWord.word.toLowerCase()
  const answer = spellChars.value.slice(0, word.length).join('').toLowerCase()

  if (answer.length < word.length) {
    // 没填满也算错，给出提示
    spellResult.value = 'wrong'
    speakAccent(store.accent)
    setTimeout(() => {
      if (spellResult.value === 'wrong') {
        resetSpellState()
        hiddenInput.value?.focus()
      }
    }, 1000)
    return
  }

  if (answer === word) {
    spellResult.value = 'correct'
    speakAccent(store.accent)
    // 把格子填为正确字母（保持原大小写）
    const original = store.currentWord.word
    for (let i = 0; i < original.length; i++) {
      spellChars.value[i] = original[i]
    }
  } else {
    spellResult.value = 'wrong'
    speakAccent(store.accent)
    // 短暂显示错误后清空
    setTimeout(() => {
      if (spellResult.value === 'wrong') {
        resetSpellState()
        hiddenInput.value?.focus()
      }
    }, 1000)
  }
}

// 移动端拼写验证：直接从 mobileInput 取值
function checkSpellMobile() {
  const word = store.currentWord.word.toLowerCase()
  const answer = mobileInput.value.replace(/[^a-zA-Z]/g, '').toLowerCase()

  if (answer.length < word.length) {
    spellResult.value = 'wrong'
    speakAccent(store.accent)
    setTimeout(() => {
      if (spellResult.value === 'wrong') {
        resetSpellState()
        hiddenInput.value?.focus()
      }
    }, 1000)
    return
  }

  if (answer === word) {
    spellResult.value = 'correct'
    speakAccent(store.accent)
    // 同步 spellChars 用于显示（如果模板依赖的话）
    const original = store.currentWord.word
    for (let i = 0; i < original.length; i++) {
      spellChars.value[i] = original[i]
    }
    mobileInput.value = original
  } else {
    spellResult.value = 'wrong'
    speakAccent(store.accent)
    setTimeout(() => {
      if (spellResult.value === 'wrong') {
        resetSpellState()
        hiddenInput.value?.focus()
      }
    }, 1000)
  }
}

// Shift 键 - 仅非拼写模式
let shiftHeld = false
let wasClickLocked = false

function onKeydown(e) {
  if (e.repeat) return

  // Tab 切换拼写模式（阻止浏览器焦点跳转）
  if (e.key === 'Tab') {
    e.preventDefault()
    spellMode.value = !spellMode.value
    nextTick(() => speak())
    return
  }

  if (spellMode.value) {
    if (e.target !== hiddenInput.value) {
      hiddenInput.value?.focus()
    }
    return
  }
  if (e.key === 'Shift') {
    wasClickLocked = showMeaning.value
    shiftHeld = true
    showMeaning.value = true
  }
}
function onKeyup(e) {
  if (e.key === 'Shift') {
    shiftHeld = false
    if (!wasClickLocked) {
      showMeaning.value = false
    }
  }
}

onMounted(() => {
  document.addEventListener('keydown', onKeydown)
  document.addEventListener('keyup', onKeyup)
  document.addEventListener('speak-word', speak)
  refreshPhonetic()
  preloadAdjacentWords()
})
onUnmounted(() => {
  document.removeEventListener('keydown', onKeydown)
  document.removeEventListener('keyup', onKeyup)
  document.removeEventListener('speak-word', speak)
})

function speakAccent(accent) {
  if (!store.currentWord) return
  if (speakingAccent.value) return
  pronounce(store.currentWord.word, accent, (playing) => {
    speakingAccent.value = playing ? accent : ''
  }).then(result => {
    if (result.phonetic) {
      if (accent === 'american' && !usPhonetic.value) usPhonetic.value = result.phonetic
      if (accent === 'british' && !ukPhonetic.value) ukPhonetic.value = result.phonetic
    }
  }).catch(() => {
    speakingAccent.value = ''
  })
}

function speak() {
  speakAccent(store.accent)
}

function preloadAdjacentWords() {
  const idx = store.currentIndex
  const words = store.filteredWords
  if (idx > 0 && words[idx - 1]) preloadPronunciation(words[idx - 1].word)
  if (idx < words.length - 1 && words[idx + 1]) preloadPronunciation(words[idx + 1].word)
}
</script>

<style scoped>
.card-area { flex:1; display:flex; flex-direction:column; align-items:center; justify-content:center; min-height:0 }
.card {
  width:100%; max-height:420px;
  margin-bottom:20px; cursor:default;
}
.card-main {
  width:100%; min-height:260px;
  border-radius:20px;
  background:linear-gradient(145deg,#1e2235,#252a3a);
  border:1px solid var(--border);
  display:flex; flex-direction:column;
  align-items:center; justify-content:center;
  padding:32px; position:relative;
}
.card-word { font-size:36px; font-weight:700; letter-spacing:1px; margin-bottom:8px }
.card-phonetics {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 4px;
  min-height: 22px;
}
.phonetic-item {
  display: flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
  padding: 2px 6px;
  border-radius: 6px;
  transition: background .2s;
}
.phonetic-item:hover {
  background: rgba(59,130,246,.08);
}
.phonetic-play {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: none;
  background: transparent;
  color: var(--blue);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  transition: all .2s;
  padding: 0;
}
.phonetic-play:hover {
  background: rgba(59,130,246,.15);
}
.phonetic-play.speaking {
  animation: pulse .8s ease infinite;
}
.phonetic-label {
  font-size: 11px;
  font-weight: 600;
  color: var(--text2);
  letter-spacing: 0.5px;
}
.phonetic-divider {
  width: 1px;
  height: 16px;
  background: var(--border);
}
.card-phonetic { font-size:16px; color:var(--text2); letter-spacing:0.5px; font-style:italic }
.card-phonetic-empty { font-size:12px; opacity:.4; font-style:normal }

@keyframes pulse {
  0%,100% { box-shadow:0 0 0 0 rgba(59,130,246,.4) }
  50% { box-shadow:0 0 0 8px rgba(59,130,246,0) }
}

/* 左上角拼写测试按钮 */
.spell-btn {
  position: absolute;
  top: 16px;
  left: 16px;
  width:36px; height:36px; border-radius:50%;
  border:1px solid var(--border); background:var(--card2);
  color:var(--text2); cursor:pointer; display:flex;
  align-items:center; justify-content:center;
  transition:all .2s; flex-shrink:0; z-index:2;
}
.spell-btn:hover {
  background:rgba(168,85,247,.15);
  color:var(--purple);
  border-color:var(--purple);
}
.spell-btn.active {
  color:var(--purple);
  border-color:rgba(168,85,247,.4);
  background:rgba(168,85,247,.12);
}

/* 右上角眼睛按钮 */
.eye-btn {
  position: absolute;
  top: 16px;
  right: 56px;
  width:36px; height:36px; border-radius:50%;
  border:1px solid var(--border); background:var(--card2);
  color:var(--text2); cursor:pointer; display:flex;
  align-items:center; justify-content:center;
  transition:all .2s; flex-shrink:0; z-index:2;
}
.eye-btn:hover { background:rgba(59,130,246,.15); color:var(--blue); border-color:var(--blue) }
.eye-btn.active { color:var(--blue); border-color:rgba(59,130,246,.3); background:rgba(59,130,246,.1) }

/* 右上角 Bing 搜索按钮 */
.bing-btn {
  position: absolute;
  top: 16px;
  right: 16px;
  width:36px; height:36px; border-radius:50%;
  border:1px solid var(--border); background:var(--card2);
  color:var(--text2); cursor:pointer; display:flex;
  align-items:center; justify-content:center;
  transition:all .2s; flex-shrink:0; z-index:2;
}
.bing-btn:hover {
  background:rgba(34,197,94,.15);
  color:var(--green);
  border-color:var(--green);
}

/* 释义展开/收起 */
.meaning-wrapper {
  max-height: 0;
  overflow: hidden;
  opacity: 0;
  transition: max-height 0.35s cubic-bezier(0.4, 0, 0.2, 1),
              opacity 0.3s ease,
              margin-top 0.35s cubic-bezier(0.4, 0, 0.2, 1);
  margin-top: 0;
}
.meaning-wrapper.show {
  max-height: 200px;
  opacity: 1;
  margin-top: 12px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(255,255,255,.12) transparent;
}
.meaning-wrapper.show::-webkit-scrollbar { width: 4px }
.meaning-wrapper.show::-webkit-scrollbar-track { background: transparent }
.meaning-wrapper.show::-webkit-scrollbar-thumb { background: rgba(255,255,255,.12); border-radius: 2px }
.meaning-wrapper.show::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,.25) }
.card-meaning-area { text-align:center }
.card-meaning { font-size:22px; font-weight:600; color:var(--blue); line-height:1.5 }
.card-etymology {
  margin-top:10px;
  font-size:14px;
  color:var(--purple);
  line-height:1.6;
  background:rgba(168,85,247,.08);
  border-radius:8px;
  padding:8px 14px;
  max-width:380px;
  text-align:center;
}
.card-origin {
  margin-top:6px;
  font-size:13px;
  color:var(--text2);
  line-height:1.7;
  background:rgba(59,130,246,.06);
  border-radius:8px;
  padding:10px 14px;
  max-width:420px;
  text-align:center;
}
.ety-branches {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 4px;
  margin-top: 6px;
}
.ety-branch {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  background: rgba(59,130,246,.1);
  border-radius: 6px;
  padding: 2px 8px;
  font-size: 13px;
}
.ety-lang {
  color: var(--blue);
  font-weight: 600;
  font-size: 12px;
}
.ety-form {
  color: var(--text);
  font-style: italic;
}
.ety-arrow {
  color: var(--text2);
  opacity: .4;
  font-size: 12px;
}
.ety-summary-cn {
  margin-top: 8px;
  font-size: 12px;
  color: var(--text2);
  line-height: 1.7;
  text-align: left;
}
.ety-detail {
  margin-top: 4px;
  text-align: left;
}
.ety-detail-toggle {
  font-size: 11px;
  color: var(--blue);
  cursor: pointer;
  opacity: .6;
  list-style: none;
  display: inline;
}
.ety-detail-toggle::before {
  content: '▸ ';
}
.ety-detail[open] .ety-detail-toggle::before {
  content: '▾ ';
}
.ety-detail-toggle:hover {
  opacity: 1;
}
.ety-summary-en {
  margin-top: 4px;
  font-size: 11px;
  color: var(--text2);
  opacity: .5;
  line-height: 1.6;
}
.ety-label { font-weight:600; color:var(--text2); margin-right:4px }
.card-detail { margin-top:6px; font-size:13px; color:var(--text2); line-height:1.5 }

/* 词根词缀链 */
.morph-chain {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 4px;
  margin-top: 4px;
  line-height: 2;
}
.morph-item {
  display: inline-flex;
  flex-direction: row;
  align-items: center;
  gap: 3px;
  padding: 3px 10px;
  border-radius: 6px;
  line-height: 1.5;
  white-space: nowrap;
}
.morph-form {
  font-weight: 600;
  font-size: 14px;
}
.morph-meaning {
  font-size: 12px;
  opacity: .85;
  font-weight: 400;
}
.morph-prefix {
  background: rgba(59,130,246,.15);
}
.morph-prefix .morph-form { color: var(--blue) }
.morph-prefix .morph-meaning { color: var(--blue) }

.morph-root {
  background: rgba(168,85,247,.12);
}
.morph-root .morph-form { color: var(--purple) }
.morph-root .morph-meaning { color: var(--purple) }

.morph-suffix {
  background: rgba(34,197,94,.12);
}
.morph-suffix .morph-form { color: var(--green) }
.morph-suffix .morph-meaning { color: var(--green) }

.morph-plus {
  color: var(--text2);
  opacity: .4;
  font-size: 14px;
  font-weight: 300;
}

.card-hint {
  font-size:13px; color:var(--text2);
  display:flex; align-items:center; gap:4px;
  margin-top:16px;
  transition: opacity 0.2s ease;
}
.card-hint kbd {
  background:var(--card); border:1px solid var(--border);
  border-radius:4px; padding:1px 6px; font-family:inherit; font-size:11px;
}
.hint-icon { vertical-align:middle; opacity:.5 }

/* ====== 拼写测试模式 ====== */
.spell-meaning {
  font-size:22px;
  font-weight:600;
  color:var(--blue);
  line-height:1.5;
  text-align:center;
  margin-bottom:20px;
}

/* 拼写输入区 */
.spell-input-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-height: 52px;
}
/* --- 手机端：下划线输入框 --- */
.spell-input-field {
  background: transparent;
  border: none;
  border-bottom: 3px solid var(--border);
  border-radius: 0;
  outline: none;
  font-size: 24px;  /* >=16px 防止 iOS 缩放 */
  font-weight: 700;
  letter-spacing: 4px;
  color: var(--text);
  text-align: center;
  caret-color: var(--blue);
  padding: 4px 0 6px;
  transition: border-color .25s ease, color .25s ease;
}
.spell-input-field::placeholder {
  color: var(--text2);
  opacity: .4;
  font-size: 14px;
  font-weight: 400;
  letter-spacing: 0;
}
.spell-input-field:focus {
  border-bottom-color: var(--blue);
}
/* --- 桌面端：文字+横线 --- */
.spell-typed {
  font-size: 32px;
  font-weight: 700;
  letter-spacing: 4px;
  color: var(--text);
  height: 40px;
  line-height: 40px;
  transition: color .25s ease;
}
.spell-line {
  height: 3px;
  border-radius: 2px;
  background: var(--border);
  transition: background .25s ease, box-shadow .25s ease;
}
/* 桌面端隐藏的键盘捕获 input */
.spell-input-field:not(.is-mobile) {
  position: absolute;
  left: -9999px;
  opacity: 0;
  width: 0;
  height: 0;
  pointer-events: none;
}
/* --- 正确状态 --- */
.spell-input-wrap.correct .spell-input-field,
.spell-input-wrap.correct .spell-typed {
  color: var(--green);
}
.spell-input-wrap.correct .spell-input-field {
  border-bottom-color: var(--green);
}
.spell-input-wrap.correct .spell-line {
  background: var(--green);
  box-shadow: 0 0 8px rgba(34,197,94,.3);
}
/* --- 错误状态 --- */
.spell-input-wrap.wrong .spell-input-field,
.spell-input-wrap.wrong .spell-typed {
  color: var(--red);
}
.spell-input-wrap.wrong .spell-input-field {
  border-bottom-color: var(--red);
}
.spell-input-wrap.wrong .spell-line {
  background: var(--red);
}
.spell-input-wrap.wrong {
  animation: shake .4s ease;
}
@keyframes shake {
  0%,100% { transform:translateX(0) }
  20% { transform:translateX(-8px) }
  40% { transform:translateX(8px) }
  60% { transform:translateX(-6px) }
  80% { transform:translateX(6px) }
}

/* 正确后展开释义 */
.spell-reveal {
  max-height:0;
  overflow:hidden;
  opacity:0;
  transition: max-height 0.4s cubic-bezier(0.4, 0, 0.2, 1),
              opacity 0.3s ease,
              margin-top 0.4s cubic-bezier(0.4, 0, 0.2, 1);
  margin-top:0;
}
.spell-reveal.show {
  max-height:120px;
  opacity:1;
  margin-top:12px;
}

/* 错误提示 */
.spell-wrong-hint {
  font-size:13px;
  color:var(--red);
  margin-top:8px;
  text-align:center;
}
.fade-enter-active { transition:opacity .2s ease }
.fade-leave-active { transition:opacity .15s ease }
.fade-enter-from, .fade-leave-to { opacity:0 }

/* ====== 通用 ====== */
.card-counter { font-size:13px; color:var(--text2); margin-bottom:12px; text-align:center }

.action-btns { display:flex; gap:10px; width:100%; margin-bottom:16px }
.action-btn { flex:1; padding:14px 0; border-radius:14px; border:none; font-size:16px; font-weight:600; cursor:pointer; transition:all .15s; color:#fff }
.action-btn:active { transform:scale(.96) }
.btn-know { background:var(--green) }
.btn-know:hover { background:#16a34a }
.btn-familiar { background:var(--yellow); color:#1a1a1a }
.btn-familiar:hover { background:#ca8a04; color:#1a1a1a }
.btn-unknown { background:var(--red) }
.btn-unknown:hover { background:#dc2626 }

.kb-hint { text-align:center; font-size:12px; color:var(--text2); margin-bottom:16px; opacity:.6 }
.kb-hint kbd { background:var(--card); border:1px solid var(--border); border-radius:4px; padding:1px 6px; font-family:inherit; font-size:11px }

.empty { text-align:center; padding:60px 20px; color:var(--text2) }
.empty .icon { font-size:48px; margin-bottom:12px; opacity:.5 }
.empty p { font-size:14px; line-height:1.8 }
</style>
