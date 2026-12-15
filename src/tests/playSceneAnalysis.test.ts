import assert from 'node:assert/strict';
import { analyzePlayText } from '../utils/playSceneAnalysis.ts';

assert.deepEqual(analyzePlayText(' \n '), { scenes: [], characters: [], detectedHeadings: false });

const source = 'НАЗВА ПʼЄСИ\nПролог\nВедуча: Вечір.\nДія I\nЯва 1. Корчма\nМарко (тихо): Чуєш?\nОдарка: Так.\nПримітка: Світло.\nЯва друга\nМАРКО: Йду!\nЕпілог\nВедуча: Кінець.';
const result = analyzePlayText(source);
assert.deepEqual(result.scenes.map(s => s.title), ['Пролог', 'Ява 1. Корчма', 'Ява друга', 'Епілог']);
assert.deepEqual(result.scenes.map(s => s.characters), [['Ведуча'], ['Марко', 'Одарка'], ['МАРКО'], ['Ведуча']]);
assert.deepEqual(result.characters, ['Ведуча', 'Марко', 'Одарка']);
assert.equal(result.scenes.map(s => s.text).join('\n'), source);
assert.equal(result.detectedHeadings, true);

assert.deepEqual(analyzePlayText('Act II\nScene 1 — Outside\nALEX: Hey!\nScene 2\nSam: Hi.').scenes.map(s => s.title), ['Scene 1 — Outside', 'Scene 2']);
assert.deepEqual(analyzePlayText('Действие второе\nМаша: Привет.\nЭпилог').scenes.map(s => s.title), ['Действие второе', 'Эпилог']);
assert.deepEqual(analyzePlayText('Одарка: Вітаю.\nНа сцену виходять музики.').scenes, [{title: 'Сцена 1', text: 'Одарка: Вітаю.\nНа сцену виходять музики.', characters: ['Одарка']}]);
assert.equal(analyzePlayText('Сцена змінилася.').detectedHeadings, false);
console.log('Play scene analysis tests passed');

