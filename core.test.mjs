import test from 'node:test';
import assert from 'node:assert/strict';
import { tokens, chunkDocument, retrieve, extractAnswer, validateCitations } from './core.mjs';
import { samples } from './samples.mjs';
import { createApp } from './server.mjs';
test('Chinese bigrams and English normalization', () => assert.deepEqual(tokens('支付 API'), ['api', '支付']));
test('chunk offsets preserve original whitespace, CRLF and terminate', () => { const d = { id: 'x', title: 'x', text: '\ufeff  \r\n' + '文'.repeat(1400) + '\r\n ' }; const c = chunkDocument(d); assert.ok(c.length > 1); for (const x of c) assert.equal(x.text, d.text.slice(x.start, x.end)); assert.equal(c.at(-1).end, d.text.length); assert.throws(() => chunkDocument(d, 10, 10)); assert.deepEqual(chunkDocument({ text: '  \r\n' }), []); });
test('BM25 retrieves webhook and refuses unknown vocabulary', () => { const c = samples.flatMap(d => chunkDocument(d)); assert.equal(retrieve('Webhook 签名', c)[0].documentId, 'payments'); assert.equal(retrieve('量子纠缠火星', c).length, 0); });
test('citations must exist in retrieved evidence', () => { assert.equal(validateCitations('答案 [S2]', [{ label: 'S1' }]), false); assert.equal(validateCitations('无来源', [{ label: 'S1' }]), false); assert.equal(validateCitations('答案 [S1]', [{ label: 'S1' }]), true); assert.equal(extractAnswer('x', []).citations.length, 0); });
test('heading-only evidence produces a readable extract', () => { const hits = retrieve('安装', chunkDocument({ id: 'heading', title: 'heading.md', text: '# 安装' })); assert.equal(extractAnswer('安装', hits).answer, '安装 [S1]'); });
test('HTTP model path, citation fallback and input rejection', async () => {
  let output = 'Webhook 验签 [S1]'; const server = createApp({ generate: async () => output }); await new Promise(r => server.listen(0, '127.0.0.1', r));
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const ask = body => fetch(base + '/api/answer', { method: 'POST', body: JSON.stringify(body) });
    const input = { question: 'Webhook 签名', hits: retrieve('Webhook 签名', samples.flatMap(d => chunkDocument(d))) };
    assert.equal((await (await ask(input)).json()).mode, 'model');
    output = '编造 [S999]'; const fallback = await (await ask(input)).json(); assert.equal(fallback.mode, 'extractive'); assert.ok(fallback.warning);
    assert.equal((await ask({ question: [], hits: [] })).status, 400);
    assert.equal((await fetch(base + '/.env')).status, 404);
    assert.equal((await fetch(base + '/api/answer', { method: 'POST', headers: { Origin: 'https://evil.example' }, body: '{}' })).status, 403);
  } finally { await new Promise(r => server.close(r)); }
});
