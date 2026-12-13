import test from 'node:test';
import assert from 'node:assert/strict';
import { computeStudentGradeSummary, evaluateItemScore, GRADED_ITEMS } from '../src/grading.js';
import { STUDENTS, computeCourseOverview } from '../src/data.js';

test('evaluateItemScore handles graded, late penalty cap, missing=0, and not_graded', () => {
  const quiz = GRADED_ITEMS[0]; // maxScore: 20

  const graded = evaluateItemScore(quiz, { status: 'graded', score: 18 });
  assert.equal(graded.effectiveScore, 18);
  assert.equal(graded.effectivePercent, 90);
  assert.equal(graded.countsTowardGrade, true);

  const late2Days = evaluateItemScore(quiz, { status: 'late', score: 20, daysLate: 2 });
  assert.equal(late2Days.penaltyPercent, 20);
  assert.equal(late2Days.effectiveScore, 16);
  assert.equal(late2Days.effectivePercent, 80);

  const late7DaysCapped = evaluateItemScore(quiz, { status: 'late', score: 20, daysLate: 7 });
  assert.equal(late7DaysCapped.penaltyPercent, 50);
  assert.equal(late7DaysCapped.effectiveScore, 10);
  assert.equal(late7DaysCapped.effectivePercent, 50);

  const missing = evaluateItemScore(quiz, { status: 'missing' });
  assert.equal(missing.effectiveScore, 0);
  assert.equal(missing.effectivePercent, 0);
  assert.equal(missing.countsTowardGrade, true);

  const ungraded = evaluateItemScore(quiz, { status: 'not_graded' });
  assert.equal(ungraded.effectiveScore, null);
  assert.equal(ungraded.countsTowardGrade, false);
});

test('computeStudentGradeSummary weights 30/40/30 and re-normalizes ungraded categories', () => {
  const allGraded = {
    q1: { status: 'graded', score: 20 },
    q2: { status: 'graded', score: 20 },
    q3: { status: 'graded', score: 20 },
    q4: { status: 'graded', score: 20 },
    q5: { status: 'graded', score: 20 }, // quiz = 100% (30%)
    a1: { status: 'graded', score: 80 },
    a2: { status: 'graded', score: 80 },
    a3: { status: 'graded', score: 80 }, // assignment = 80% (40%)
    mt: { status: 'graded', score: 70 }, // midterm = 70% (30%)
  };
  const full = computeStudentGradeSummary(allGraded);
  // 100*0.3 + 80*0.4 + 70*0.3 = 30 + 32 + 21 = 83%
  assert.equal(full.overallPercent, 83);
  assert.equal(full.letterGrade, 'B');

  const withoutMidterm = { ...allGraded, mt: { status: 'not_graded' } };
  const partial = computeStudentGradeSummary(withoutMidterm);
  // (100*0.3 + 80*0.4) / 0.7 = 62 / 0.7 = 88.6%
  assert.equal(partial.overallPercent, 88.6);
  assert.equal(partial.counts.notGraded, 1);
});

test('generated course dataset has 45 students, 9 items, and valid overview stats', () => {
  assert.equal(STUDENTS.length, 45);
  assert.equal(GRADED_ITEMS.length, 9);
  const overview = computeCourseOverview(STUDENTS, GRADED_ITEMS);
  assert.ok(overview.averagePercent > 50 && overview.averagePercent < 95);
  assert.ok(overview.alerts.totalMissingSubmissions > 0);
  assert.ok(overview.alerts.totalLateSubmissions > 0);
  assert.ok(overview.alerts.totalUngradedSubmissions > 0);
});
