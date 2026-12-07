# 知据 · Evidence RAG

本地优先的中文文档问答原型：先检索证据，再展示答案与来源。

**[在线体验](https://kenc-yang.github.io/evidence-rag/)** · [竞品与取舍](docs/COMPETITORS.md) · [验证与限制](docs/VERIFICATION.md)

## 能做什么

- 导入 TXT / Markdown（单文件 ≤1 MB，最多 20 份），浏览器 localStorage 保存，支持删除与恢复示例。
- 可配置长度与重叠的文档切块，保留文档 ID、字符起止位置。
- 中英文分词：英文单词归一化 + 中文双字切分；BM25 排序，最多返回 4 段，并过滤低于首段分数 15% 的结果。
- 显示原文摘录、BM25 分数与引用编号，导出包含来源的 Markdown。
- 可选 Node 服务调用 OpenAI 兼容模型，检查引用编号是否来自本次检索；异常或无效引用回退摘录。

## 两种运行方式

| 方式 | 实际行为 | 数据去向 |
| --- | --- | --- |
| GitHub Pages 在线版 | 浏览器检索 + 原文摘录；不调用 LLM | 资料保存在当前浏览器 |
| 本地 Node + 配置模型 | 同样的检索，增加模型组织答案 | 问题与选出的片段发往你配置的模型供应商 |

不输入密钥也能体验完整检索流程。网页没有收集密钥的输入框。

```sh
git clone https://github.com/kenc-yang/evidence-rag.git
cd evidence-rag
npm start
```

需要 Node.js ≥22.19。无第三方 npm 运行依赖，无需 npm install。打开 http://127.0.0.1:4173 。模型增强：复制 `.env.example` 为 `.env`，填写 `LLM_API_KEY`、`LLM_BASE_URL`、`LLM_MODEL` 后重启。服务仅监听回环地址。

## 实现路径

```mermaid
flowchart LR
  D[TXT / Markdown] --> C[保留位置的切块]
  C --> I[双字切分 + BM25]
  Q[问题] --> I
  I --> E[原文摘录与引用]
  I --> L[可选本地模型服务]
  L --> V[引用编号检查]
  V --> E
  E --> X[Markdown 导出]
```

`core.mjs` 是可独立测试的检索层；`app.mjs` 负责界面与本地资料；`server.mjs` 只暴露白名单静态资源和问答接口，拒绝跨来源写请求，限制请求体、片段数与调用时长。

## 验证

```sh
npm test
npm run eval
```

5 项测试覆盖切块位置、中文检索、未知问题、引用检查和 HTTP 模型注入路径/回退。10 条自编检索样例检查 Top-1 与无结果拒答；样例很小，不应宣传为通用准确率。CI 在 push / PR 运行。

## 边界与后续

这是个人原型，使用 AI 辅助开发。当前不是向量 RAG，不支持 PDF、OCR、Embedding、多人权限、服务端持久化或完整语义拒答。词面重合可能检索到无关资料；引用编号存在不等于内容得到逐句事实验证。已用注入的模型响应验证成功/失败路径，未使用付费真实模型验证。下一步可用人工标注数据比较词法/向量混合检索，并加入逐句引用核对。

MIT · kenc-yang
