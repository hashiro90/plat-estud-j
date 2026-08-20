export type ActivityType = "theory" | "questions" | "review" | "other";

export type TaskStatus = "pending" | "completed";

export type ReviewStatus = "pending" | "completed" | "skipped";

export type ReviewBucket = "overdue" | "today" | "upcoming";

export type TimerStatus = "idle" | "running" | "paused";

export interface StudyTask {
  id: string;
  subject: string;
  topic: string;
  activity: ActivityType;
  durationMinutes: number;
  status: TaskStatus;
  color: string;
  softColor: string;
  scheduledLabel: string;
  scheduledDate: string;
}

export interface ReviewItem {
  id: string;
  subject: string;
  topic: string;
  bucket: ReviewBucket;
  dueLabel: string;
  intervalLabel: string;
  status: ReviewStatus;
  color: string;
  softColor: string;
}

export interface StudySession {
  id: string;
  date: string;
  subject: string;
  topic: string;
  activity: ActivityType;
  durationSeconds: number;
  source: "timer" | "manual";
  questionsTotal?: number;
  questionsCorrect?: number;
  color: string;
  softColor: string;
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
  topicsCompleted: number;
  topicsTotal: number;
}

export interface WeekMetric {
  day: string;
  minutes: number;
  targetMinutes: number;
  isToday?: boolean;
}

export interface TimerState {
  taskId: string | null;
  status: TimerStatus;
  accumulatedSeconds: number;
  startedAt: number | null;
}

export interface StudyState {
  planName: string;
  weeklyGoalMinutes: number;
  currentStreak: number;
  tasks: StudyTask[];
  reviews: ReviewItem[];
  sessions: StudySession[];
  subjects: SubjectPlan[];
  week: WeekMetric[];
  timer: TimerState;
  lastPlannedAt: string;
}
