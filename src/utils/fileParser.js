import * as pdfjsLib from 'pdfjs-dist'
import { recognize } from 'tesseract.js'

// 设置 pdf.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.mjs',
  import.meta.url
).toString()

/**
 * 从文本中解析单词列表
 * 支持格式：英文 - 中文、英文——中文、英文[空格/Tab]中文
 */
export function parseWordsFromText(text) {
  const lines = text.split('\n').filter(l => l.trim())
  const results = []
  for (const line of lines) {
    let en, cn
    const trimmed = line.trim()
    if (trimmed.includes(' - ')) {
      [en, cn] = trimmed.split(' - ', 2)
    } else if (trimmed.includes('——')) {
      [en, cn] = trimmed.split('——', 2)
    } else if (/^\s*[a-zA-Z]/.test(trimmed)) {
      const m = trimmed.match(/^([a-zA-Z]+(?:['\-][a-zA-Z]+)*)\s*[.\s]\s*(.+)$/)
      if (m) { en = m[1]; cn = m[2] }
      else {
        const parts = trimmed.split(/\s{2,}|\t/)
        if (parts.length >= 2) { en = parts[0]; cn = parts.slice(1).join('') }
      }
    }
    if (en) en = en.trim()
    if (cn) cn = cn.trim()
    if (!en || !/^[a-zA-Z]/.test(en)) continue
    results.push({ word: en, meaning: cn || '' })
  }
  return results
}

/**
 * 读取 TXT / MD 文件
 */
function readTextFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = e => resolve(e.target.result)
    reader.onerror = () => reject(new Error('读取文件失败'))
    reader.readAsText(file, 'UTF-8')
  })
}

/**
 * 读取 PDF 文件，提取所有文本
 */
async function readPDFFile(file) {
  const arrayBuffer = await file.arrayBuffer()
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
  let text = ''
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i)
    const content = await page.getTextContent()
    const pageText = content.items.map(item => item.str).join(' ')
    text += pageText + '\n'
  }
  return text
}

/**
 * 读取图片文件，使用 Tesseract.js 做 OCR
 */
async function readImageFile(file, onProgress) {
  const { data: { text } } = await recognize(file, 'eng+chi_sim', {
    logger: m => {
      if (m.status === 'recognizing text' && onProgress) {
        onProgress(Math.round((m.progress || 0) * 100))
      }
    }
  })
  return text || ''
}

/**
 * 处理文件列表，返回提取的单词列表
 * @param {FileList} fileList
 * @param {(msg: string) => void} onStatus
 * @returns {Promise<Array<{word: string, meaning: string}>>}
 */
export async function handleFiles(fileList, onStatus) {
  let allText = ''
  for (let i = 0; i < fileList.length; i++) {
    const file = fileList[i]
    const ext = file.name.split('.').pop().toLowerCase()
    onStatus(`正在解析: ${file.name} (${i + 1}/${fileList.length})...`)

    try {
      if (ext === 'txt' || ext === 'md') {
        allText += await readTextFile(file) + '\n'
      } else if (ext === 'pdf') {
        allText += await readPDFFile(file) + '\n'
      } else if (['png', 'jpg', 'jpeg'].includes(ext)) {
        onStatus(`OCR 识别中: ${file.name} (首次加载模型较慢，请耐心等待)...`)
        allText += await readImageFile(file, pct => {
          onStatus(`OCR 识别中: ${file.name} - ${pct}%`)
        }) + '\n'
      } else {
        throw new Error(`不支持的文件格式: .${ext}`)
      }
    } catch (err) {
      throw new Error(`解析 ${file.name} 失败: ${err.message}`)
    }
  }

  return parseWordsFromText(allText)
}
