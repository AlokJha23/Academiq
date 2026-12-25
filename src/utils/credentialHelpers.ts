const OFFLINE_WORDS = [
  'Amber', 'Apple', 'Badge', 'Berry', 'Bloom', 'Bright', 'Cedar', 'Chalk', 'Cloud', 'Coral',
  'Craft', 'Crown', 'Dream', 'Eagle', 'Field', 'Flame', 'Focus', 'Fresh', 'Globe', 'Grace',
  'Green', 'Happy', 'Haven', 'Honey', 'Honor', 'Jewel', 'Lemon', 'Light', 'Lotus', 'Lucky',
  'Magic', 'Mango', 'Maple', 'Medal', 'Merit', 'Music', 'Noble', 'Ocean', 'Olive', 'Orbit',
  'Peace', 'Peach', 'Pearl', 'Prime', 'Prism', 'Prize', 'Pulse', 'Quest', 'River', 'Royal',
  'Ruby', 'Scope', 'Shine', 'Skill', 'Smart', 'Smile', 'Solar', 'Solid', 'Spark', 'Star',
  'Storm', 'Story', 'Study', 'Sugar', 'Sunny', 'Swift', 'Tiger', 'Torch', 'Tower', 'Trail',
  'Trust', 'Tulip', 'Unity', 'Value', 'Voice', 'Water', 'Wings', 'World',
];
const CLEAR_DIGITS = '23456789';
const CLEAR_SYMBOLS = ['@', '#', '$', '!'];
const SCHOOL_STOP = new Set(['OF', 'THE', 'AND', 'FOR', 'IN', 'AT', 'ON', 'TO', 'A', 'AN']);

function randomInt(max: number): number {
  const buf = new Uint32Array(1);
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(buf);
    return buf[0] % max;
  }
  return Math.floor(Math.random() * max);
}

function randomDigits(count: number): string {
  let out = '';
  for (let i = 0; i < count; i++) out += CLEAR_DIGITS[randomInt(CLEAR_DIGITS.length)];
  return out;
}

export function normalizeLoginCode(value: string): string {
  return String(value || '').trim().toLowerCase().replace(/[\s\-_]+/g, '');
}

export function generateOfflineSmartStudentId(
  studentName: string,
  schoolName: string,
  academyCode: string,
  existingIds: Set<string>
): string {
  const words = String(schoolName || '')
    .toUpperCase()
    .replace(/[^A-Z\s]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 0 && !SCHOOL_STOP.has(w));
  const schoolPrefix =
    words.length >= 2
      ? words.slice(0, 3).map((w) => w[0]).join('')
      : words.length === 1 && words[0].length >= 2
      ? words[0].slice(0, 3)
      : String(academyCode || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3) || 'SCH';

  const firstWord = String(studentName || '').toUpperCase().replace(/[^A-Z\s]+/g, ' ').trim().split(/\s+/)[0] || '';
  const namePrefix = firstWord.length >= 3 ? firstWord.slice(0, 3) : firstWord.length >= 2 ? firstWord : 'ST';

  for (let i = 0; i < 60; i++) {
    const id = `${schoolPrefix}-${namePrefix}${randomDigits(3)}`;
    if (!existingIds.has(normalizeLoginCode(id))) {
      existingIds.add(normalizeLoginCode(id));
      return id;
    }
  }
  let id = `${schoolPrefix}-${namePrefix}${randomDigits(4)}`;
  while (existingIds.has(normalizeLoginCode(id))) {
    id = `${schoolPrefix}-${namePrefix}${randomDigits(5)}`;
  }
  existingIds.add(normalizeLoginCode(id));
  return id;
}

export function generateOfflineBalancedPassword(usedSet?: Set<string>): string {
  for (let i = 0; i < 80; i++) {
    const pwd = `${OFFLINE_WORDS[randomInt(OFFLINE_WORDS.length)]}${CLEAR_SYMBOLS[randomInt(CLEAR_SYMBOLS.length)]}${randomDigits(4)}`;
    if (!usedSet || !usedSet.has(pwd)) {
      usedSet?.add(pwd);
      return pwd;
    }
  }
  const pwd = `${OFFLINE_WORDS[randomInt(OFFLINE_WORDS.length)]}${CLEAR_SYMBOLS[randomInt(CLEAR_SYMBOLS.length)]}${randomDigits(5)}`;
  usedSet?.add(pwd);
  return pwd;
}
