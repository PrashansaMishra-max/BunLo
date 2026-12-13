export const COURSE_INFO = {
  id: 'cs-240-fall26',
  code: 'CS 240',
  title: 'Data Structures & Algorithms',
  term: 'Fall 2026',
  instructor: 'Prof. Elena Vance',
  totalStudents: 45,
  weights: {
    quiz: 0.30,
    assignment: 0.40,
    midterm: 0.30,
  },
};

export const GRADED_ITEMS = [
  { id: 'q1', shortLabel: 'Q1', title: 'Quiz 1: Big-O & Asymptotics', category: 'quiz', maxScore: 20, dueDate: '2026-09-10' },
  { id: 'q2', shortLabel: 'Q2', title: 'Quiz 2: Recursion & Recurrences', category: 'quiz', maxScore: 20, dueDate: '2026-09-24' },
  { id: 'q3', shortLabel: 'Q3', title: 'Quiz 3: Stacks & Queues', category: 'quiz', maxScore: 20, dueDate: '2026-10-08' },
  { id: 'q4', shortLabel: 'Q4', title: 'Quiz 4: Binary Search Trees', category: 'quiz', maxScore: 20, dueDate: '2026-10-22' },
  { id: 'q5', shortLabel: 'Q5', title: 'Quiz 5: Hash Tables', category: 'quiz', maxScore: 20, dueDate: '2026-11-12' },
  { id: 'a1', shortLabel: 'A1', title: 'Assignment 1: Dynamic Arrays', category: 'assignment', maxScore: 100, dueDate: '2026-09-18' },
  { id: 'a2', shortLabel: 'A2', title: 'Assignment 2: AVL Tree Engine', category: 'assignment', maxScore: 100, dueDate: '2026-10-16' },
  { id: 'a3', shortLabel: 'A3', title: 'Assignment 3: Graph Pathfinder', category: 'assignment', maxScore: 100, dueDate: '2026-11-19' },
  { id: 'mt', shortLabel: 'MT', title: 'Midterm Exam', category: 'midterm', maxScore: 100, dueDate: '2026-10-29' },
];

export const CATEGORY_WEIGHTS = COURSE_INFO.weights;

export function round1(num) {
  return Math.round(num * 10) / 10;
}

export function getLetterGrade(percent) {
  if (percent === null || percent === undefined) return 'N/A';
  if (percent >= 93) return 'A';
  if (percent >= 90) return 'A-';
  if (percent >= 87) return 'B+';
  if (percent >= 83) return 'B';
  if (percent >= 80) return 'B-';
  if (percent >= 77) return 'C+';
  if (percent >= 73) return 'C';
  if (percent >= 70) return 'C-';
  if (percent >= 67) return 'D+';
  if (percent >= 63) return 'D';
  if (percent >= 60) return 'D-';
  return 'F';
}

/**
 * Evaluates a single item score entry according to course policy:
 * - graded: full earned score
 * - late: loses 10% per day late, capped at 50% penalty
 * - missing: counts as 0
 * - not_graded: excluded from calculation until graded
 */
export function evaluateItemScore(item, entry) {
  if (!entry || entry.status === 'not_graded') {
    return {
      itemId: item.id,
      status: 'not_graded',
      rawScore: null,
      maxScore: item.maxScore,
      daysLate: 0,
      penaltyPercent: 0,
      effectiveScore: null,
      effectivePercent: null,
      countsTowardGrade: false,
    };
  }

  if (entry.status === 'missing') {
    return {
      itemId: item.id,
      status: 'missing',
      rawScore: 0,
      maxScore: item.maxScore,
      daysLate: 0,
      penaltyPercent: 0,
      effectiveScore: 0,
      effectivePercent: 0,
      countsTowardGrade: true,
    };
  }

  if (entry.status === 'late') {
    const daysLate = Math.max(1, entry.daysLate || 1);
    const penaltyRate = Math.min(0.5, daysLate * 0.1);
    const effectiveScore = round1(entry.score * (1 - penaltyRate));
    const effectivePercent = round1((effectiveScore / item.maxScore) * 100);
    return {
      itemId: item.id,
      status: 'late',
      rawScore: entry.score,
      maxScore: item.maxScore,
      daysLate,
      penaltyPercent: Math.round(penaltyRate * 100),
      effectiveScore,
      effectivePercent,
      countsTowardGrade: true,
    };
  }

  const effectiveScore = round1(entry.score);
  const effectivePercent = round1((effectiveScore / item.maxScore) * 100);
  return {
    itemId: item.id,
    status: 'graded',
    rawScore: entry.score,
    maxScore: item.maxScore,
    daysLate: 0,
    penaltyPercent: 0,
    effectiveScore,
    effectivePercent,
    countsTowardGrade: true,
  };
}

/**
 * Computes category breakdowns and weighted overall percentage for one student.
 * Categories with no graded/missing/late items yet are omitted and remaining weights
 * are re-normalized so "work not graded yet doesn't count yet".
 */
export function computeStudentGradeSummary(rawScoresMap, items = GRADED_ITEMS) {
  const evaluatedItems = {};
  const categoryTotals = {
    quiz: { earned: 0, possible: 0, counted: 0, totalItems: 0 },
    assignment: { earned: 0, possible: 0, counted: 0, totalItems: 0 },
    midterm: { earned: 0, possible: 0, counted: 0, totalItems: 0 },
  };

  let gradedCount = 0;
  let lateCount = 0;
  let missingCount = 0;
  let notGradedCount = 0;

  for (const item of items) {
    const evaluated = evaluateItemScore(item, rawScoresMap[item.id]);
    evaluatedItems[item.id] = evaluated;

    const cat = categoryTotals[item.category];
    cat.totalItems += 1;

    if (evaluated.status === 'graded') gradedCount += 1;
    else if (evaluated.status === 'late') lateCount += 1;
    else if (evaluated.status === 'missing') missingCount += 1;
    else notGradedCount += 1;

    if (evaluated.countsTowardGrade) {
      cat.earned += evaluated.effectiveScore;
      cat.possible += item.maxScore;
      cat.counted += 1;
    }
  }

  const categoryBreakdown = {};
  let activeWeightSum = 0;
  let weightedPercentSum = 0;

  for (const [category, weight] of Object.entries(CATEGORY_WEIGHTS)) {
    const totals = categoryTotals[category];
    if (totals.counted > 0 && totals.possible > 0) {
      const percent = round1((totals.earned / totals.possible) * 100);
      activeWeightSum += weight;
      weightedPercentSum += percent * weight;
      categoryBreakdown[category] = {
        percent,
        weightPercent: Math.round(weight * 100),
        countedItems: totals.counted,
        totalItems: totals.totalItems,
      };
    } else {
      categoryBreakdown[category] = {
        percent: null,
        weightPercent: Math.round(weight * 100),
        countedItems: 0,
        totalItems: totals.totalItems,
      };
    }
  }

  const overallPercent =
    activeWeightSum > 0 ? round1(weightedPercentSum / activeWeightSum) : null;

  return {
    overallPercent,
    letterGrade: getLetterGrade(overallPercent),
    activeWeightPercent: Math.round(activeWeightSum * 100),
    categoryBreakdown,
    counts: {
      graded: gradedCount,
      late: lateCount,
      missing: missingCount,
      notGraded: notGradedCount,
    },
    scores: evaluatedItems,
  };
}
