import { StudentProfile } from '../../../types';

export interface EnrichedSeatStudent extends StudentProfile {
  avgPercent: number | null;
  attendanceRate: number | null;
  supportScore: number; // lower = needs more front-row attention
}

export type SeatAssignmentMap = Record<string, { student_id: string; locked?: boolean }>;

export function seatKey(row: number, col: number, seatIdx: number): string {
  return `${row}-${col}-${seatIdx}`;
}

export function benchLabel(row: number, col: number): string {
  const rowLetter = String.fromCharCode(65 + (row % 26));
  return `${rowLetter}${col + 1}`;
}

export function parseRollOrder(roll?: string): number {
  if (!roll) return Number.MAX_SAFE_INTEGER;
  const match = String(roll).match(/\d+/);
  if (match) return parseInt(match[0], 10);
  return Number.MAX_SAFE_INTEGER;
}

export function isGapSeat(
  row: number,
  col: number,
  seatIdx: number,
  seatsPerBench: 1 | 2 | 3,
  examAlternateGap: boolean
): boolean {
  if (!examAlternateGap) return false;
  if (seatsPerBench === 2) {
    // Alternate across rows so no student sits directly behind or beside another
    return (row + seatIdx) % 2 === 1 && col % 2 === 0 ? false : (row + col + seatIdx) % 2 === 1;
  }
  if (seatsPerBench === 3) {
    // Leave middle seat empty on 3-seat benches in exam gap mode
    return seatIdx === 1;
  }
  // 1-seat benches: checkerboard gap
  return (row + col) % 2 === 1;
}

export function collectAllSeatKeys(
  rows: number,
  cols: number,
  seatsPerBench: 1 | 2 | 3,
  examAlternateGap: boolean,
  snake = false
): string[] {
  const keys: string[] = [];
  for (let r = 0; r < rows; r++) {
    const colOrder =
      snake && r % 2 === 1
        ? Array.from({ length: cols }, (_, i) => cols - 1 - i)
        : Array.from({ length: cols }, (_, i) => i);
    for (const c of colOrder) {
      const seatOrder =
        snake && r % 2 === 1
          ? Array.from({ length: seatsPerBench }, (_, i) => seatsPerBench - 1 - i)
          : Array.from({ length: seatsPerBench }, (_, i) => i);
      for (const s of seatOrder) {
        if (!isGapSeat(r, c, s, seatsPerBench, examAlternateGap)) {
          keys.push(seatKey(r, c, s));
        }
      }
    }
  }
  return keys;
}

function splitLockedAndPool(
  students: EnrichedSeatStudent[],
  current: SeatAssignmentMap,
  validKeys: string[]
): { next: SeatAssignmentMap; openKeys: string[]; pool: EnrichedSeatStudent[] } {
  const validSet = new Set(validKeys);
  const studentSet = new Set(students.map((s) => s.id));
  const next: SeatAssignmentMap = {};
  const lockedIds = new Set<string>();

  for (const [k, v] of Object.entries(current)) {
    if (v?.locked && validSet.has(k) && studentSet.has(v.student_id) && !lockedIds.has(v.student_id)) {
      next[k] = { student_id: v.student_id, locked: true };
      lockedIds.add(v.student_id);
    }
  }

  const openKeys = validKeys.filter((k) => !next[k]);
  const pool = students.filter((s) => !lockedIds.has(s.id));
  return { next, openKeys, pool };
}

export function arrangeByRollOrder(params: {
  students: EnrichedSeatStudent[];
  current: SeatAssignmentMap;
  rows: number;
  cols: number;
  seatsPerBench: 1 | 2 | 3;
  examAlternateGap: boolean;
  snake?: boolean;
}): SeatAssignmentMap {
  const validKeys = collectAllSeatKeys(
    params.rows,
    params.cols,
    params.seatsPerBench,
    params.examAlternateGap,
    Boolean(params.snake)
  );
  const { next, openKeys, pool } = splitLockedAndPool(params.students, params.current, validKeys);

  const sorted = [...pool].sort((a, b) => {
    const rDiff = parseRollOrder(a.roll_number) - parseRollOrder(b.roll_number);
    if (rDiff !== 0) return rDiff;
    return a.name.localeCompare(b.name);
  });

  openKeys.forEach((k, idx) => {
    if (sorted[idx]) {
      next[k] = { student_id: sorted[idx].id, locked: false };
    }
  });
  return next;
}

export function arrangeExamShuffle(params: {
  students: EnrichedSeatStudent[];
  current: SeatAssignmentMap;
  rows: number;
  cols: number;
  seatsPerBench: 1 | 2 | 3;
  examAlternateGap: boolean;
}): SeatAssignmentMap {
  const validKeys = collectAllSeatKeys(
    params.rows,
    params.cols,
    params.seatsPerBench,
    params.examAlternateGap,
    false
  );
  const { next, openKeys, pool } = splitLockedAndPool(params.students, params.current, validKeys);

  // Fisher-Yates shuffle
  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  // Soft anti-cluster pass: try to avoid consecutive roll numbers on same bench
  for (let i = 0; i < shuffled.length - 1; i++) {
    const r1 = parseRollOrder(shuffled[i].roll_number);
    const r2 = parseRollOrder(shuffled[i + 1].roll_number);
    if (r1 !== Number.MAX_SAFE_INTEGER && Math.abs(r1 - r2) === 1 && i + 2 < shuffled.length) {
      [shuffled[i + 1], shuffled[i + 2]] = [shuffled[i + 2], shuffled[i + 1]];
    }
  }

  openKeys.forEach((k, idx) => {
    if (shuffled[idx]) {
      next[k] = { student_id: shuffled[idx].id, locked: false };
    }
  });
  return next;
}

export function arrangeSmartBuddyPairing(params: {
  students: EnrichedSeatStudent[];
  current: SeatAssignmentMap;
  rows: number;
  cols: number;
  seatsPerBench: 1 | 2 | 3;
  examAlternateGap: boolean;
}): SeatAssignmentMap {
  const validKeys = collectAllSeatKeys(
    params.rows,
    params.cols,
    params.seatsPerBench,
    params.examAlternateGap,
    false
  );
  const { next, openKeys, pool } = splitLockedAndPool(params.students, params.current, validKeys);

  // Sort high performer -> needs extra support
  const ranked = [...pool].sort((a, b) => {
    const scoreA = a.avgPercent ?? 50;
    const scoreB = b.avgPercent ?? 50;
    if (scoreB !== scoreA) return scoreB - scoreA;
    return parseRollOrder(a.roll_number) - parseRollOrder(b.roll_number);
  });

  // Interleave strongest with needs-support so benches mix strengths evenly
  const interleaved: EnrichedSeatStudent[] = [];
  let left = 0;
  let right = ranked.length - 1;
  while (left <= right) {
    interleaved.push(ranked[left]);
    if (left !== right) {
      interleaved.push(ranked[right]);
    }
    left++;
    right--;
  }

  openKeys.forEach((k, idx) => {
    if (interleaved[idx]) {
      next[k] = { student_id: interleaved[idx].id, locked: false };
    }
  });
  return next;
}

export function arrangeFrontRowSupport(params: {
  students: EnrichedSeatStudent[];
  current: SeatAssignmentMap;
  rows: number;
  cols: number;
  seatsPerBench: 1 | 2 | 3;
  examAlternateGap: boolean;
}): SeatAssignmentMap {
  const validKeys = collectAllSeatKeys(
    params.rows,
    params.cols,
    params.seatsPerBench,
    params.examAlternateGap,
    false
  );
  const { next, openKeys, pool } = splitLockedAndPool(params.students, params.current, validKeys);

  // Lower supportScore sits closer to Row A (front near board)
  const sorted = [...pool].sort((a, b) => {
    if (a.supportScore !== b.supportScore) return a.supportScore - b.supportScore;
    return parseRollOrder(a.roll_number) - parseRollOrder(b.roll_number);
  });

  openKeys.forEach((k, idx) => {
    if (sorted[idx]) {
      next[k] = { student_id: sorted[idx].id, locked: false };
    }
  });
  return next;
}

export function clearUnlockedSeats(current: SeatAssignmentMap): SeatAssignmentMap {
  const next: SeatAssignmentMap = {};
  for (const [k, v] of Object.entries(current)) {
    if (v?.locked) {
      next[k] = v;
    }
  }
  return next;
}
