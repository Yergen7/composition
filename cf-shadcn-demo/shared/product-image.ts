// Рисует картинку товара (SVG): значок по виду товара, бренд сверху и главная характеристика снизу.
// Это иллюстрации, а не фотографии. Используется Worker'ом и скриптом scripts/upload-images.ts.

type Item = { name: string; category: string; color?: string }

// Значки нарисованы в поле 100×100. body — цвет корпуса, заданный в colors().
const icons = {
  laptopScreen: `<rect x="12" y="20" width="76" height="52" rx="3" class="body"/><rect x="17" y="25" width="66" height="42" class="screen"/><rect x="40" y="72" width="20" height="6" class="gold"/><path d="M24 58l18-24h8L32 58z" class="shine"/>`,
  motherboard: `<rect x="16" y="12" width="68" height="76" rx="3" class="pcb"/><rect x="30" y="22" width="26" height="26" rx="2" class="metal"/><rect x="62" y="20" width="4" height="40" class="dark"/><rect x="70" y="20" width="4" height="40" class="dark"/><rect x="22" y="58" width="36" height="5" class="dark"/><rect x="22" y="69" width="36" height="4" class="dark"/><circle cx="72" cy="74" r="7" class="metal"/><rect x="16" y="20" width="6" height="22" class="metal"/>`,
  cpu: `<path d="M30 10v10M42 10v10M54 10v10M66 10v10M30 80v10M42 80v10M54 80v10M66 80v10M10 30h10M10 42h10M10 54h10M10 66h10M80 30h10M80 42h10M80 54h10M80 66h10" class="pin"/><rect x="20" y="20" width="60" height="60" rx="5" class="pcb"/><rect x="31" y="31" width="38" height="38" rx="3" class="metal"/><path d="M38 44h24M38 52h16" class="line"/>`,
  fan: `<rect x="14" y="14" width="72" height="72" rx="9" class="body"/><circle cx="50" cy="50" r="31" class="dark"/><g class="light"><path d="M50 50C46 32 56 21 68 27c-2 10-9 17-18 23z"/><path d="M50 50c18-4 29 6 23 18-10-2-17-9-23-18z"/><path d="M50 50c4 18-6 29-18 23 2-10 9-17 18-23z"/><path d="M50 50C32 54 21 44 27 32c10 2 17 9 23 18z"/></g><circle cx="50" cy="50" r="8" class="metal"/><g class="metal"><circle cx="22" cy="22" r="3"/><circle cx="78" cy="22" r="3"/><circle cx="22" cy="78" r="3"/><circle cx="78" cy="78" r="3"/></g>`,
  cpuCooler: `<path d="M18 16h64M18 24h64M18 32h64M18 40h64M18 48h64M18 56h64M18 64h64" class="fin"/><rect x="34" y="68" width="32" height="12" class="metal"/><rect x="24" y="80" width="52" height="6" rx="2" class="dark"/><circle cx="50" cy="40" r="24" class="body"/><path d="M50 40c-3-13 5-20 13-15-2 7-7 12-13 15zm0 0c13-3 20 5 15 13-7-2-12-7-15-13zm0 0c3 13-5 20-13 15 2-7 7-12 13-15zm0 0c-13 3-20-5-15-13 7 2 12 7 15 13z" class="light"/><circle cx="50" cy="40" r="5" class="metal"/>`,
  paste: `<g transform="rotate(45 50 50)"><rect x="39" y="22" width="22" height="50" rx="3" class="light"/><rect x="39" y="36" width="22" height="24" class="body"/><rect x="44" y="72" width="12" height="8" class="metal"/><path d="M48 80h4l-2 12z" class="dark"/><rect x="45" y="10" width="10" height="12" class="metal"/><rect x="36" y="6" width="28" height="6" rx="2" class="dark"/></g>`,
  pad: `<path d="M20 30l44-10 18 44-44 12z" class="metal"/><path d="M16 36l50-6 12 46-50 6z" class="body"/><path d="M28 46l30-4M31 56l30-4M34 66l30-4" class="line"/>`,
  ram: `<rect x="8" y="32" width="84" height="34" rx="2" class="pcb"/><g class="dark"><rect x="15" y="40" width="14" height="18"/><rect x="34" y="40" width="14" height="18"/><rect x="53" y="40" width="14" height="18"/><rect x="72" y="40" width="13" height="18"/></g><path d="M12 72h32M52 72h36" class="contacts"/>`,
  ssd: `<rect x="24" y="10" width="52" height="80" rx="6" class="body"/><rect x="31" y="22" width="38" height="34" rx="3" class="light"/><path d="M37 34h26M37 43h18" class="line"/><rect x="36" y="78" width="28" height="7" class="gold"/>`,
  m2: `<rect x="10" y="36" width="80" height="28" rx="2" class="pcb"/><rect x="20" y="41" width="22" height="18" class="dark"/><rect x="48" y="41" width="28" height="18" class="light"/><path d="M90 40v20" class="contacts"/><circle cx="12" cy="50" r="5" class="gold"/>`,
  externalDisk: `<rect x="24" y="12" width="52" height="68" rx="9" class="body"/><circle cx="50" cy="36" r="15" class="light"/><circle cx="50" cy="36" r="4" class="metal"/><circle cx="50" cy="68" r="3" class="accent"/><path d="M50 80v8c0 5 8 5 16 5h12" class="cable"/>`,
  diskAdapter: `<rect x="14" y="44" width="72" height="34" rx="6" class="body"/><rect x="30" y="14" width="40" height="40" rx="3" class="metal"/><circle cx="50" cy="30" r="10" class="light"/><rect x="22" y="52" width="56" height="5" class="dark"/><circle cx="24" cy="68" r="3" class="accent"/><circle cx="34" cy="68" r="3" class="light"/>`,
  bracket: `<path d="M16 24h68v8H26v44h58v8H16z" class="metal"/><rect x="32" y="38" width="48" height="32" rx="3" class="body"/><g class="dark"><circle cx="21" cy="42" r="2"/><circle cx="21" cy="66" r="2"/></g>`,
  gpu: `<rect x="10" y="26" width="8" height="56" class="metal"/><rect x="18" y="30" width="74" height="36" rx="5" class="body"/><circle cx="55" cy="48" r="15" class="dark"/><path d="M55 48c-2-9 4-13 9-10-1 5-5 8-9 10zm0 0c9-2 13 4 10 9-5-1-8-5-10-9zm0 0c2 9-4 13-9 10 1-5 5-8 9-10zm0 0c-9 2-13-4-10-9 5 1 8 5 10 9z" class="light"/><path d="M26 70h40" class="contacts"/>`,
  flash: `<rect x="34" y="36" width="32" height="52" rx="7" class="body"/><rect x="38" y="16" width="24" height="20" class="metal"/><g class="dark"><rect x="43" y="22" width="5" height="6"/><rect x="52" y="22" width="5" height="6"/></g><circle cx="50" cy="76" r="5" class="light"/>`,
  memoryCard: `<path d="M26 14h36l12 12v60H26z" class="body"/><path d="M33 20v12M41 20v12M49 20v12M57 20v12" class="contacts"/><rect x="33" y="48" width="34" height="28" rx="3" class="light"/><path d="M39 58h22M39 67h14" class="line"/>`,
  cardReader: `<rect x="28" y="30" width="44" height="58" rx="8" class="body"/><rect x="38" y="12" width="24" height="18" class="metal"/><rect x="36" y="46" width="28" height="5" class="dark"/><rect x="40" y="60" width="20" height="5" class="dark"/><circle cx="50" cy="76" r="3" class="accent"/>`,
  pcCase: `<rect x="24" y="8" width="52" height="82" rx="4" class="body"/><rect x="30" y="16" width="30" height="62" rx="2" class="glass"/><circle cx="45" cy="34" r="10" class="ring"/><circle cx="45" cy="60" r="10" class="ring"/><circle cx="68" cy="18" r="3" class="accent"/><path d="M66 30v30" class="line"/><g class="dark"><rect x="28" y="90" width="8" height="5"/><rect x="64" y="90" width="8" height="5"/></g>`,
  psu: `<rect x="12" y="24" width="76" height="54" rx="4" class="body"/><circle cx="42" cy="51" r="22" class="dark"/><path d="M20 51h44M42 29v44M27 36l30 30M57 36L27 66" class="line"/><rect x="70" y="34" width="12" height="16" rx="2" class="light"/><circle cx="76" cy="66" r="4" class="accent"/>`,
  charger: `<rect x="26" y="28" width="48" height="50" rx="9" class="body"/><path d="M39 28V12M61 28V12" class="pin"/><path d="M54 40L40 56h9l-3 14 15-18h-10z" class="accent"/><path d="M50 78v6c0 8 20 8 28 4" class="cable"/>`,
  keyboard: `<rect x="6" y="28" width="88" height="44" rx="6" class="body"/><g class="light">${keys(12, 36, 9, 3)}<rect x="30" y="60" width="40" height="6" rx="1"/></g>`,
  keyboardMouse: `<rect x="4" y="26" width="64" height="40" rx="5" class="body"/><g class="light">${keys(10, 33, 6, 3)}<rect x="22" y="55" width="28" height="5" rx="1"/></g><rect x="73" y="42" width="22" height="34" rx="11" class="body"/><path d="M84 43v13M74 56h20" class="line"/>`,
  mouse: `<rect x="28" y="20" width="44" height="70" rx="22" class="body"/><path d="M50 21v30M29 51h42" class="line"/><rect x="46" y="28" width="8" height="15" rx="4" class="accent"/><path d="M50 20c0-12 14-6 18-14" class="cable"/>`,
  wirelessMouse: `<rect x="28" y="30" width="44" height="62" rx="22" class="body"/><path d="M50 31v28M29 59h42" class="line"/><rect x="46" y="38" width="8" height="14" rx="4" class="accent"/><path d="M38 20q12-11 24 0M44 26q6-5 12 0" class="signal"/>`,
  monitor: `<rect x="8" y="16" width="84" height="54" rx="4" class="body"/><rect x="12" y="20" width="76" height="44" class="screen"/><path d="M20 56l20-28h9L29 56z" class="shine"/><rect x="45" y="70" width="10" height="12" class="metal"/><rect x="30" y="82" width="40" height="6" rx="2" class="dark"/>`,
  monitorArm: `<rect x="14" y="82" width="34" height="8" rx="2" class="dark"/><path d="M30 82V46l26-14 14 12" class="arm"/><g class="metal"><circle cx="30" cy="46" r="6"/><circle cx="56" cy="32" r="6"/></g><rect x="62" y="34" width="26" height="30" rx="3" class="body"/><g class="light"><circle cx="69" cy="42" r="2"/><circle cx="81" cy="42" r="2"/><circle cx="69" cy="56" r="2"/><circle cx="81" cy="56" r="2"/></g>`,
  usbLan: `<rect x="34" y="32" width="36" height="44" rx="6" class="body"/><rect x="42" y="44" width="20" height="18" class="dark"/><rect x="47" y="44" width="10" height="5" class="gold"/><path d="M52 76v6c0 8-20 8-30 0" class="cable"/><rect x="10" y="68" width="16" height="12" rx="2" class="metal"/>`,
  networkCard: `<rect x="12" y="22" width="8" height="62" class="metal"/><rect x="20" y="34" width="68" height="34" class="pcb"/><rect x="42" y="42" width="18" height="18" class="dark"/><rect x="20" y="40" width="14" height="20" class="metal"/><path d="M32 73h40" class="contacts"/>`,
  switchBox: `<rect x="6" y="36" width="88" height="32" rx="4" class="body"/><g class="dark">${ports(13, 50)}</g><g class="accent">${[16, 27, 38, 49, 60, 71, 82].map((x) => `<circle cx="${x}" cy="43" r="2"/>`).join('')}</g>`,
  router: `<path d="M22 54L14 18M50 54V14M78 54l8-36" class="antenna"/><rect x="10" y="54" width="80" height="26" rx="7" class="body"/><g class="accent"><circle cx="24" cy="67" r="3"/><circle cx="36" cy="67" r="3"/><circle cx="48" cy="67" r="3"/></g><path d="M62 67h18" class="line"/>`,
  wifiUsb: `<rect x="34" y="50" width="32" height="34" rx="5" class="body"/><rect x="39" y="84" width="22" height="10" class="metal"/><path d="M22 34q28-26 56 0M32 42q18-16 36 0M42 49q8-6 16 0" class="signal"/>`,
  connector: `<rect x="30" y="18" width="40" height="44" rx="3" class="glass"/><path d="M36 20v18M42 20v18M48 20v18M54 20v18M60 20v18M64 20v18" class="contacts"/><rect x="40" y="62" width="20" height="12" class="light"/><rect x="42" y="74" width="16" height="20" class="body"/>`,
  patchCord: `<path d="M22 30C60 6 92 40 62 52S14 74 48 84s36-4 34-18" class="bigcable"/><g class="metal"><rect x="10" y="26" width="18" height="14" rx="2" transform="rotate(-20 19 33)"/><rect x="72" y="56" width="14" height="18" rx="2"/></g>`,
  cableBox: `<path d="M18 36l18-14h48L66 36z" class="light"/><rect x="18" y="36" width="48" height="50" class="body"/><path d="M66 36l18-14v50L66 86z" class="dark"/><circle cx="42" cy="60" r="13" class="ring"/><path d="M42 73c0 14 30 18 46 14" class="bigcable"/>`,
  socket: `<rect x="18" y="20" width="64" height="62" rx="8" class="light"/><g class="dark"><rect x="26" y="42" width="20" height="20"/><rect x="54" y="42" width="20" height="20"/></g><path d="M31 46h10M59 46h10" class="contacts"/>`,
  organizer: `<rect x="8" y="30" width="84" height="12" rx="2" class="body"/><path d="M16 42v14a7 9 0 0014 0V42M36 42v14a7 9 0 0014 0V42M56 42v14a7 9 0 0014 0V42M74 42v14a7 9 0 0014 0V42" class="arm"/>`,
  patchPanel: `<rect x="4" y="34" width="92" height="32" rx="2" class="body"/><g class="dark">${ports(10, 40)}${ports(10, 52)}</g><g class="metal"><circle cx="8" cy="50" r="2"/><circle cx="92" cy="50" r="2"/></g>`,
  grounding: `<path d="M20 34c20-20 40 40 60 6" class="ground"/><g class="metal"><circle cx="20" cy="34" r="9"/><circle cx="80" cy="40" r="9"/></g><g class="dark"><circle cx="20" cy="34" r="3"/><circle cx="80" cy="40" r="3"/></g><path d="M50 56v16M34 72h32M40 80h20M46 88h8" class="arm"/>`,
  key: `<circle cx="32" cy="50" r="19" class="body"/><circle cx="32" cy="50" r="7" class="light"/><path d="M50 50h40M74 50v16M86 50v12" class="arm"/>`,
  cabinet: `<rect x="16" y="14" width="68" height="70" rx="3" class="body"/><rect x="23" y="21" width="48" height="56" class="glass"/><g class="dark"><rect x="28" y="28" width="38" height="9"/><rect x="28" y="43" width="38" height="9"/><rect x="28" y="58" width="38" height="9"/></g><path d="M77 42v14" class="line"/>`,
  shelf: `<path d="M12 46l16-18h60L74 46z" class="light"/><rect x="12" y="46" width="62" height="10" class="body"/><path d="M74 46l14-18v10L74 56z" class="dark"/><g class="metal"><rect x="6" y="40" width="8" height="26"/><rect x="72" y="40" width="8" height="26"/></g>`,
  box: `<path d="M50 12l36 18-36 18-36-18z" class="light"/><path d="M14 30l36 18v40L14 70z" class="body"/><path d="M86 30L50 48v40l36-18z" class="dark"/>`,
}

// Сетка клавиш для клавиатур.
function keys(left: number, top: number, columns: number, rows: number) {
  let out = ''
  for (let row = 0; row < rows; row++)
    for (let column = 0; column < columns; column++)
      out += `<rect x="${left + column * (columns > 7 ? 8.6 : 9.6)}" y="${top + row * 7.4}" width="6" height="5" rx="1"/>`
  return out
}

// Ряд сетевых портов.
function ports(width: number, y: number) {
  return [0, 1, 2, 3, 4, 5, 6]
    .map((i) => `<rect x="${12 + i * 11}" y="${y}" width="${width - 1}" height="9"/>`)
    .join('')
}

// Вид товара определяется по названию; порядок важен: от частного к общему.
const rules: [RegExp, keyof typeof icons][] = [
  [/^экран для ноутбука/i, 'laptopScreen'],
  [/^корпус/i, 'pcCase'],
  [/адаптер питания|блок питания 5v/i, 'charger'],
  [/^блок питания/i, 'psu'],
  [/^(mb |материнская)/i, 'motherboard'],
  [/^(процессор|cpu )/i, 'cpu'],
  [/кулер для cpu/i, 'cpuCooler'],
  [/вентилятор|кулер/i, 'fan'],
  [/термопаста/i, 'paste'],
  [/термопрокладка/i, 'pad'],
  [/модуль памяти/i, 'ram'],
  [/крепление для ssd/i, 'bracket'],
  [/внешний жесткий/i, 'externalDisk'],
  [/внешний корпус|адаптер внешний|док-станция/i, 'diskAdapter'],
  [/ssd.*m\.2|m\.2.*ssd/i, 'm2'],
  [/накопитель ssd|накопитель sdd/i, 'ssd'],
  [/видеокарта/i, 'gpu'],
  [/карта памяти/i, 'memoryCard'],
  [/картридер/i, 'cardReader'],
  [/^usb[ -]/i, 'flash'],
  [/клавиатура \+ мышь/i, 'keyboardMouse'],
  [/клавиатура/i, 'keyboard'],
  [/мышь беспроводная|беспроводной.*мышь|беc?проводн/i, 'wirelessMouse'],
  [/кронштейн/i, 'monitorArm'],
  [/беспроводной сетевой адаптер/i, 'wifiUsb'],
  [/на lan/i, 'usbLan'],
  [/сетевая карта/i, 'networkCard'],
  [/коммутатор(?!.*кабель)/i, 'switchBox'],
  [/маршрутизатор/i, 'router'],
  [/розетка/i, 'socket'],
  [/патч корд/i, 'patchCord'],
  [/патч панель/i, 'patchPanel'],
  [/коннектор|муфта/i, 'connector'],
  [/кабельный организатор/i, 'organizer'],
  [/^кабель /i, 'cableBox'],
  [/заземлени/i, 'grounding'],
  [/ключ/i, 'key'],
  [/шкаф/i, 'cabinet'],
  [/полка/i, 'shelf'],
  [/мышь/i, 'mouse'],
  [/^\d\d(,\d)?"/, 'monitor'],
]

// Цвет фона и значок по умолчанию для категории (для товаров, добавленных через форму).
const categories: Record<string, [hue: number, icon: keyof typeof icons]> = {
  'Экраны для ноутбуков': [205, 'laptopScreen'],
  'Материнские платы': [150, 'motherboard'],
  'Процессоры': [35, 'cpu'],
  'Охлаждение': [190, 'fan'],
  'Оперативная память': [270, 'ram'],
  'Накопители': [225, 'ssd'],
  'Видеокарты': [100, 'gpu'],
  'Флешки и карты памяти': [320, 'flash'],
  'Корпуса': [250, 'pcCase'],
  'Блоки питания': [15, 'psu'],
  'Клавиатуры': [290, 'keyboard'],
  'Мыши': [345, 'mouse'],
  'Мониторы': [215, 'monitor'],
  'Сетевое оборудование': [170, 'switchBox'],
  'Беспроводные сети': [240, 'router'],
}

const brands = [
  'BOE', 'ASUS', 'ASRock', 'Gigabyte', 'CHENRI', 'Crown', 'Deepcool', 'ID-Cooling', '1STPLAYER',
  'PCCooler', 'Ocypus', 'X-game', 'GEIL', 'Patriot', 'Lexar', 'Toshiba', 'Vention', 'ViTi', 'Kingston', 'MSI', 'V-T',
  'NOMAD', 'Wintek', 'GameMax', 'Sharkoon', 'XG', 'AeroCool', 'Xiaomi', 'Defender', 'Delux', 'A4tech', 'Rapoo',
  'Trust', 'Genius', 'HP', 'AOC', 'PHILIPS', 'Brateck', 'Tp-Link', 'Dahua', 'SHIP', 'Cablexpert', 'Mercusys', 'Intel', 'AMD',
]

// Главная характеристика: объём, мощность, диагональ, число портов, длина и т. п.
const specs: [RegExp, (match: RegExpMatchArray) => string][] = [
  [/(?<![\w-])(\d+)\s?(gb|tb)/i, (m) => `${m[1]} ${m[2].toUpperCase()}`],
  [/(\d{3,4})\s?w\b/i, (m) => `${m[1]} W`],
  [/^(\d\d(?:,\d)?)"/, (m) => `${m[1]}″`],
  [/ (\d+(?:[.,]\d)?)"/, (m) => `${m[1]}″`],
  [/(?<!\d)([2-9]|\d\d)[- ]порт/i, (m) => `${m[1]} порт.`],
  [/(\d+(?:,\d)?) м\b/, (m) => `${m[1]} м`],
  [/(\d+)\s?dpi/i, (m) => `${m[1]} dpi`],
  [/(ryzen \d|i\d-\d{4,5})/i, (m) => m[1]],
  [/(?<![\d,.x×х])(\d+)\s?(мм|mm)/i, (m) => `${m[1]} мм`],
  [/(\d+)х\d+х\d+/, (m) => `${m[1]} мм`],
  [/(\d+)\s?mbps|(\d+) мбит/i, (m) => `${m[1] ?? m[2]} Мбит`],
  [/socket ?(am4|1700)/i, (m) => m[1].toUpperCase()],
]

const colorWords: [RegExp, string][] = [
  [/красн/i, '#c0392b'],
  [/оранж|orange/i, '#e67e22'],
  [/син(ий|яя)|blue/i, '#2f6fd0'],
  [/бел(ый|ая)|white/i, '#e8e8ec'],
  [/сер(ый|ая)|gray/i, '#7b808a'],
]

// Цвета из списка в форме «Новый товар».
const formColors: Record<string, string> = {
  'Чёрный': '#22252b',
  'Белый': '#e8e8ec',
  'Серый': '#7b808a',
  'Красный': '#c0392b',
  'Оранжевый': '#e67e22',
  'Жёлтый': '#e5b80b',
  'Зелёный': '#2e8b57',
  'Синий': '#2f6fd0',
  'Розовый': '#d9639a',
}

// Вид товара по названию, если его удаётся распознать.
export const productKind = (name: string) => rules.find(([pattern]) => pattern.test(name))?.[1]

export const categoryKind = (category: string) => categories[category]?.[1]

const escape = (text: string) =>
  text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

// Ключ картинки в KV. У картинок, сделанных до редактора, метки нет.
export const imageKey = (id: string, version = '') => (version ? `product:${id}:${version}` : `product:${id}`)

export function productImage({ name, category, color = '' }: Item): string {
  const [hue, fallback] = categories[category] ?? [210, 'box']
  const icon = productKind(name) ?? fallback
  const body = formColors[color] ?? colorWords.find(([pattern]) => pattern.test(name))?.[1] ?? `hsl(${hue} 30% 28%)`
  const brand = brands.find((b) => new RegExp(`(^|[^a-z])${b}($|[^a-z])`, 'i').test(name)) ?? ''
  // У кронштейнов, шкафов и т. п. числа из названия — не главное; у корпусов важна только мощность блока.
  const spec = ['monitorArm', 'pad', 'cabinet', 'shelf'].includes(icon)
    ? ''
    : (icon === 'pcCase' ? specs.filter(([pattern]) => pattern.source.includes('w\\b')) : specs)
        .map(([pattern, format]) => {
          const match = name.match(pattern)
          return match && format(match)
        })
        .find(Boolean) ?? ''

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="320" height="320">
<style>
.body{fill:${body}}.dark{fill:#22252b}.light{fill:#eef0f4}.metal{fill:#aab1bd}.gold{fill:#d9a62e}.pcb{fill:#1f6b4a}
.accent{fill:hsl(${hue} 80% 55%)}.screen{fill:hsl(${hue} 70% 55%)}.shine{fill:#fff;opacity:.3}.glass{fill:#8fb3c9;opacity:.75}
.line,.fin,.pin,.cable,.bigcable,.ground,.arm,.antenna,.signal,.contacts,.ring{fill:none;stroke-linecap:round;stroke-linejoin:round}
.line{stroke:#868c97;stroke-width:2}.fin{stroke:#aab1bd;stroke-width:4}.pin{stroke:#d9a62e;stroke-width:4}
.contacts{stroke:#d9a62e;stroke-width:3;stroke-linecap:butt}.cable{stroke:#444a55;stroke-width:3}
.bigcable{stroke:${body};stroke-width:6}.ground{stroke:#3f9b4f;stroke-width:7}.arm{stroke:#444a55;stroke-width:5}
.antenna{stroke:#22252b;stroke-width:6}.signal{stroke:hsl(${hue} 75% 45%);stroke-width:4}.ring{stroke:hsl(${hue} 80% 55%);stroke-width:4}
text{font-family:system-ui,Segoe UI,Arial,sans-serif;text-anchor:middle;fill:hsl(${hue} 45% 20%)}
</style>
<rect width="160" height="160" fill="hsl(${hue} 55% 92%)"/>
<text x="80" y="22" font-size="16">${escape(brand)}</text>
<g transform="translate(30 27) scale(1)">${icons[icon]}</g>
<text x="80" y="150" font-size="20" font-weight="700">${escape(spec)}</text>
</svg>`
}
