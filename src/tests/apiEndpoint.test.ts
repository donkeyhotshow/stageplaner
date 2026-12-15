// Test for express API endpoint /api/generate-scenery
import express from 'express';
import { parseSemanticScenery } from '../utils/aiSceneryParser';

let passed = 0;
let total = 0;

function assert(condition: boolean, msg: string) {
  total++;
  if (condition) {
    console.log(`  ✅ PASS: ${msg}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${msg}`);
    process.exitCode = 1;
  }
}

console.log('\n--- API ENDPOINT SIMULATION & VALIDATION TEST ---');

// Validate empty prompt
function testEndpointHandler(body: any): { status: number; data: any } {
  const { prompt } = body;
  if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
    return { status: 400, data: { error: 'Промпт не може бути порожнім. Введіть опис декорації.' } };
  }
  const cleanPrompt = prompt.trim();
  const lettersOnly = cleanPrompt.replace(/[^a-zA-Zа-яА-ЯіІїЇєЄґҐ]/g, '');
  if (lettersOnly.length < 2) {
    return { status: 400, data: { error: 'Запит повинен містити осмислений текстовий опис предмета сцени.' } };
  }
  const items = parseSemanticScenery(cleanPrompt);
  return { status: 200, data: { items } };
}

// 1. Empty body
const res1 = testEndpointHandler({});
assert(res1.status === 400, 'API: empty body returns 400');

// 2. Whitespace only
const res2 = testEndpointHandler({ prompt: '    ' });
assert(res2.status === 400, 'API: whitespace-only returns 400');

// 3. Numbers only
const res3 = testEndpointHandler({ prompt: '123456 !!!' });
assert(res3.status === 400, 'API: numbers and punctuation only returns 400');

// 4. Valid prompt: Scenario A
const res4 = testEndpointHandler({ prompt: 'Большой дубовый стол 2.2 × 1 м' });
assert(res4.status === 200, 'API: valid prompt returns 200');
assert(Array.isArray(res4.data.items) && res4.data.items.length === 1, 'API: items array has 1 element');
const item = res4.data.items[0];
assert(item.name.length > 0, 'API: item has name');
assert(item.width === 2.2 && item.depth === 1.0, 'API: item dimensions match');
assert(typeof item.color === 'string' && item.color.startsWith('#'), 'API: valid hex color');
assert(typeof item.weight === 'number' && item.weight > 0, 'API: valid positive weight');
assert(['furniture', 'structure', 'textile', 'scenery'].includes(item.category), 'API: valid category enum');

console.log(`\nAPI Test Results: ${passed} / ${total} Passed!\n`);
