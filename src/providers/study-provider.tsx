"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";

import {
  completeReviewAction,
  recordTaskSessionAction,
  reorganizeWeekAction,
  setTaskCompletedAction,
  updateSubjectMinutesAction,
} from "@/app/(app)/study-actions";
import type { ActionResult } from "@/lib/action-result";
import { LocalTimerDraftStore } from "@/lib/local-data-source";
import type { StudyState } from "@/lib/types";

export type SyncStatus = "saved" | "saving" | "error";

interface StudyContextValue {
  state: StudyState;
  elapsedSeconds: number;
  activeTask: StudyState["tasks"][number] | null;
  syncStatus: SyncStatus;
  syncMessage: string;
  startTimer: (taskId: string) => void;
  pauseTimer: () => void;
  resumeTimer: () => void;
  finishTimer: () => void;
  cancelTimer: () => void;
  completeTask: (taskId: string) => void;
  completeReview: (reviewId: string, rating?: "difficult" | "normal" | "easy", durationMinutes?: number) => void;
  adjustSubjectMinutes: (subjectId: string, delta: number) => void;
  reorganizeWeek: () => void;
}

const StudyContext = createContext<StudyContextValue | null>(null);

function timerSeconds(state: StudyState, now: number): number {
  const { timer } = state;
  if (timer.status !== "running" || timer.startedAt === null) {
    return timer.accumulatedSeconds;
  }

  return timer.accumulatedSeconds + Math.max(0, Math.floor((now - timer.startedAt) / 1000));
}

function todayIso() {
  const date = new Date();
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

export function StudyProvider({
  children,
  initialState,
}: {
  children: ReactNode;
  initialState: StudyState;
}) {
  const router = useRouter();
  const timerStoreRef = useRef(new LocalTimerDraftStore());
  const [state, setState] = useState<StudyState>(initialState);
  const [hydrated, setHydrated] = useState(false);
  const [clock, setClock] = useState(() => Date.now());
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("saved");
  const [syncMessage, setSyncMessage] = useState("Dados salvos na nuvem");
  const [, startTransition] = useTransition();

  useEffect(() => {
    const draft = timerStoreRef.current.load(initialState.timer);
    const taskStillExists = !draft.taskId || initialState.tasks.some((task) => task.id === draft.taskId);
    if (!taskStillExists) timerStoreRef.current.clear();
    setState((current) => ({ ...current, timer: taskStillExists ? draft : initialState.timer }));
    setHydrated(true);
  }, [initialState.tasks, initialState.timer]);

  useEffect(() => {
    // A refreshed Server Component delivers the authoritative database snapshot.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState((current) => ({ ...initialState, timer: current.timer }));
  }, [initialState]);

  useEffect(() => {
    if (!hydrated) return;
    timerStoreRef.current.save(state.timer);
  }, [hydrated, state.timer]);

  useEffect(() => {
    if (state.timer.status !== "running") return;
    const intervalId = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(intervalId);
  }, [state.timer.status]);

  const runMutation = useCallback(
    (
      mutation: () => Promise<ActionResult>,
      callbacks?: { onSuccess?: () => void; onError?: () => void },
    ) => {
      setSyncStatus("saving");
      setSyncMessage("Salvando alterações…");
      startTransition(async () => {
        try {
          const result = await mutation();
          if (!result.ok) throw new Error(result.message);
          callbacks?.onSuccess?.();
          router.refresh();
          setSyncStatus("saved");
          setSyncMessage(result.message);
        } catch (error) {
          callbacks?.onError?.();
          setSyncStatus("error");
          setSyncMessage(error instanceof Error ? error.message : "Falha ao sincronizar");
          router.refresh();
        }
      });
    },
    [router],
  );

  const elapsedSeconds = timerSeconds(state, clock);
  const activeTask = state.tasks.find((task) => task.id === state.timer.taskId) ?? null;

  const startTimer = useCallback((taskId: string) => {
    setClock(Date.now());
    setState((current) => ({
      ...current,
      timer: {
        taskId,
        status: "running",
        accumulatedSeconds: 0,
        startedAt: Date.now(),
      },
    }));
  }, []);

  const pauseTimer = useCallback(() => {
    setState((current) => {
      if (current.timer.status !== "running") return current;
      return {
        ...current,
        timer: {
          ...current.timer,
          status: "paused",
          accumulatedSeconds: timerSeconds(current, Date.now()),
          startedAt: null,
        },
      };
    });
  }, []);

  const resumeTimer = useCallback(() => {
    setClock(Date.now());
    setState((current) => {
      if (current.timer.status !== "paused") return current;
      return {
        ...current,
        timer: { ...current.timer, status: "running", startedAt: Date.now() },
      };
    });
  }, []);

  const finishTimer = useCallback(() => {
    const task = state.tasks.find((item) => item.id === state.timer.taskId);
    if (!task) return;

    const durationSeconds = Math.max(60, timerSeconds(state, Date.now()));
    setState((current) => ({
      ...current,
      tasks: current.tasks.map((item) =>
        item.id === task.id
          ? { ...item, status: "completed", scheduledLabel: "Concluído" }
          : item,
      ),
      sessions: [
        {
          id: `optimistic-${Date.now()}`,
          planId: state.planId ?? "",
          subjectId: task.subjectId,
          topicId: task.topicId,
          date: todayIso(),
          startedAt: new Date().toISOString(),
          subject: task.subject,
          topic: task.topic,
          activity: task.activity,
          durationSeconds,
          source: "timer",
          color: task.color,
          softColor: task.softColor,
        },
        ...current.sessions,
      ],
      timer: {
        taskId: task.id,
        status: "paused",
        accumulatedSeconds: durationSeconds,
        startedAt: null,
      },
    }));
    runMutation(
      () => recordTaskSessionAction(task.id, durationSeconds),
      {
        onSuccess: () => {
          setState((current) => ({
            ...current,
            timer: { taskId: null, status: "idle", accumulatedSeconds: 0, startedAt: null },
          }));
          timerStoreRef.current.clear();
        },
      },
    );
  }, [runMutation, state]);

  const cancelTimer = useCallback(() => {
    setState((current) => ({
      ...current,
      timer: { taskId: null, status: "idle", accumulatedSeconds: 0, startedAt: null },
    }));
    timerStoreRef.current.clear();
    setSyncStatus("saved");
    setSyncMessage("Cronômetro descartado; nenhuma sessão foi criada.");
  }, []);

  const completeTask = useCallback(
    (taskId: string) => {
      const currentTask = state.tasks.find((task) => task.id === taskId);
      if (!currentTask) return;
      if (currentTask.status === "completed" && currentTask.completedMinutes > 0) return;
      const completed = currentTask.status !== "completed";
      setState((current) => ({
        ...current,
        tasks: current.tasks.map((task) =>
          task.id === taskId
            ? {
                ...task,
                status: completed ? "completed" : "pending",
                scheduledLabel: completed ? "Concluído" : "Depois",
              }
            : task,
        ),
      }));
      runMutation(() => setTaskCompletedAction(taskId, completed));
    },
    [runMutation, state.tasks],
  );

  const completeReview = useCallback(
    (reviewId: string, rating = "normal", durationMinutes = 10) => {
      setState((current) => ({
        ...current,
        reviews: current.reviews.map((review) =>
          review.id === reviewId ? { ...review, status: "completed" } : review,
        ),
      }));
      runMutation(() => completeReviewAction(reviewId, rating, durationMinutes));
    },
    [runMutation],
  );

  const adjustSubjectMinutes = useCallback(
    (subjectId: string, delta: number) => {
      const subject = state.subjects.find((item) => item.id === subjectId);
      if (!subject) return;
      const targetMinutes = Math.max(1, subject.targetMinutes + delta);
      setState((current) => ({
        ...current,
        subjects: current.subjects.map((item) =>
          item.id === subjectId ? { ...item, targetMinutes } : item,
        ),
      }));
      runMutation(() => updateSubjectMinutesAction(subjectId, targetMinutes));
    },
    [runMutation, state.subjects],
  );

  const reorganizeWeek = useCallback(() => {
    runMutation(reorganizeWeekAction);
  }, [runMutation]);

  const value = useMemo<StudyContextValue>(
    () => ({
      state,
      elapsedSeconds,
      activeTask,
      syncStatus,
      syncMessage,
      startTimer,
      pauseTimer,
      resumeTimer,
      finishTimer,
      cancelTimer,
      completeTask,
      completeReview,
      adjustSubjectMinutes,
      reorganizeWeek,
    }),
    [
      activeTask,
      adjustSubjectMinutes,
      completeReview,
      completeTask,
      elapsedSeconds,
      finishTimer,
      cancelTimer,
      pauseTimer,
      reorganizeWeek,
      resumeTimer,
      startTimer,
      state,
      syncMessage,
      syncStatus,
    ],
  );

  return <StudyContext.Provider value={value}>{children}</StudyContext.Provider>;
}

export function useStudy() {
  const context = useContext(StudyContext);
  if (!context) throw new Error("useStudy must be used inside StudyProvider");
  return context;
}
