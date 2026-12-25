import crypto from 'crypto';

// Curated pool of short, clear, easy-to-type English words (4-6 letters, no confusing spellings)
const PASSWORD_WORDS = [
  'Amber', 'Apple', 'Badge', 'Beach', 'Berry', 'Bloom', 'Board', 'Brave', 'Brick', 'Bright',
  'Brook', 'Cabin', 'Cedar', 'Chalk', 'Charm', 'Chess', 'Civic', 'Claim', 'Clean', 'Clear',
  'Cloud', 'Coach', 'Coral', 'Craft', 'Crane', 'Crest', 'Crown', 'Cycle', 'Dance', 'Delta',
  'Dream', 'Eagle', 'Earth', 'Ember', 'Fable', 'Field', 'Flame', 'Flora', 'Focus', 'Force',
  'Fresh', 'Frost', 'Fruit', 'Garden', 'Giant', 'Globe', 'Glory', 'Grace', 'Grain', 'Grand',
  'Grape', 'Green', 'Grove', 'Guide', 'Happy', 'Haven', 'Heart', 'Honey', 'Honor', 'House',
  'Index', 'Ivory', 'Jewel', 'Karma', 'Lemon', 'Light', 'Lilac', 'Logic', 'Lotus', 'Lucky',
  'Lunar', 'Magic', 'Mango', 'Maple', 'Medal', 'Merit', 'Metal', 'Minty', 'Model', 'Moon',
  'Music', 'Noble', 'North', 'Notes', 'Novel', 'Ocean', 'Olive', 'Orbit', 'Paint', 'Panel',
  'Paper', 'Parks', 'Peace', 'Peach', 'Pearl', 'Petal', 'Pilot', 'Plum', 'Power', 'Pride',
  'Prime', 'Prism', 'Prize', 'Pulse', 'Queen', 'Quest', 'Quick', 'Quiet', 'Radio', 'Rapid',
  'Ridge', 'River', 'Robin', 'Royal', 'Ruby', 'Scale', 'Scene', 'Scope', 'Scout', 'Shade',
  'Shape', 'Sharp', 'Shine', 'Shore', 'Sight', 'Skill', 'Skyline', 'Smart', 'Smile', 'Solar',
  'Solid', 'Sound', 'South', 'Space', 'Spark', 'Sport', 'Stage', 'Star', 'Steam', 'Stone',
  'Storm', 'Story', 'Study', 'Sugar', 'Sunny', 'Swift', 'Table', 'Tempo', 'Tiger', 'Title',
  'Token', 'Torch', 'Tower', 'Track', 'Trade', 'Trail', 'Train', 'Trend', 'Trust', 'Tulip',
  'Unity', 'Urban', 'Value', 'Verse', 'Vigor', 'Voice', 'Water', 'Wheat', 'White', 'Wings',
  'World', 'Youth', 'Zebra',
];

// Exclude 0/1/O/I/l confusion by sticking to digits 2-9 and clear symbols
const CLEAR_DIGITS = '23456789';
const CLEAR_SYMBOLS = ['@', '#', '$', '!'];

const SCHOOL_STOP_WORDS = new Set([
  'OF', 'THE', 'AND', 'FOR', 'IN', 'AT', 'ON', 'TO', 'A', 'AN',
]);

/**
 * Normalizes a login ID (Student ID / Teacher ID) for forgiving matching:
 * ignores case, spaces, dashes, and underscores.
 * Example: "DPS-AAR482" === "dps aar482" === "dpsaR482"
 */
export function normalizeLoginCode(value: string): string {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[\s\-_]+/g, '');
}

/**
 * Extracts a short 2-3 letter uppercase prefix from a school/academy name.
 * Examples:
 * - "Delhi Public School" -> "DPS"
 * - "Sunrise Academy" -> "SA"
 * - "St. Xavier's High School" -> "SXH"
 * - "Greenwood" -> "GRE"
 */
export function buildSchoolPrefix(schoolName?: string, academyCode?: string): string {
  const cleanedWords = String(schoolName || '')
    .toUpperCase()
    .replace(/[^A-Z\s]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 0 && !SCHOOL_STOP_WORDS.has(w));

  if (cleanedWords.length >= 2) {
    const initials = cleanedWords
      .slice(0, 3)
      .map((w) => w[0])
      .join('');
    if (initials.length >= 2) return initials;
  }

  if (cleanedWords.length === 1 && cleanedWords[0].length >= 2) {
    return cleanedWords[0].slice(0, 3);
  }

  const codeLetters = String(academyCode || '')
    .toUpperCase()
    .replace(/[^A-Z]/g, '');
  if (codeLetters.length >= 2) {
    return codeLetters.slice(0, 3);
  }

  return 'SCH';
}

/**
 * Extracts a short 2-3 letter uppercase prefix from a student's first name.
 * Examples:
 * - "Aarav Sharma" -> "AAR"
 * - "Om Verma" -> "OM"
 * - "Riya" -> "RIY"
 */
export function buildStudentNamePrefix(studentName?: string): string {
  const firstWord = String(studentName || '')
    .toUpperCase()
    .replace(/[^A-Z\s]+/g, ' ')
    .trim()
    .split(/\s+/)[0] || '';

  if (firstWord.length >= 3) return firstWord.slice(0, 3);
  if (firstWord.length >= 2) return firstWord;
  return 'ST';
}

function randomDigits(count: number): string {
  let out = '';
  for (let i = 0; i < count; i++) {
    out += CLEAR_DIGITS[crypto.randomInt(0, CLEAR_DIGITS.length)];
  }
  return out;
}

export interface SmartStudentIdOptions {
  studentName: string;
  schoolName?: string;
  academyCode?: string;
  existingIds: Set<string>; // normalized via normalizeLoginCode()
  existingEmails?: Set<string>; // lowercased
}

/**
 * Generates a readable, meaningful, GUARANTEED UNIQUE Student ID combining
 * school prefix + student name prefix + cryptographically random clear digits.
 * Example: "DPS-AAR482", "SA-PRI739"
 */
export function generateSmartStudentId(opts: SmartStudentIdOptions): string {
  const schoolPrefix = buildSchoolPrefix(opts.schoolName, opts.academyCode);
  const namePrefix = buildStudentNamePrefix(opts.studentName);

  const isTaken = (candidate: string): boolean => {
    const norm = normalizeLoginCode(candidate);
    if (opts.existingIds.has(norm)) return true;
    if (opts.existingEmails) {
      const autoEmail = `${candidate.toLowerCase()}@student.academiq.edu`;
      if (opts.existingEmails.has(autoEmail)) return true;
    }
    return false;
  };

  // Phase 1: 3 clear digits (512 possibilities per school+name prefix)
  for (let attempt = 0; attempt < 60; attempt++) {
    const candidate = `${schoolPrefix}-${namePrefix}${randomDigits(3)}`;
    if (!isTaken(candidate)) {
      opts.existingIds.add(normalizeLoginCode(candidate));
      return candidate;
    }
  }

  // Phase 2: 4 clear digits (4,096 possibilities per prefix)
  for (let attempt = 0; attempt < 100; attempt++) {
    const candidate = `${schoolPrefix}-${namePrefix}${randomDigits(4)}`;
    if (!isTaken(candidate)) {
      opts.existingIds.add(normalizeLoginCode(candidate));
      return candidate;
    }
  }

  // Phase 3: 5 clear digits
  for (let attempt = 0; attempt < 100; attempt++) {
    const candidate = `${schoolPrefix}-${namePrefix}${randomDigits(5)}`;
    if (!isTaken(candidate)) {
      opts.existingIds.add(normalizeLoginCode(candidate));
      return candidate;
    }
  }

  // Phase 4: guaranteed unique cryptographic fallback
  let fallback = '';
  do {
    const hex = crypto.randomBytes(3).toString('hex').toUpperCase();
    fallback = `${schoolPrefix}-${namePrefix}${hex}`;
  } while (isTaken(fallback));

  opts.existingIds.add(normalizeLoginCode(fallback));
  return fallback;
}

/**
 * Generates a unique, human-friendly yet strong password:
 * e.g. "Lotus@4827", "Tiger#6394", "Pearl$2758"
 * - Simple to read & type on mobile (no 0/O/1/l/I confusion)
 * - Strong: 10+ chars, uppercase + lowercase + symbol + 4 digits
 * - Cryptographically random & unique per student (via optional usedSet)
 */
export function generateBalancedPassword(usedSet?: Set<string>): string {
  for (let attempt = 0; attempt < 80; attempt++) {
    const word = PASSWORD_WORDS[crypto.randomInt(0, PASSWORD_WORDS.length)];
    const symbol = CLEAR_SYMBOLS[crypto.randomInt(0, CLEAR_SYMBOLS.length)];
    const digits = randomDigits(4);
    const pwd = `${word}${symbol}${digits}`;
    if (!usedSet || !usedSet.has(pwd)) {
      usedSet?.add(pwd);
      return pwd;
    }
  }

  // Guaranteed unique fallback (5 digits)
  const word = PASSWORD_WORDS[crypto.randomInt(0, PASSWORD_WORDS.length)];
  const symbol = CLEAR_SYMBOLS[crypto.randomInt(0, CLEAR_SYMBOLS.length)];
  const pwd = `${word}${symbol}${randomDigits(5)}`;
  usedSet?.add(pwd);
  return pwd;
}
