import { COMPARE_MODELS } from '../data/products.js';

export const presets = [
  ['Новый 0X8', ['0x8', '0x7', '0x7plus']],
  ['Серия 0X7', ['0x7plus', '0x7', '0x7l1']],
  ['Флагманы', ['0x6ultra', '0x5halo', '0x6plus']],
  ['Недорогие', ['0x7e', '0x010', '0x6q']],
  ['Складные', ['0x6ultra', 'moth2', '0x5halo']],
  ['Модульные Q', ['0x6q', '0x4q', '0x2q']],
  ['Эволюция Plus', ['0x7plus', '0x6plus', '0x7']],
  ['Essential', ['0x7e', '0x6e', '0x010']],
  ['Серия 0X6', ['0x6ultra', '0x6', '0x6q']],
  ['0X6 и Plus', ['0x6', '0x6plus', '0x7e']],
  ['Десять лет OY', ['0x010', '0x0', '0x6']],
];

// Внешние ссылки могут содержать произвольные ключи, в том числе не телефоны.
export function readModels(value) {
  const valid = value?.split(',').filter(id => COMPARE_MODELS.includes(id));
  const result = [...new Set(valid)].slice(0, 3);
  if (!result.length) return [...presets[0][1]];
  if (result.length === 1) result.push(result[0] === '0x8' ? '0x7' : '0x8');
  return result;
}

export function changeModel(ids, index, next) {
  const result = [...ids];
  const other = result.indexOf(next);
  if (other !== -1) result[other] = result[index];
  result[index] = next;
  return result;
}

const rules = {
  'Аккумулятор': [/(\d+)\s*мАч/, 'Больше ёмкость'],
  'Зарядка': [/(\d+)\s*Вт/, 'Выше мощность'],
  'Яркость': [/([\d,]+)\s*нит/, 'Ярче'],
  'Частота': [/(\d+)\s*Гц/, 'Выше частота'],
  'Толщина · вес': [/(\d+)\s*г(?![а-я])/, 'Легче', Math.min],
  'Обновления · гарантия': [/(\d+)\s*лет/, 'Дольше поддержка'],
};

export function highlights(label, values) {
  if (!rules[label]) return [];
  const [pattern, text, best = Math.max] = rules[label];
  const numbers = values.map(value => Number(value.match(pattern)?.[1]?.replace(',', '.')));
  const known = numbers.filter(Number.isFinite);
  if (new Set(known).size < 2) return [];
  const top = best(...known);
  return numbers.map(n => n === top ? text : '');
}
