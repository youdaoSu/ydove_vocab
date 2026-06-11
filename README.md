---
AIGC:
  ContentProducer: '001191110102MAD55U9H0F10002'
  ContentPropagator: '001191110102MAD55U9H0F10002'
  Label: '1'
  ProduceID: '2a15de98-7a73-4f0c-8081-7503b95f4fdb'
  PropagateID: '2a15de98-7a73-4f0c-8081-7503b95f4fdb'
  ReservedCode1: '25032657-adf9-44db-beeb-3c8671346fa7'
  ReservedCode2: '25032657-adf9-44db-beeb-3c8671346fa7'
---

# CET4 Vocabulary Flashcard

CET4 四级单词记忆卡片应用，支持词根词缀分析、词源演变、拼写测试、云端同步。

## 在线访问

👉 [https://youdaosu.github.io/ydove_vocab/](https://youdaosu.github.io/ydove_vocab/)

> 在线版仅前端，无需后端即可使用基本功能（本地存储学习进度）。如需云端同步，请在设置中配置后端 API 地址。

## 本地运行

```bash
# 克隆仓库
git clone https://github.com/youdaoSu/ydove_vocab.git
cd ydove_vocab

# 安装依赖
npm install

# 启动开发服务器
npm run dev
```

浏览器访问 `http://localhost:5173` 即可使用。

## 功能特性

- **卡片模式**：点击眼睛图标显示释义，拼写测试模式
- **词根词缀**：Morphology 分析，前缀/词根/后缀着色显示
- **词源演变**：Etymonline 词源数据，中文翻译 + 英文原文
- **词典查询**：右侧抽屉，支持模糊搜索 + 有道在线补充
- **多种导入**：支持 PDF/TXT/Markdown/图片 OCR 导入单词
- **云端同步**：登录后学习进度云端持久化，多设备同步
- **移动端适配**：手机浏览器直接使用

## 技术栈

- Vue 3 + Vite 6 + Pinia 2 + Element Plus
- SpringBoot 3.2.5 + JDK 21 + MySQL（后端，可选）
- 有道词典 API + Web Speech API

> AI生成