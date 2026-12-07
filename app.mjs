import { chunkDocument, retrieve, extractAnswer } from './core.mjs?v=20261207.3';
import { samples } from './samples.mjs';
const $ = selector => document.querySelector(selector);
let docs, result, backend = false;
try { const data = JSON.parse(localStorage.getItem('evidence-docs')); docs = Array.isArray(data) && data.length <= 20 && data.every(d => typeof d.text === 'string' && typeof d.title === 'string' && typeof d.id === 'string') ? data : structuredClone(samples); } catch { docs = structuredClone(samples); }
function renderDocs() {
  $('#documents').replaceChildren();
  for (const doc of docs) {
    const row = document.createElement('div'); row.className = 'doc';
    const content = document.createElement('div'), title = document.createElement('strong'), meta = document.createElement('small'), remove = document.createElement('button');
    title.textContent = doc.title; meta.textContent = `${chunkDocument(doc).length} 个片段 · ${doc.text.length} 字符`;
    remove.textContent = '×'; remove.setAttribute('aria-label', `删除 ${doc.title}`);
    remove.onclick = () => { docs = docs.filter(d => d.id !== doc.id); save(); };
    content.append(title, meta); row.append(content, remove); $('#documents').append(row);
  }
  $('#doc-count').textContent = `${docs.length} DOCS`;
}
function save() { try { localStorage.setItem('evidence-docs', JSON.stringify(docs)); } catch { $('#notice').textContent = '浏览器存储已满，本次资料只保留到刷新前。'; } renderDocs(); clearResult(); }
function clearResult() { result = null; $('#answer').textContent = '资料已更新，请重新提问。'; $('#sources').replaceChildren(); $('#hit-count').textContent = '0 段'; $('#export').disabled = true; }
$('#reset').onclick = () => { docs = structuredClone(samples); save(); };
$('#upload').onchange = async event => {
  for (const file of event.target.files) {
    if (!/\.(txt|md|markdown)$/i.test(file.name) || file.size > 1024 * 1024 || docs.length >= 20) { $('#notice').textContent = '跳过文件：仅支持 1 MB 内 TXT / Markdown，最多 20 份。'; continue; }
    const text = await file.text();
    if (text.trim()) docs.push({ id: crypto.randomUUID(), title: file.name, text });
  }
  save(); event.target.value = '';
};
function renderAnswer() {
  $('#answer').textContent = result.answer;
  $('#sources').replaceChildren();
  for (const hit of result.citations) {
    const details = document.createElement('details'), summary = document.createElement('summary'), meta = document.createElement('div'), text = document.createElement('p');
    details.className = 'source'; details.id = hit.label; details.open = true;
    summary.textContent = `[${hit.label}] ${hit.title}`; meta.className = 'meta'; meta.textContent = `字符 ${hit.start + 1}–${hit.end} · BM25 ${hit.score.toFixed(3)}`; text.textContent = hit.text;
    details.append(summary, meta, text); $('#sources').append(details);
  }
  $('#hit-count').textContent = `${result.citations.length} 段`;
  $('#export').disabled = false;
}
$('#ask').onsubmit = async event => {
  event.preventDefault(); const question = $('#question').value.trim(); if (!question) return;
  $('#submit').disabled = true; $('#notice').textContent = '';
  const hits = retrieve(question, docs.flatMap(d => chunkDocument(d)));
  result = { ...extractAnswer(question, hits), question };
  if (backend && hits.length) {
    try {
      const response = await fetch('./api/answer', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question, hits }), signal: AbortSignal.timeout(25000) });
      const payload = await response.json(); if (!response.ok) throw new Error(payload.error || '模型请求失败');
      result = { ...payload, question }; $('#mode').textContent = payload.mode === 'model' ? '模型生成 · 引用已校验' : '原文摘录模式';
      if (payload.warning) $('#notice').textContent = payload.warning;
    } catch (error) { $('#notice').textContent = `模型暂不可用，已回退原文摘录：${error.message}`; }
  }
  renderAnswer(); $('#submit').disabled = false;
};
document.querySelectorAll('[data-q]').forEach(button => button.onclick = () => { $('#question').value = button.dataset.q; $('#ask').requestSubmit(); });
$('#export').onclick = () => {
  const text = `# ${result.question}\n\n${result.answer}\n\n## 来源\n\n` + result.citations.map(c => `### [${c.label}] ${c.title}\n字符 ${c.start + 1}-${c.end}\n\n${c.text}`).join('\n\n');
  const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown;charset=utf-8' })); const link = document.createElement('a'); link.href = url; link.download = 'evidence-answer.md'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
};
renderDocs();
if (['localhost', '127.0.0.1'].includes(location.hostname)) fetch('./api/health').then(r => r.ok ? r.json() : null).then(data => { backend = Boolean(data?.modelConfigured); if (backend) $('#mode').textContent = '模型增强已就绪'; }).catch(() => {});
