import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readModels, presets, highlights, changeModel } from '../../js/core/comparison.js';
import { COMPARE_MODELS } from '../../js/data/products.js';

test('сравнение принимает от двух до трёх разных смартфонов и обрабатывает старые ссылки', () => {
  assert.deepEqual(readModels('0x7,0x7,0x7t1,unknown,0x6q'), ['0x7', '0x6q']);
  assert.deepEqual(readModels('0x7plus'), ['0x7plus', '0x7']);
  assert.deepEqual(readModels('0x0,0x1,0x2,0x3e'), ['0x0', '0x1', '0x2']);
  assert.deepEqual(readModels('constructor,0x6texas'), readModels(null));
  for (const [, ids] of presets) {
    assert.equal(new Set(ids).size, 3);
    assert.ok(ids.every(id => COMPARE_MODELS.includes(id)));
    assert.deepEqual(readModels(ids.join(',')), ids);
  }
});

test('выбор уже показанного телефона меняет модели местами, новый телефон заменяет только один', () => {
  const source = ['0x7', '0x7e', '0x6q'];
  assert.deepEqual(changeModel(source, 1, '0x7'), ['0x7e', '0x7', '0x6q']);
  assert.deepEqual(changeModel(source, 1, '0x7plus'), ['0x7', '0x7plus', '0x6q']);
  assert.deepEqual(changeModel(source.slice(0, 2), 2, '0x6q'), source);
});

test('лучшие значения подсвечиваются только при наличии числовых различий', () => {
  assert.deepEqual(highlights('Частота', ['1–120 Гц', '1–165 Гц']), ['', 'Выше частота']);
  assert.deepEqual(highlights('Зарядка', ['20 Вт', '20 Вт', '—']), []);
  assert.deepEqual(highlights('Толщина · вес', ['3,333 мм · 99 г', '7,8 мм · 218 г']), ['Легче', '']);
});
