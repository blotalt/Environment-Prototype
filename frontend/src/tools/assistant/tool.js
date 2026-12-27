// 23. Khmer disaster assistant: answers only from a short list of safety cards, by text or voice.
import { esc } from '../../lib/kit.js';
import { frame } from '../../lib/proto.js';

const CARDS = [
  { id: 'lightning', en: 'Lightning', km: 'រន្ទះ', keys: 'lightning thunder strike រន្ទះ ផ្គរ', say: ['Go inside a solid building or a closed car as soon as you hear thunder.', 'Stay away from open fields, water, lone trees and metal.', 'Wait 30 minutes after the last thunder before going out.'], kh: ['ពេលឮផ្គរលាន់ សូមចូលក្នុងអគាររឹងមាំ ឬរថយន្តបិទជិតភ្លាម។', 'កុំនៅវាលស្រែ ក្នុងទឹក ក្រោមដើមឈើ ឬជិតលោហៈ។', 'រង់ចាំ ៣០ នាទី ក្រោយផ្គរលាន់ចុងក្រោយ ទើបចេញក្រៅ។'] },
  { id: 'flood', en: 'Flood', km: 'ទឹកជំនន់', keys: 'flood flooding water rising river evacuate ទឹកជំនន់ ជំនន់ លិច', say: ['Move to high ground early, before the road is under water.', 'Do not walk or drive through moving water.', 'Turn off the electricity if you can do it while dry. Drink only safe water.'], kh: ['សូមទៅទីទួលឱ្យបានឆាប់ មុនពេលទឹកលិចផ្លូវ។', 'កុំដើរ ឬបើកបរកាត់ទឹកហូរ។', 'បិទភ្លើងអគ្គិសនី បើអាចធ្វើបានដោយសុវត្ថិភាព។ ផឹកតែទឹកស្អាត។'] },
  { id: 'heat', en: 'Extreme heat', km: 'កម្តៅខ្លាំង', keys: 'heat hot sun heatstroke dehydration temperature ក្តៅ កម្តៅ', say: ['Rest in the shade and drink water often. Avoid hard work around midday.', 'Check on older people, babies and people who are pregnant.', 'Confusion or fainting is an emergency. Cool the person with water and get medical help.'], kh: ['សម្រាកក្នុងម្លប់ និងផឹកទឹកឱ្យបានញឹកញាប់។ កុំធ្វើការធ្ងន់ពេលថ្ងៃត្រង់។', 'មើលថែមនុស្សចាស់ ទារក និងស្ត្រីមានផ្ទៃពោះ។', 'បើវង្វេងស្មារតី ឬសន្លប់ សូមធ្វើឱ្យត្រជាក់ដោយទឹក ហើយហៅពេទ្យភ្លាម។'] },
  { id: 'storm', en: 'Storm and strong wind', km: 'ខ្យល់ព្យុះ', keys: 'storm wind typhoon roof ខ្យល់ ព្យុះ', say: ['Go into the strongest building and stay away from windows.', 'Tie down or bring in loose metal sheets before the storm.', 'Do not touch fallen power lines.'], kh: ['ចូលក្នុងអគាររឹងមាំបំផុត ហើយនៅឱ្យឆ្ងាយពីបង្អួច។', 'ចងស័ង្កសី និងវត្ថុរលុងឱ្យជាប់ មុនពេលព្យុះមកដល់។', 'កុំប៉ះខ្សែភ្លើងដែលដាច់ធ្លាក់។'] },
  { id: 'fire', en: 'House fire', km: 'អគ្គិភ័យ', keys: 'fire burning smoke wiring អគ្គិភ័យ ភ្លើងឆេះ ឆេះ ផ្សែង', say: ['Get everyone out first. Do not go back for belongings.', 'Stay low under the smoke.', 'Never put water on an electrical or cooking oil fire.'], kh: ['នាំមនុស្សទាំងអស់ចេញក្រៅមុន។ កុំត្រឡប់ចូលយករបស់របរ។', 'ឱនទាបៗ ក្រោមផ្សែង។', 'កុំប្រើទឹកពន្លត់ភ្លើងដែលឆេះដោយអគ្គិសនី ឬប្រេងឆា។'] },
  { id: 'drought', en: 'Drought', km: 'រាំងស្ងួត', keys: 'drought dry shortage crops រាំងស្ងួត ខ្វះទឹក', say: ['Keep the cleanest water for drinking and cooking.', 'Cover water jars to stop evaporation and mosquitoes.', 'Ask the agriculture office before planting again.'], kh: ['ទុកទឹកស្អាតបំផុតសម្រាប់ផឹក និងចម្អិនអាហារ។', 'គ្របពាងទឹក ដើម្បីកុំឱ្យហួត និងការពារមូស។', 'សូមសួរមន្ត្រីកសិកម្ម មុនពេលដាំម្តងទៀត។'] },
  { id: 'bank', en: 'Riverbank collapse', km: 'បាក់ច្រាំង', keys: 'riverbank bank collapse erosion crack landslide បាក់ច្រាំង ច្រាំង', say: ['If you see new cracks in the ground, leave at once.', 'Keep people and animals back from the edge.', 'Tell the village chief and warn your neighbours.'], kh: ['បើឃើញស្នាមប្រេះថ្មីលើដី សូមចាកចេញភ្លាម។', 'កុំឱ្យមនុស្ស និងសត្វនៅជិតមាត់ច្រាំង។', 'ប្រាប់មេភូមិ និងអ្នកជិតខាង។'] },
  { id: 'health', en: 'Illness after a flood', km: 'ជំងឺក្រោយទឹកជំនន់', keys: 'sick disease diarrhoea diarrhea dengue mosquito fever ជំងឺ រាគ គ្រុនឈាម គ្រុន មូស', say: ['Boil or treat drinking water, and wash hands with soap.', 'For diarrhoea, drink oral rehydration solution. Get help if there is blood, or if a child is very weak.', 'For high fever, go to a health centre. Empty standing water where mosquitoes breed.'], kh: ['ដាំទឹកឱ្យពុះមុនផឹក ហើយលាងដៃនឹងសាប៊ូ។', 'បើរាគ សូមផឹកទឹកអូរ៉ាលីត។ ទៅរកពេទ្យ បើមានឈាម ឬកុមារខ្សោយខ្លាំង។', 'បើក្តៅខ្លួនខ្លាំង សូមទៅមណ្ឌលសុខភាព។ ចាក់ទឹកដក់ចោល ដើម្បីកុំឱ្យមូសពង។'] },
];
// Khmer has no spaces between words, so a Khmer key matches anywhere; an English key must start a word.
export function find(q) {
  const t = q.toLowerCase().normalize('NFC');
  const hits = CARDS.map((c) => [c, c.keys.split(' ').reduce((s, k) => s + (/[a-z]/.test(k) ? new RegExp(`\\b${k}`).test(t) : t.includes(k)) * k.length, 0)]).filter((x) => x[1]);
  return hits.sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}
export function mount(root) {
  const $ = frame(root, {
    title: 'What should I do right now?',
    kind: 'form',
    what: 'Eight fixed safety cards. It never makes up an answer.',
    problem: 'In an emergency people need short, trusted advice in Khmer, and many prefer to listen, not read.',
    solution: 'Ask in Khmer or English, by typing or speaking. It finds the right card, or says it does not know.',
    body: `<form id="f" class="bar"><label style="flex:1 1 280px">Ask in Khmer or English<input type="text" id="q" maxlength="300" placeholder="I hear thunder / ឮផ្គរលាន់" autocomplete="off"></label><button>Ask</button><button type="button" id="mic">Speak in Khmer</button></form><div class="seg">${CARDS.map((c) => `<button type="button" data-c="${c.id}">${c.en} <span lang="km" class="km">${c.km}</span></button>`).join('')}</div><div id="ans" aria-live="polite" style="margin-top:20px"></div>`,
    limits: [
      'The Khmer text is a draft and has not been checked. A fluent speaker and a safety expert must approve every card before anyone relies on it.',
      'It matches key words and does not understand full sentences.',
      'Khmer speech depends on the browser and phone. When you press Speak, the browser may send your voice to its maker’s servers.',
      'In danger, call for help and follow local officials first.',
    ],
    sources: 'Advice follows common public safety guidance and is written for this prototype. For evidence from papers, use the <a href="#research">research assistant</a>.',
  });
  let card = null;
  const can = 'speechSynthesis' in window;
  function show(c, q) {
    card = c;
    $('ans').innerHTML = c
      ? `<div class="cols"><section lang="km" class="km"><h2>${c.km}</h2><ul>${c.kh.map((x) => `<li>${x}</li>`).join('')}</ul></section><section><h2>${c.en}</h2><ul>${c.say.map((x) => `<li>${x}</li>`).join('')}</ul></section></div>${can ? '<p class="seg" style="margin-top:14px"><button type="button" data-say="km">Listen in Khmer</button><button type="button" data-say="en">Listen in English</button></p><p id="voice" class="dim"></p>' : ''}`
      : `<p class="note"><b>I do not have a checked answer for “${esc(q)}”.</b> Choose a topic above, or ask your village chief or the 1294 service.<br><span lang="km" class="km">ខ្ញុំមិនមានចម្លើយទេ។ សូមជ្រើសរើសប្រធានបទខាងលើ។</span></p>`;
  }
  $('f').onsubmit = (e) => {
    e.preventDefault();
    const q = $('q').value.trim();
    if (q) show(find(q), q);
  };
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b?.dataset.c) show(CARDS.find((c) => c.id === b.dataset.c));
    if (b?.dataset.say && card) {
      const kh = b.dataset.say === 'km',
        v = speechSynthesis.getVoices().find((x) => x.lang.toLowerCase().startsWith(b.dataset.say));
      speechSynthesis.cancel();
      if (kh && !v) return ($('voice').textContent = 'This device has no Khmer voice. Recorded audio would fix that.');
      const u = new SpeechSynthesisUtterance((kh ? card.kh : card.say).join(' '));
      u.lang = kh ? 'km-KH' : 'en-US';
      if (v) u.voice = v;
      speechSynthesis.speak(u);
    }
  });
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  $('mic').hidden = !Rec;
  $('mic').onclick = () => {
    const r = new Rec();
    r.lang = 'km-KH';
    $('mic').textContent = 'Listening…';
    r.onresult = (e) => {
      $('q').value = e.results[0][0].transcript;
      show(find($('q').value), $('q').value);
    };
    r.onerror = () => ($('ans').innerHTML = '<p class="note">I could not hear that. Type the question or choose a topic.</p>');
    r.onend = () => ($('mic').textContent = 'Speak in Khmer');
    r.start();
  };
}
