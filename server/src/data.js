import { GRADED_ITEMS, computeStudentGradeSummary, round1 } from './grading.js';

function createRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STUDENT_NAMES = [
  'Aarav Mehta',
  'Maya Patel',
  'Liam O’Connor',
  'Sofia Rodriguez',
  'Noah Kim',
  'Zoe Chen',
  'Ethan Brooks',
  'Priya Nair',
  'Lucas Fernandez',
  'Hannah Al-Mansoor',
  'Owen Gallagher',
  'Nadia Kowalski',
  'Caleb Washington',
  'Chloe Takahashi',
  'Mateo Silva',
  'Amara Okafor',
  'Julian Vance',
  'Isabella Rossi',
  'Siddharth Iyer',
  'Grace Lindqvist',
  'Devon Carter',
  'Leila Haddad',
  'Benjamin Wright',
  'Ananya Sharma',
  'Tyler Nguyen',
  'Elena Popescu',
  'Marcus Bennett',
  'Sora Watanabe',
  'Daniela Morales',
  'Samuel Goldstein',
  'Fatima Zahra',
  'Connor McAllister',
  'Kavya Krishnan',
  'Jacob Alvarez',
  'Freya Lindholm',
  'Tariq Hassan',
  'Audrey Beaulieu',
  'Rohan Deshmukh',
  'Claire Fitzgerald',
  'Victor Petrov',
  'Jasmine Park',
  'Eliot Mercer',
  'Noor Al-Hashimi',
  'Gabriel Santos',
  'Tessa MacLeod',
];

const TA_NAMES = ['Jordan Lee (TA)', 'Samira Verma (TA)', 'Chris Morales (TA)'];

const INSTRUCTOR_NOTES = [
  'Strong participation during lab sections.',
  'Attended office hours before Assignment 2 deadline.',
  'Requested rubric clarification on Midterm Q4.',
  'Consistent quiz performance; watch upcoming Assignment 3.',
  'Missed section twice; sent check-in email.',
  'Excellent code style on AVL tree balancing.',
  'Submitted late due to documented illness (partial penalty applied).',
  'Needs follow-up on missing hash table quiz.',
];

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function generateCourseData() {
  const rng = createRng(20261213);

  const rawStudents = STUDENT_NAMES.map((name, idx) => {
    const id = `stu-${String(idx + 1).padStart(2, '0')}`;
    const studentNumber = `S${1001 + idx}`;
    const emailSlug = name
      .toLowerCase()
      .replace(/[^a-z\s]/g, '')
      .trim()
      .replace(/\s+/g, '.');
    const email = `${emailSlug}@university.edu`;
    const section = idx % 2 === 0 ? 'Sec 01 (MWF 10am)' : 'Sec 02 (TTh 2pm)';

    // Give each student a realistic baseline aptitude tier
    let tierBase;
    if (idx < 10) tierBase = 91;
    else if (idx < 25) tierBase = 81;
    else if (idx < 37) tierBase = 71;
    else tierBase = 55;

    const rawScores = {};
    const itemMeta = {};

    for (const item of GRADED_ITEMS) {
      const roll = rng();
      const spread = (rng() - 0.48) * 20;
      const pct = clamp(tierBase + spread, 34, 99);
      const rawPoints = Math.round((pct / 100) * item.maxScore);

      // Force realistic patterns on specific items for meaningful analytics & demos
      let entry;
      if (item.id === 'a3' && idx % 4 === 1) {
        entry = { status: 'not_graded' };
      } else if (item.id === 'mt' && idx >= 38 && idx % 2 === 0) {
        entry = { status: 'not_graded' };
      } else if (item.id === 'q5' && (idx === 6 || idx === 18 || idx === 29 || idx === 39 || idx === 42 || idx === 44)) {
        entry = { status: 'missing' };
      } else if (roll < 0.08 && item.id !== 'mt') {
        entry = { status: 'missing' };
      } else if (roll < 0.21 && item.category !== 'midterm') {
        const daysLate = 1 + Math.floor(rng() * 5); // 1 to 5 days late (tests up to 50% cap)
        entry = {
          status: 'late',
          score: clamp(rawPoints + 2, 1, item.maxScore),
          daysLate,
        };
      } else if (roll < 0.26 && (item.id === 'q5' || item.id === 'a3')) {
        entry = { status: 'not_graded' };
      } else {
        entry = {
          status: 'graded',
          score: clamp(rawPoints, 0, item.maxScore),
        };
      }

      rawScores[item.id] = entry;

      const due = new Date(`${item.dueDate}T23:59:00Z`);
      const submittedAt =
        entry.status === 'missing'
          ? null
          : entry.status === 'late'
            ? new Date(due.getTime() + entry.daysLate * 86400000 - 3600000).toISOString()
            : new Date(due.getTime() - Math.floor(rng() * 18 + 1) * 3600000).toISOString();

      const gradedAt =
        entry.status === 'not_graded' || entry.status === 'missing'
          ? null
          : new Date(due.getTime() + (entry.daysLate || 0) * 86400000 + 2 * 86400000).toISOString();

      itemMeta[item.id] = {
        submittedAt,
        gradedAt,
        gradedBy: entry.status === 'not_graded' ? null : TA_NAMES[(idx + item.id.length) % TA_NAMES.length],
        feedback:
          entry.status === 'missing'
            ? 'No submission recorded before lock.'
            : entry.status === 'late'
              ? `Submitted ${entry.daysLate}d after deadline; -${Math.min(50, entry.daysLate * 10)}% policy applied.`
              : entry.status === 'not_graded'
                ? 'Submission received; in TA grading queue.'
                : 'Graded against rubric.',
      };
    }

    const summary = computeStudentGradeSummary(rawScores, GRADED_ITEMS);

    return {
      id,
      studentNumber,
      name,
      email,
      section,
      ...summary,
      details: {
        attendancePercent: Math.round(clamp(tierBase + 10 + (rng() - 0.5) * 14, 62, 100)),
        officeHoursVisits: Math.floor(rng() * 5),
        lastActive: new Date(Date.now() - Math.floor(rng() * 72 + 1) * 3600000).toISOString(),
        instructorNote: INSTRUCTOR_NOTES[idx % INSTRUCTOR_NOTES.length],
        itemMeta,
      },
    };
  });

  // Compute rank and percentile across all 45 students
  const ranked = [...rawStudents].sort((a, b) => (b.overallPercent ?? -1) - (a.overallPercent ?? -1));
  ranked.forEach((student, rankIdx) => {
    student.details.classRank = rankIdx + 1;
    student.details.percentile = round1(((rawStudents.length - rankIdx) / rawStudents.length) * 100);
  });

  return rawStudents;
}

export const STUDENTS = generateCourseData();

export function toListStudent(student) {
  const { details, ...listFields } = student;
  return listFields;
}

export function computeCourseOverview(students = STUDENTS, items = GRADED_ITEMS) {
  const validPercents = students
    .map((s) => s.overallPercent)
    .filter((p) => p !== null && p !== undefined)
    .sort((a, b) => a - b);

  const avg =
    validPercents.length > 0
      ? round1(validPercents.reduce((sum, v) => sum + v, 0) / validPercents.length)
      : 0;

  const mid = Math.floor(validPercents.length / 2);
  const median =
    validPercents.length === 0
      ? 0
      : validPercents.length % 2 === 0
        ? round1((validPercents[mid - 1] + validPercents[mid]) / 2)
        : validPercents[mid];

  const distribution = { A: 0, B: 0, C: 0, D: 0, F: 0 };
  let atRiskCount = 0;
  let below60Count = 0;
  let studentsWithMissing = 0;
  let totalMissingSubmissions = 0;
  let totalLateSubmissions = 0;
  let totalUngradedSubmissions = 0;

  for (const s of students) {
    if (s.overallPercent !== null) {
      if (s.overallPercent >= 90) distribution.A += 1;
      else if (s.overallPercent >= 80) distribution.B += 1;
      else if (s.overallPercent >= 70) distribution.C += 1;
      else if (s.overallPercent >= 60) distribution.D += 1;
      else distribution.F += 1;

      if (s.overallPercent < 70) atRiskCount += 1;
      if (s.overallPercent < 60) below60Count += 1;
    }

    if (s.counts.missing > 0) studentsWithMissing += 1;
    totalMissingSubmissions += s.counts.missing;
    totalLateSubmissions += s.counts.late;
    totalUngradedSubmissions += s.counts.notGraded;
  }

  const itemSummaries = items.map((item) => {
    let graded = 0;
    let late = 0;
    let missing = 0;
    let notGraded = 0;
    const percents = [];

    for (const s of students) {
      const sc = s.scores[item.id];
      if (sc.status === 'graded') graded += 1;
      else if (sc.status === 'late') late += 1;
      else if (sc.status === 'missing') missing += 1;
      else notGraded += 1;

      if (sc.countsTowardGrade && sc.effectivePercent !== null) {
        percents.push(sc.effectivePercent);
      }
    }

    const averagePercent =
      percents.length > 0 ? round1(percents.reduce((a, b) => a + b, 0) / percents.length) : null;

    return {
      ...item,
      averagePercent,
      counts: { graded, late, missing, notGraded },
    };
  });

  return {
    averagePercent: avg,
    medianPercent: median,
    distribution,
    alerts: {
      atRiskBelow70: atRiskCount,
      failingBelow60: below60Count,
      studentsWithMissing,
      totalMissingSubmissions,
      totalLateSubmissions,
      totalUngradedSubmissions,
    },
    items: itemSummaries,
  };
}
