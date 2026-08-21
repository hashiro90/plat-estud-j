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
  completeActiveTimerAction,
  completeReviewAction,
  discardTaskTimerAction,
  pauseTaskTimerAction,
  recordTaskSessionAction,
  reorganizeWeekAction,
  resumeTaskTimerAction,
  setTaskCompletedAction,
  startTaskTimerAction,
  updateSubjectMinutesAction,
} from "@/app/(app)/study-actions";
import type { ActionResult } from "@/lib/action-result";
import { LocalTimerDraftStore } from "@/lib/local-data-source";
import type { StudyState, TimerCompletionDetails } from "@/lib/types";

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
  finishTimer: (details: TimerCompletionDetails) => void;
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
  // Use serialized timer data for the server and the first browser render so
  // hydration cannot disagree by a few seconds. The real clock starts after
  // hydration below.
  const [clock, setClock] = useState(() => initialState.timer.startedAt ?? 0);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("saved");
  const [syncMessage, setSyncMessage] = useState("Dados salvos na nuvem");
  const [, startTransition] = useTransition();

  useEffect(() => {
    const localDraft = timerStoreRef.current.load(initialState.timer);
    const draft = initialState.timer.sessionId
      ? initialState.timer
      : localDraft.sessionId
        ? initialState.timer
        : localDraft;
    const taskStillExists = !draft.taskId || initialState.tasks.some((task) => task.id === draft.taskId);
    if (!taskStillExists) timerStoreRef.current.clear();
    setState((current) => ({ ...current, timer: taskStillExists ? draft : initialState.timer }));
    setClock(Date.now());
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
    <T,>(
      mutation: () => Promise<ActionResult<T>>,
      callbacks?: { onSuccess?: (result: ActionResult<T>) => void; onError?: () => void },
    ) => {
      setSyncStatus("saving");
      setSyncMessage("Salvando alterações…");
      startTransition(async () => {
        try {
          const result = await mutation();
          if (!result.ok) throw new Error(result.message);
          callbacks?.onSuccess?.(result);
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
    if (state.timer.status !== "idle") return;
    const startedAt = Date.now();
    setClock(Date.now());
    setState((current) => ({
      ...current,
      timer: {
        sessionId: null,
        taskId,
        status: "running",
        accumulatedSeconds: 0,
        startedAt,
      },
    }));
    runMutation(
      () => startTaskTimerAction(taskId),
      {
        onSuccess: (result) => {
          const sessionId = result.data?.id;
          if (!sessionId) throw new Error("O servidor não retornou o cronômetro iniciado.");
          setState((current) => ({
            ...current,
            timer: { ...current.timer, sessionId },
          }));
        },
        onError: () => {
          setState((current) => ({
            ...current,
            timer: { sessionId: null, taskId: null, status: "idle", accumulatedSeconds: 0, startedAt: null },
          }));
          timerStoreRef.current.clear();
        },
      },
    );
  }, [runMutation, state.timer.status]);

  const pauseTimer = useCallback(() => {
    const sessionId = state.timer.sessionId;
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
    if (sessionId) {
      runMutation(
        () => pauseTaskTimerAction(sessionId),
        {
          onError: () => {
            setClock(Date.now());
            setState((current) => ({
              ...current,
              timer: {
                ...current.timer,
                status: "running",
                accumulatedSeconds: timerSeconds(state, Date.now()),
                startedAt: Date.now(),
              },
            }));
          },
        },
      );
    }
  }, [runMutation, state]);

  const resumeTimer = useCallback(() => {
    const sessionId = state.timer.sessionId;
    setClock(Date.now());
    setState((current) => {
      if (current.timer.status !== "paused") return current;
      return {
        ...current,
        timer: { ...current.timer, status: "running", startedAt: Date.now() },
      };
    });
    if (sessionId) {
      runMutation(
        () => resumeTaskTimerAction(sessionId),
        {
          onError: () => {
            setState((current) => ({
              ...current,
              timer: { ...current.timer, status: "paused", startedAt: null },
            }));
          },
        },
      );
    }
  }, [runMutation, state.timer.sessionId]);

  const finishTimer = useCallback((details: TimerCompletionDetails) => {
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
          notes: details.notes.trim() || undefined,
          pagesRead: details.pagesRead ?? undefined,
          questionsTotal: details.questionsTotal ?? undefined,
          questionsCorrect: details.questionsCorrect ?? undefined,
          color: task.color,
          softColor: task.softColor,
        },
        ...current.sessions,
      ],
      timer: {
        sessionId: state.timer.sessionId,
        taskId: task.id,
        status: "paused",
        accumulatedSeconds: durationSeconds,
        startedAt: null,
      },
    }));
    const mutation = state.timer.sessionId
      ? () => completeActiveTimerAction({
          sessionId: state.timer.sessionId!,
          notes: details.notes,
          pagesRead: details.pagesRead,
          questionsTotal: details.questionsTotal,
          questionsCorrect: details.questionsCorrect,
          createReview: details.createReview,
        })
      : () => recordTaskSessionAction({
          taskId: task.id,
          durationSeconds,
          notes: details.notes,
          pagesRead: details.pagesRead,
          questionsTotal: details.questionsTotal,
          questionsCorrect: details.questionsCorrect,
          createReview: details.createReview,
        });
    runMutation(
      mutation,
      {
        onSuccess: () => {
          setState((current) => ({
            ...current,
            timer: { sessionId: null, taskId: null, status: "idle", accumulatedSeconds: 0, startedAt: null },
          }));
          timerStoreRef.current.clear();
        },
      },
    );
  }, [runMutation, state]);

  const cancelTimer = useCallback(() => {
    const sessionId = state.timer.sessionId;
    const clearTimer = () => {
      setState((current) => ({
        ...current,
        timer: { sessionId: null, taskId: null, status: "idle", accumulatedSeconds: 0, startedAt: null },
      }));
      timerStoreRef.current.clear();
    };
    if (!sessionId) {
      clearTimer();
      setSyncStatus("saved");
      setSyncMessage("Cronômetro descartado; nenhuma sessão foi criada.");
      return;
    }
    runMutation(
      () => discardTaskTimerAction(sessionId),
      { onSuccess: clearTimer },
    );
  }, [runMutation, state.timer.sessionId]);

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
