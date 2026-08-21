export type ActivityType = "theory" | "questions" | "review" | "other";

export type TaskStatus = "pending" | "completed" | "skipped";
export type ReviewStatus = "pending" | "completed" | "skipped";
export type ReviewBucket = "overdue" | "today" | "upcoming";
export type TimerStatus = "idle" | "running" | "paused";
export type ObjectiveType = "competition" | "university" | "certification" | "residency" | "other";
export type PlanningMode = "weekly" | "cycle";
export type PlanStatus = "active" | "inactive" | "archived";
export type TopicStatus = "not_started" | "in_progress" | "completed";

export interface StudyPlanSummary {
  id: string;
  name: string;
  status: PlanStatus;
  objectiveType: ObjectiveType;
  examDate: string | null;
}

export interface StudyPlanDetails extends StudyPlanSummary {
  weeklyGoalMinutes: number;
  planningMode: PlanningMode;
  reviewCapacityPercent: number;
  minimumBlockMinutes: number;
}

export interface StudyTask {
  id: string;
  subjectId: string;
  topicId: string | null;
  reviewOccurrenceId: string | null;
  subject: string;
  topic: string;
  activity: ActivityType;
  durationMinutes: number;
  completedMinutes: number;
  status: TaskStatus;
  locked: boolean;
  color: string;
  softColor: string;
  scheduledLabel: string;
  scheduledDate: string;
  scheduledAt: string;
}

export interface ReviewItem {
  id: string;
  subjectId: string;
  topicId: string | null;
  subject: string;
  topic: string;
  bucket: ReviewBucket;
  dueLabel: string;
  dueAt: string;
  intervalLabel: string;
  step: number;
  recallRating: "difficult" | "normal" | "easy" | null;
  status: ReviewStatus;
  color: string;
  softColor: string;
}

export interface StudySession {
  id: string;
  planId: string;
  planName?: string;
  subjectId: string;
  topicId: string | null;
  date: string;
  startedAt: string;
  subject: string;
  topic: string;
  activity: ActivityType;
  durationSeconds: number;
  source: "timer" | "manual";
  notes?: string;
  pagesRead?: number;
  questionsTotal?: number;
  questionsCorrect?: number;
  color: string;
  softColor: string;
}

export interface HistoryFilters {
  days: 7 | 30 | 90;
  planId: string | null;
  subjectId: string | null;
  activity: ActivityType | null;
  search: string;
}

export interface HistoryCursor {
  startedAt: string;
  id: string;
}

export interface HistoryPageData {
  sessions: StudySession[];
  nextCursor: HistoryCursor | null;
}

export interface HistorySubjectOption {
  id: string;
  planId: string;
  name: string;
}

export interface HistoryCatalog {
  plans: StudyPlanSummary[];
  subjects: HistorySubjectOption[];
}

export interface SubjectPlan {
  id: string;
  name: string;
  shortName: string;
  color: string;
  softColor: string;
  targetMinutes: number;
  completedMinutes: number;
  importance: number;
  difficulty: number;
  sortOrder: number;
  topicsCompleted: number;
  topicsTotal: number;
}

export interface PlanTopic {
  id: string;
  subjectId: string;
  name: string;
  status: TopicStatus;
  sortOrder: number;
}

export interface AvailabilityDay {
  dayOfWeek: number;
  label: string;
  shortLabel: string;
  availableMinutes: number;
}

export interface WeekMetric {
  date: string;
  day: string;
  minutes: number;
  targetMinutes: number;
  isToday?: boolean;
}

export interface TimerState {
  sessionId: string | null;
  taskId: string | null;
  status: TimerStatus;
  accumulatedSeconds: number;
  startedAt: number | null;
}

export interface TimerCompletionDetails {
  notes: string;
  pagesRead: number | null;
  questionsTotal: number | null;
  questionsCorrect: number | null;
  createReview: boolean;
}

export interface PlanningAllocation {
  subjectId: string;
  priorityScore: number;
  allocatedMinutes: number;
}

export interface PlanningExplanation {
  algorithmVersion: string;
  planningMode: PlanningMode;
  generatedAt: string;
  availableMinutes: number;
  preservedMinutes: number;
  scheduledMinutes: number;
  generatedTasks: number;
  reviewTasks: number;
  allocations: PlanningAllocation[];
}

export interface StudyState {
  planId: string | null;
  planName: string;
  plan: StudyPlanDetails | null;
  plans: StudyPlanSummary[];
  weeklyGoalMinutes: number;
  currentStreak: number;
  tasks: StudyTask[];
  reviews: ReviewItem[];
  sessions: StudySession[];
  subjects: SubjectPlan[];
  topics: PlanTopic[];
  archivedSubjects: SubjectPlan[];
  archivedTopics: PlanTopic[];
  availability: AvailabilityDay[];
  reviewIntervals: number[];
  week: WeekMetric[];
  timer: TimerState;
  lastPlannedAt: string | null;
  planningExplanation: PlanningExplanation | null;
  timezone: string;
  weekStartsOn: number;
}
