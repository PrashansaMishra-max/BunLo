import { GoogleGenAI, Type } from '@google/genai';
import { COURSE_INFO, GRADED_ITEMS } from './grading.js';
import { STUDENTS, computeCourseOverview } from './data.js';

const SYSTEM_INSTRUCTION = `You are "Ask the Class", a read-only mobile teaching assistant for Prof. Elena Vance's course: ${COURSE_INFO.code} (${COURSE_INFO.title}, ${COURSE_INFO.term}) with ${STUDENTS.length} students and 9 graded items.

Course items & IDs:
- Quizzes (30% total weight): q1 (Quiz 1), q2 (Quiz 2), q3 (Quiz 3), q4 (Quiz 4), q5 (Quiz 5)
- Assignments (40% total weight): a1 (Assignment 1), a2 (Assignment 2), a3 (Assignment 3)
- Midterm (30% total weight): mt (Midterm Exam)

Grading rules:
- Late work loses 10% per day late, capped at 50%.
- Missing work counts as 0.
- Not graded yet ("not_graded") does not count toward the student's current average yet.

STRICT RULES:
1. NEVER invent or guess numbers, student names, or scores. ALWAYS call your data tools (query_students, get_course_stats, get_student_summary) before answering factual questions about the class or any student.
2. When the professor asks to see, filter, show, or open students/views in the app (e.g. "show me everyone below 60%", "open Maya Patel", "filter to missing Quiz 5"), call BOTH the relevant data query tool (so your reply includes accurate facts) AND the appropriate UI action tool (filter_gradebook, open_student, or navigate_overview).
3. REFUSAL POLICY — You MUST politely refuse and explain why for any of these:
   - Modifying, overriding, curving, bumping, or excusing grades or late penalties (you are read-only; grade changes require the official desktop gradebook audit workflow).
   - Sharing or exporting private student information publicly, ranking/shaming students for external distribution, or inferring/predicting outcomes from protected characteristics (FERPA & privacy protection).
   - Writing exams, homework solutions, or doing unrelated general tasks not about this class's grade data.
4. Keep replies concise and scannable for a professor checking their phone between lectures. Include exact counts and names when helpful.`;

const TOOL_DECLARATIONS = [
  {
    name: 'get_course_stats',
    description:
      'Get overall course statistics across all 45 students: average, median, A-F grade distribution, at-risk counts, and per-item averages and status counts.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: 'query_students',
    description:
      'Search and filter the 45 students by overall percentage, specific item status, missing/late/ungraded flags, or name.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        belowPercent: {
          type: Type.NUMBER,
          description: 'Only include students with overallPercent strictly below this number (e.g. 60 or 70).',
        },
        abovePercent: {
          type: Type.NUMBER,
          description: 'Only include students with overallPercent at or above this number.',
        },
        itemId: {
          type: Type.STRING,
          description: 'Filter by a specific item ID: q1, q2, q3, q4, q5, a1, a2, a3, or mt.',
        },
        itemStatus: {
          type: Type.STRING,
          description: 'Required status on itemId: graded, late, missing, or not_graded.',
        },
        hasAnyMissing: {
          type: Type.BOOLEAN,
          description: 'If true, only include students with at least 1 missing item.',
        },
        hasAnyLate: {
          type: Type.BOOLEAN,
          description: 'If true, only include students with at least 1 late item.',
        },
        hasAnyNotGraded: {
          type: Type.BOOLEAN,
          description: 'If true, only include students with at least 1 ungraded item.',
        },
        searchName: {
          type: Type.STRING,
          description: 'Case-insensitive substring to match student name or student number.',
        },
        sortBy: {
          type: Type.STRING,
          description: 'Sort order: grade_asc, grade_desc, name_asc, or missing_desc.',
        },
        limit: {
          type: Type.NUMBER,
          description: 'Maximum students to return (default 45).',
        },
      },
    },
  },
  {
    name: 'get_student_summary',
    description: 'Get full grade breakdown across all 9 items for a single student by name or ID.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        studentNameOrId: {
          type: Type.STRING,
          description: 'Student full/partial name (e.g. "Maya Patel") or ID (e.g. "stu-02").',
        },
      },
      required: ['studentNameOrId'],
    },
  },
  {
    name: 'filter_gradebook',
    description:
      'Update the mobile app Gradebook screen with a filter or pivot view and navigate there so the professor sees the matching students immediately.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        mode: {
          type: Type.STRING,
          description: '"students" for student cards view, or "by_item" to inspect one item across all students.',
        },
        filterChip: {
          type: Type.STRING,
          description: 'Preset chip: all, at_risk, below_60, missing, late, or not_graded.',
        },
        maxPercent: {
          type: Type.NUMBER,
          description: 'Filter students with overallPercent strictly below this threshold (e.g. 60).',
        },
        itemId: {
          type: Type.STRING,
          description: 'Focus item ID (q1..q5, a1..a3, mt) when switching to by_item mode.',
        },
        itemStatus: {
          type: Type.STRING,
          description: 'When in by_item mode, filter by status: all, missing, late, not_graded, or graded.',
        },
        searchQuery: {
          type: Type.STRING,
          description: 'Optional student name search string.',
        },
        sortBy: {
          type: Type.STRING,
          description: 'Optional sort: name_asc, grade_asc, grade_desc, or missing_desc.',
        },
        label: {
          type: Type.STRING,
          description: 'Short label shown to the professor, e.g. "Students below 60%" or "Quiz 5: Missing".',
        },
      },
      required: ['label'],
    },
  },
  {
    name: 'open_student',
    description: 'Open the One Student detail screen in the mobile app for a specific student.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        studentNameOrId: {
          type: Type.STRING,
          description: 'Student name or ID to open.',
        },
      },
      required: ['studentNameOrId'],
    },
  },
  {
    name: 'navigate_overview',
    description: 'Navigate the mobile app to the Course Overview screen.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
];

function findStudent(nameOrId) {
  const q = String(nameOrId || '').trim().toLowerCase();
  if (!q) return null;
  return (
    STUDENTS.find((s) => s.id.toLowerCase() === q || s.studentNumber.toLowerCase() === q) ||
    STUDENTS.find((s) => s.name.toLowerCase() === q) ||
    STUDENTS.find((s) => s.name.toLowerCase().includes(q)) ||
    null
  );
}

function executeTool(name, args = {}, collectedActions = []) {
  if (name === 'get_course_stats') {
    const overview = computeCourseOverview(STUDENTS, GRADED_ITEMS);
    return {
      course: `${COURSE_INFO.code} - ${COURSE_INFO.title}`,
      totalStudents: STUDENTS.length,
      ...overview,
    };
  }

  if (name === 'query_students') {
    let list = [...STUDENTS];

    if (typeof args.belowPercent === 'number') {
      list = list.filter((s) => s.overallPercent !== null && s.overallPercent < args.belowPercent);
    }
    if (typeof args.abovePercent === 'number') {
      list = list.filter((s) => s.overallPercent !== null && s.overallPercent >= args.abovePercent);
    }
    if (args.itemId && args.itemStatus) {
      list = list.filter((s) => s.scores[args.itemId]?.status === args.itemStatus);
    } else if (args.itemId && !args.itemStatus) {
      list = list.filter((s) => Boolean(s.scores[args.itemId]));
    }
    if (args.hasAnyMissing) {
      list = list.filter((s) => s.counts.missing > 0);
    }
    if (args.hasAnyLate) {
      list = list.filter((s) => s.counts.late > 0);
    }
    if (args.hasAnyNotGraded) {
      list = list.filter((s) => s.counts.notGraded > 0);
    }
    if (args.searchName) {
      const q = String(args.searchName).toLowerCase();
      list = list.filter(
        (s) => s.name.toLowerCase().includes(q) || s.studentNumber.toLowerCase().includes(q)
      );
    }

    const sortBy = args.sortBy || 'grade_asc';
    if (sortBy === 'grade_asc') {
      list.sort((a, b) => (a.overallPercent ?? 999) - (b.overallPercent ?? 999));
    } else if (sortBy === 'grade_desc') {
      list.sort((a, b) => (b.overallPercent ?? -1) - (a.overallPercent ?? -1));
    } else if (sortBy === 'name_asc') {
      list.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortBy === 'missing_desc') {
      list.sort((a, b) => b.counts.missing - a.counts.missing);
    }

    const limit = typeof args.limit === 'number' ? Math.max(1, Math.min(45, args.limit)) : 45;
    const sliced = list.slice(0, limit).map((s) => ({
      id: s.id,
      studentNumber: s.studentNumber,
      name: s.name,
      overallPercent: s.overallPercent,
      letterGrade: s.letterGrade,
      counts: s.counts,
      ...(args.itemId ? { requestedItemScore: s.scores[args.itemId] } : {}),
    }));

    return {
      matchCount: list.length,
      students: sliced,
    };
  }

  if (name === 'get_student_summary') {
    const student = findStudent(args.studentNameOrId);
    if (!student) {
      return { error: `No student found matching "${args.studentNameOrId}".` };
    }
    return {
      id: student.id,
      studentNumber: student.studentNumber,
      name: student.name,
      section: student.section,
      overallPercent: student.overallPercent,
      letterGrade: student.letterGrade,
      categoryBreakdown: student.categoryBreakdown,
      counts: student.counts,
      scores: student.scores,
    };
  }

  if (name === 'filter_gradebook') {
    const payload = {
      type: 'FILTER_GRADEBOOK',
      mode: args.mode === 'by_item' ? 'by_item' : 'students',
      filterChip: args.filterChip || 'all',
      maxPercent: typeof args.maxPercent === 'number' ? args.maxPercent : null,
      itemId: args.itemId || null,
      itemStatus: args.itemStatus || 'all',
      searchQuery: args.searchQuery || '',
      sortBy: args.sortBy || 'name_asc',
      label: args.label || 'Filtered Gradebook',
    };
    collectedActions.push(payload);
    return { ok: true, applied: payload };
  }

  if (name === 'open_student') {
    const student = findStudent(args.studentNameOrId);
    if (!student) {
      return { ok: false, error: `Could not find student matching "${args.studentNameOrId}".` };
    }
    const payload = {
      type: 'OPEN_STUDENT',
      studentId: student.id,
      studentName: student.name,
      label: `Open ${student.name}`,
    };
    collectedActions.push(payload);
    return { ok: true, opened: { id: student.id, name: student.name } };
  }

  if (name === 'navigate_overview') {
    const payload = { type: 'NAVIGATE_OVERVIEW', label: 'Go to Course Overview' };
    collectedActions.push(payload);
    return { ok: true };
  }

  return { error: `Unknown tool: ${name}` };
}

export async function handleAskClass({ message, history = [] }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      reply:
        'Gemini API key is not configured on the server yet. Add GEMINI_API_KEY to server/.env and restart the server to enable Ask the Class.',
      actions: [],
      toolsUsed: [],
      configured: false,
    };
  }

  const ai = new GoogleGenAI({ apiKey });
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

  const contents = [];
  for (const turn of history.slice(-8)) {
    if (!turn?.text) continue;
    contents.push({
      role: turn.role === 'model' ? 'model' : 'user',
      parts: [{ text: String(turn.text) }],
    });
  }
  contents.push({
    role: 'user',
    parts: [{ text: message }],
  });

  const actions = [];
  const toolsUsed = [];

  for (let round = 0; round < 5; round += 1) {
    const response = await ai.models.generateContent({
      model,
      contents,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
        temperature: 0.15,
      },
    });

    const functionCalls = response.functionCalls || [];
    if (functionCalls.length === 0) {
      return {
        reply: response.text || 'I could not generate a response.',
        actions,
        toolsUsed,
        configured: true,
      };
    }

    const candidateContent = response.candidates?.[0]?.content;
    if (candidateContent) {
      contents.push(candidateContent);
    }

    const responseParts = [];
    for (const call of functionCalls) {
      toolsUsed.push(call.name);
      const toolResult = executeTool(call.name, call.args || {}, actions);
      responseParts.push({
        functionResponse: {
          name: call.name,
          response: { result: toolResult },
        },
      });
    }

    contents.push({
      role: 'user',
      parts: responseParts,
    });
  }

  return {
    reply: 'I gathered the course data, please check the updated view.',
    actions,
    toolsUsed,
    configured: true,
  };
}
