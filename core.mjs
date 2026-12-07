export function tokens(text) {
  const clean = String(text).toLowerCase();
  const words = clean.match(/[a-z0-9_]+/g) || [];
  for (const run of clean.match(/[\u4e00-\u9fff]+/g) || []) {
    if (run.length === 1) words.push(run);
    for (let i = 0; i < run.length - 1; i++) words.push(run.slice(i, i + 2));
  }
  return words;
}

export function chunkDocument(doc, maxLength = 420, overlap = 60) {
  if (maxLength <= overlap || overlap < 0) throw new Error('Invalid chunk configuration');
  const text = String(doc.text);
  if (!text.trim()) return [];
  const chunks = [];
  for (let start = 0; start < text.length;) {
    let end = Math.min(start + maxLength, text.length);
    if (end < text.length) {
      const stop = Math.max(text.lastIndexOf('\n', end), text.lastIndexOf('。', end));
      if (stop > start + maxLength / 2) end = stop + 1;
    }
    chunks.push({ id: `${doc.id}:${chunks.length + 1}`, documentId: doc.id, title: doc.title, text: text.slice(start, end), start, end });
    if (end === text.length) break;
    start = end - overlap;
  }
  return chunks;
}

export function retrieve(question, chunks, limit = 4) {
  const query = [...new Set(tokens(question))];
  if (!query.length || !chunks.length) return [];
  const corpus = chunks.map(chunk => tokens(chunk.text));
  const average = corpus.reduce((n, list) => n + list.length, 0) / corpus.length || 1;
  const df = new Map(query.map(term => [term, corpus.filter(list => list.includes(term)).length]));
  const ranked = chunks.map((chunk, index) => {
    const terms = corpus[index];
    let score = 0;
    const matched = [];
    for (const term of query) {
      const tf = terms.filter(value => value === term).length;
      if (!tf) continue;
      matched.push(term);
      const idf = Math.log(1 + (chunks.length - df.get(term) + 0.5) / (df.get(term) + 0.5));
      score += idf * tf * 2.2 / (tf + 1.2 * (0.25 + 0.75 * terms.length / average));
    }
    return { ...chunk, score, matched };
  }).filter(chunk => chunk.score > 0).sort((a, b) => b.score - a.score);
  return ranked.filter(chunk => chunk.score >= ranked[0].score * 0.15).slice(0, limit);
}

export function extractAnswer(question, hits) {
  if (!hits.length) return { answer: '知识库中没有找到相关依据，请补充资料或换一种问法。', citations: [], mode: 'extractive' };
  const query = new Set(tokens(question));
  const citations = hits.map((hit, i) => ({ ...hit, label: `S${i + 1}` }));
  const answer = citations.slice(0, 3).map(hit => {
    const lines = hit.text.split(/(?<=[。！？\n])/).filter(line => line.trim() && !/^\s*#/.test(line));
    const ranked = lines.map((line, i) => ({ line, i, score: tokens(line).filter(t => query.has(t)).length })).filter(item => item.score > 0).sort((a, b) => b.score - a.score);
    const excerpt = ranked.slice(0, 2).sort((a, b) => a.i - b.i).map(item => item.line.trim()).join(' ') || hit.text.replace(/^\s*#+\s*/gm, '').trim().slice(0, 240);
    return `${excerpt} [${hit.label}]`;
  }).join('\n\n');
  return { answer, citations, mode: 'extractive' };
}

export function validateCitations(answer, citations) {
  const used = [...String(answer).matchAll(/\[(S\d+)\]/g)].map(match => match[1]);
  return used.length > 0 && used.every(label => citations.some(c => c.label === label));
}
