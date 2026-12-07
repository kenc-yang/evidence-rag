import assert from 'node:assert/strict';
import { chunkDocument, retrieve } from './core.mjs';
import { samples } from './samples.mjs';
const cases = [['Webhook 如何验签', 'payments'], ['重复事件如何幂等处理', 'payments'], ['冻结会话配置快照', 'snapshot'], ['JSON 解析失败怎么办', 'snapshot'], ['存储上传凭证有效期', 'storage'], ['projectId 文件隔离', 'storage'], ['签名失败怎么排查', 'payments'], ['模型请求失败状态', 'snapshot'], ['记录供应商审计日志', 'storage'], ['星际航行量子纠缠', null]];
const chunks = samples.flatMap(d => chunkDocument(d)); let passed = 0;
for (const [question, expected] of cases) { const actual = retrieve(question, chunks)[0]?.documentId || null; const ok = actual === expected; if (ok) passed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${question} -> ${actual}`); }
console.log(`Top-1 / refusal fixtures: ${passed}/${cases.length}. Synthetic fixtures, not a production benchmark.`);
assert.equal(passed, cases.length);
