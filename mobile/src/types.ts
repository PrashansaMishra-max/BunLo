export type ItemCategory = 'quiz' | 'assignment' | 'midterm';
export type ScoreStatus = 'graded' | 'late' | 'missing' | 'not_graded';

export interface CourseInfo {
  id: string;
  code: string;
  title: string;
  term: string;
  instructor: string;
  totalStudents: number;
  weights: Record<ItemCategory, number>;
}

export interface GradedItem {
  id: string;
  shortLabel: string;
  title: string;
  category: ItemCategory;
  maxScore: number;
  dueDate: string;
}

export interface EvaluatedScore {
  itemId: string;
  status: ScoreStatus;
  rawScore: number | null;
  maxScore: number;
  daysLate: number;
  penaltyPercent: number;
  effectiveScore: number | null;
  effectivePercent: number | null;
  countsTowardGrade: boolean;
}

export interface CategorySummary {
  percent: number | null;
  weightPercent: number;
  countedItems: number;
  totalItems: number;
}

export interface StudentCounts {
  graded: number;
  late: number;
  missing: number;
  notGraded: number;
}

export interface StudentListItem {
  id: string;
  studentNumber: string;
  name: string;
  email: string;
  section: string;
  overallPercent: number | null;
  letterGrade: string;
  activeWeightPercent: number;
  categoryBreakdown: Record<ItemCategory, CategorySummary>;
  counts: StudentCounts;
  scores: Record<string, EvaluatedScore>;
}

export interface ItemSubmissionMeta {
  submittedAt: string | null;
  gradedAt: string | null;
  gradedBy: string | null;
  feedback: string;
}

export interface StudentDetail extends StudentListItem {
  details: {
    attendancePercent: number;
    officeHoursVisits: number;
    lastActive: string;
    instructorNote: string;
    classRank: number;
    percentile: number;
    itemMeta: Record<string, ItemSubmissionMeta>;
  };
}

export interface ItemOverview extends GradedItem {
  averagePercent: number | null;
  counts: StudentCounts;
}

export interface CourseOverviewData {
  course: CourseInfo;
  items: GradedItem[];
  overview: {
    averagePercent: number;
    medianPercent: number;
    distribution: Record<'A' | 'B' | 'C' | 'D' | 'F', number>;
    alerts: {
      atRiskBelow70: number;
      failingBelow60: number;
      studentsWithMissing: number;
      totalMissingSubmissions: number;
      totalLateSubmissions: number;
      totalUngradedSubmissions: number;
    };
    items: ItemOverview[];
  };
  generatedAt: string;
}

export type GradebookMode = 'students' | 'by_item';
export type StudentFilterChip =
  | 'all'
  | 'at_risk'
  | 'below_60'
  | 'missing'
  | 'late'
  | 'not_graded';
export type StudentSortBy = 'name_asc' | 'grade_asc' | 'grade_desc' | 'missing_desc';
export type ItemStatusFilter = 'all' | ScoreStatus;

export interface GradebookFilterState {
  mode: GradebookMode;
  filterChip: StudentFilterChip;
  maxPercent: number | null;
  itemId: string;
  itemStatus: ItemStatusFilter;
  searchQuery: string;
  sortBy: StudentSortBy;
  aiFilterLabel: string | null;
}

export type ChatAction =
  | {
      type: 'FILTER_GRADEBOOK';
      mode: GradebookMode;
      filterChip: StudentFilterChip;
      maxPercent: number | null;
      itemId: string | null;
      itemStatus: ItemStatusFilter;
      searchQuery: string;
      sortBy: StudentSortBy;
      label: string;
    }
  | {
      type: 'OPEN_STUDENT';
      studentId: string;
      studentName: string;
      label: string;
    }
  | {
      type: 'NAVIGATE_OVERVIEW';
      label: string;
    };

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  actions?: ChatAction[];
  error?: boolean;
  timestamp: string;
}
