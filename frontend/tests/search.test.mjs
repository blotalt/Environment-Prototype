// node tests/search.test.mjs : does search find the right paper for 12 hand-written questions?
import { readFileSync } from 'node:fs';
import { buildIndex, search } from '../src/lib/search.js';

const read = (f) => JSON.parse(readFileSync(new URL(`../../data/${f}`, import.meta.url)));
const titles = Object.fromEntries(read('papers.json').papers.map((p) => [p[0], p[1]]));
const index = buildIndex(read('passages.json'), (id) => titles[id]);
const cases = [
  ['How do dams change rice yields?', 'P0008'],
  ['Does flooding affect the fish catch in Tonle Sap?', 'P0146 P0152'],
  ['What happens to child diarrhoea after floods?', 'P0326 P0246 P0741'],
  ['How accurate are Mekong River Commission flood forecasts?', 'P0317'],
  ['How do health centres cope with floods?', 'P0134 P0201'],
  ['Why did Angkor collapse?', 'P0635'],
  ['Do farmers copy their neighbours when adapting to drought?', 'P0024'],
  ['Which households are hurt by river bank erosion?', 'P0080'],
  ['How should roads be built in flood plains?', 'P0362'],
  ['What is the national plan for disaster risk reduction?', 'P0385'],
  ['How will heat stress change in Southeast Asia?', 'P0484 P0464'],
  ['What do dykes in the Vietnamese delta do to water levels downstream?', 'P0591'],
];
let first = 0;
let top8 = 0;
for (const [question, expected] of cases) {
  const rank = search(index, question).findIndex((hit) => expected.includes(hit.id));
  first += rank === 0;
  top8 += rank >= 0;
  if (rank !== 0) console.log(rank < 0 ? 'MISSING' : `rank ${rank + 1}`, question);
}
console.log(`right paper first: ${first} of ${cases.length}, in top 8: ${top8} of ${cases.length}`);
if (first < 11 || top8 < 12) process.exit(1);
