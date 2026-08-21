export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.15"
  }
  public: {
    Tables: {
      availability_slots: {
        Row: {
          available_minutes: number
          created_at: string
          day_of_week: number
          id: number
          plan_id: number
          updated_at: string
          user_id: string
        }
        Insert: {
          available_minutes: number
          created_at?: string
          day_of_week: number
          id?: never
          plan_id: number
          updated_at?: string
          user_id: string
        }
        Update: {
          available_minutes?: number
          created_at?: string
          day_of_week?: number
          id?: never
          plan_id?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "availability_slots_plan_user_fk"
            columns: ["plan_id", "user_id"]
            isOneToOne: false
            referencedRelation: "study_plans"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      plan_subjects: {
        Row: {
          archived_at: string | null
          color: string
          created_at: string
          difficulty: number
          id: number
          importance: number
          name: string
          plan_id: number
          short_name: string
          soft_color: string
          sort_order: number
          target_minutes: number
          updated_at: string
          user_id: string
        }
        Insert: {
          archived_at?: string | null
          color?: string
          created_at?: string
          difficulty?: number
          id?: never
          importance?: number
          name: string
          plan_id: number
          short_name: string
          soft_color?: string
          sort_order?: number
          target_minutes?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          archived_at?: string | null
          color?: string
          created_at?: string
          difficulty?: number
          id?: never
          importance?: number
          name?: string
          plan_id?: number
          short_name?: string
          soft_color?: string
          sort_order?: number
          target_minutes?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "plan_subjects_plan_user_fk"
            columns: ["plan_id", "user_id"]
            isOneToOne: false
            referencedRelation: "study_plans"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      plan_topics: {
        Row: {
          archived_at: string | null
          created_at: string
          id: number
          name: string
          plan_id: number
          sort_order: number
          status: string
          subject_id: number
          updated_at: string
          user_id: string
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          id?: never
          name: string
          plan_id: number
          sort_order?: number
          status?: string
          subject_id: number
          updated_at?: string
          user_id: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          id?: never
          name?: string
          plan_id?: number
          sort_order?: number
          status?: string
          subject_id?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "plan_topics_subject_plan_user_fk"
            columns: ["subject_id", "plan_id", "user_id"]
            isOneToOne: false
            referencedRelation: "plan_subjects"
            referencedColumns: ["id", "plan_id", "user_id"]
          },
        ]
      }
      planning_versions: {
        Row: {
          algorithm_version: string
          generated_at: string
          id: number
          input_snapshot: Json
          output_snapshot: Json
          plan_id: number
          updated_at: string
          user_id: string
          week_start: string
        }
        Insert: {
          algorithm_version?: string
          generated_at?: string
          id?: never
          input_snapshot?: Json
          output_snapshot?: Json
          plan_id: number
          updated_at?: string
          user_id: string
          week_start: string
        }
        Update: {
          algorithm_version?: string
          generated_at?: string
          id?: never
          input_snapshot?: Json
          output_snapshot?: Json
          plan_id?: number
          updated_at?: string
          user_id?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "planning_versions_plan_user_fk"
            columns: ["plan_id", "user_id"]
            isOneToOne: false
            referencedRelation: "study_plans"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string
          id: string
          onboarding_completed_at: string | null
          timezone: string
          updated_at: string
          week_starts_on: number
        }
        Insert: {
          created_at?: string
          display_name?: string
          id: string
          onboarding_completed_at?: string | null
          timezone?: string
          updated_at?: string
          week_starts_on?: number
        }
        Update: {
          created_at?: string
          display_name?: string
          id?: string
          onboarding_completed_at?: string | null
          timezone?: string
          updated_at?: string
          week_starts_on?: number
        }
        Relationships: []
      }
      review_occurrences: {
        Row: {
          chain_id: string
          completed_at: string | null
          completed_session_id: number | null
          created_at: string
          due_at: string
          id: number
          plan_id: number
          recall_rating: string | null
          source_session_id: number | null
          status: string
          step: number
          subject_id: number
          topic_id: number | null
          updated_at: string
          user_id: string
        }
        Insert: {
          chain_id?: string
          completed_at?: string | null
          completed_session_id?: number | null
          created_at?: string
          due_at: string
          id?: never
          plan_id: number
          recall_rating?: string | null
          source_session_id?: number | null
          status?: string
          step?: number
          subject_id: number
          topic_id?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          chain_id?: string
          completed_at?: string | null
          completed_session_id?: number | null
          created_at?: string
          due_at?: string
          id?: never
          plan_id?: number
          recall_rating?: string | null
          source_session_id?: number | null
          status?: string
          step?: number
          subject_id?: number
          topic_id?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "review_occurrences_completed_session_fk"
            columns: ["completed_session_id", "plan_id", "user_id"]
            isOneToOne: false
            referencedRelation: "study_sessions"
            referencedColumns: ["id", "plan_id", "user_id"]
          },
          {
            foreignKeyName: "review_occurrences_plan_user_fk"
            columns: ["plan_id", "user_id"]
            isOneToOne: false
            referencedRelation: "study_plans"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "review_occurrences_source_session_fk"
            columns: ["source_session_id", "plan_id", "user_id"]
            isOneToOne: false
            referencedRelation: "study_sessions"
            referencedColumns: ["id", "plan_id", "user_id"]
          },
          {
            foreignKeyName: "review_occurrences_subject_plan_user_fk"
            columns: ["subject_id", "plan_id", "user_id"]
            isOneToOne: false
            referencedRelation: "plan_subjects"
            referencedColumns: ["id", "plan_id", "user_id"]
          },
          {
            foreignKeyName: "review_occurrences_topic_subject_plan_user_fk"
            columns: ["topic_id", "subject_id", "plan_id", "user_id"]
            isOneToOne: false
            referencedRelation: "plan_topics"
            referencedColumns: ["id", "subject_id", "plan_id", "user_id"]
          },
        ]
      }
      review_profiles: {
        Row: {
          created_at: string
          difficult_factor: number
          easy_factor: number
          id: number
          interval_days: number[]
          plan_id: number
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          difficult_factor?: number
          easy_factor?: number
          id?: never
          interval_days?: number[]
          plan_id: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          difficult_factor?: number
          easy_factor?: number
          id?: never
          interval_days?: number[]
          plan_id?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "review_profiles_plan_user_fk"
            columns: ["plan_id", "user_id"]
            isOneToOne: true
            referencedRelation: "study_plans"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      study_plans: {
        Row: {
          created_at: string
          exam_date: string | null
          id: number
          minimum_block_minutes: number
          name: string
          objective_type: string
          planning_mode: string
          review_capacity_percent: number
          status: string
          updated_at: string
          user_id: string
          weekly_goal_minutes: number
        }
        Insert: {
          created_at?: string
          exam_date?: string | null
          id?: never
          minimum_block_minutes?: number
          name: string
          objective_type?: string
          planning_mode?: string
          review_capacity_percent?: number
          status?: string
          updated_at?: string
          user_id: string
          weekly_goal_minutes?: number
        }
        Update: {
          created_at?: string
          exam_date?: string | null
          id?: never
          minimum_block_minutes?: number
          name?: string
          objective_type?: string
          planning_mode?: string
          review_capacity_percent?: number
          status?: string
          updated_at?: string
          user_id?: string
          weekly_goal_minutes?: number
        }
        Relationships: [
          {
            foreignKeyName: "study_plans_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      study_session_segments: {
        Row: {
          created_at: string
          ended_at: string | null
          id: number
          session_id: number
          started_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          ended_at?: string | null
          id?: never
          session_id: number
          started_at: string
          user_id: string
        }
        Update: {
          created_at?: string
          ended_at?: string | null
          id?: never
          session_id?: number
          started_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_session_segments_session_user_fk"
            columns: ["session_id", "user_id"]
            isOneToOne: false
            referencedRelation: "study_sessions"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      study_sessions: {
        Row: {
          activity_type: string
          created_at: string
          duration_seconds: number
          ended_at: string | null
          id: number
          notes: string | null
          pages_read: number | null
          plan_id: number
          questions_correct: number | null
          questions_total: number | null
          source: string
          started_at: string
          status: string
          subject_id: number
          task_id: number | null
          topic_id: number | null
          updated_at: string
          user_id: string
        }
        Insert: {
          activity_type: string
          created_at?: string
          duration_seconds?: number
          ended_at?: string | null
          id?: never
          notes?: string | null
          pages_read?: number | null
          plan_id: number
          questions_correct?: number | null
          questions_total?: number | null
          source: string
          started_at: string
          status?: string
          subject_id: number
          task_id?: number | null
          topic_id?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          activity_type?: string
          created_at?: string
          duration_seconds?: number
          ended_at?: string | null
          id?: never
          notes?: string | null
          pages_read?: number | null
          plan_id?: number
          questions_correct?: number | null
          questions_total?: number | null
          source?: string
          started_at?: string
          status?: string
          subject_id?: number
          task_id?: number | null
          topic_id?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_sessions_plan_user_fk"
            columns: ["plan_id", "user_id"]
            isOneToOne: false
            referencedRelation: "study_plans"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "study_sessions_subject_plan_user_fk"
            columns: ["subject_id", "plan_id", "user_id"]
            isOneToOne: false
            referencedRelation: "plan_subjects"
            referencedColumns: ["id", "plan_id", "user_id"]
          },
          {
            foreignKeyName: "study_sessions_task_plan_user_fk"
            columns: ["task_id", "plan_id", "user_id"]
            isOneToOne: false
            referencedRelation: "study_tasks"
            referencedColumns: ["id", "plan_id", "user_id"]
          },
          {
            foreignKeyName: "study_sessions_topic_subject_plan_user_fk"
            columns: ["topic_id", "subject_id", "plan_id", "user_id"]
            isOneToOne: false
            referencedRelation: "plan_topics"
            referencedColumns: ["id", "subject_id", "plan_id", "user_id"]
          },
        ]
      }
      study_tasks: {
        Row: {
          completed_at: string | null
          completed_seconds: number
          created_at: string
          id: number
          locked: boolean
          plan_id: number
          planned_seconds: number
          planning_version_id: number | null
          review_occurrence_id: number | null
          scheduled_for: string
          status: string
          subject_id: number
          task_type: string
          topic_id: number | null
          updated_at: string
          user_id: string
        }
        Insert: {
          completed_at?: string | null
          completed_seconds?: number
          created_at?: string
          id?: never
          locked?: boolean
          plan_id: number
          planned_seconds: number
          planning_version_id?: number | null
          review_occurrence_id?: number | null
          scheduled_for: string
          status?: string
          subject_id: number
          task_type: string
          topic_id?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          completed_seconds?: number
          created_at?: string
          id?: never
          locked?: boolean
          plan_id?: number
          planned_seconds?: number
          planning_version_id?: number | null
          review_occurrence_id?: number | null
          scheduled_for?: string
          status?: string
          subject_id?: number
          task_type?: string
          topic_id?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_tasks_plan_user_fk"
            columns: ["plan_id", "user_id"]
            isOneToOne: false
            referencedRelation: "study_plans"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "study_tasks_review_occurrence_plan_user_fk"
            columns: ["review_occurrence_id", "plan_id", "user_id"]
            isOneToOne: false
            referencedRelation: "review_occurrences"
            referencedColumns: ["id", "plan_id", "user_id"]
          },
          {
            foreignKeyName: "study_tasks_subject_plan_user_fk"
            columns: ["subject_id", "plan_id", "user_id"]
            isOneToOne: false
            referencedRelation: "plan_subjects"
            referencedColumns: ["id", "plan_id", "user_id"]
          },
          {
            foreignKeyName: "study_tasks_topic_subject_plan_user_fk"
            columns: ["topic_id", "subject_id", "plan_id", "user_id"]
            isOneToOne: false
            referencedRelation: "plan_topics"
            referencedColumns: ["id", "subject_id", "plan_id", "user_id"]
          },
          {
            foreignKeyName: "study_tasks_version_plan_user_fk"
            columns: ["planning_version_id", "plan_id", "user_id"]
            isOneToOne: false
            referencedRelation: "planning_versions"
            referencedColumns: ["id", "plan_id", "user_id"]
          },
        ]
      }
      weekly_goals: {
        Row: {
          created_at: string
          id: number
          plan_id: number
          target_minutes: number
          target_questions: number | null
          updated_at: string
          user_id: string
          week_start: string
        }
        Insert: {
          created_at?: string
          id?: never
          plan_id: number
          target_minutes: number
          target_questions?: number | null
          updated_at?: string
          user_id: string
          week_start: string
        }
        Update: {
          created_at?: string
          id?: never
          plan_id?: number
          target_minutes?: number
          target_questions?: number | null
          updated_at?: string
          user_id?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "weekly_goals_plan_user_fk"
            columns: ["plan_id", "user_id"]
            isOneToOne: false
            referencedRelation: "study_plans"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      archive_plan_subject: { Args: { p_subject_id: number }; Returns: number }
      archive_study_plan: { Args: { p_plan_id: number }; Returns: number }
      complete_active_timer_v2: {
        Args: {
          p_create_review?: boolean
          p_notes?: string
          p_pages_read?: number
          p_questions_correct?: number
          p_questions_total?: number
          p_session_id: number
        }
        Returns: number
      }
      complete_review_occurrence: {
        Args: { p_rating?: string; p_review_id: number }
        Returns: number
      }
      complete_review_occurrence_v2: {
        Args: {
          p_duration_seconds?: number
          p_rating?: string
          p_review_id: number
        }
        Returns: number
      }
      create_study_plan: {
        Args: {
          p_availability_minutes?: number[]
          p_exam_date?: string
          p_name: string
          p_objective_type?: string
          p_planning_mode?: string
          p_review_intervals?: number[]
          p_weekly_goal_minutes?: number
        }
        Returns: number
      }
      discard_task_timer: { Args: { p_session_id: number }; Returns: number }
      generate_study_week: {
        Args: { p_plan_id?: number; p_week_start?: string }
        Returns: number
      }
      list_study_history: {
        Args: {
          p_activity_type?: string
          p_cursor_id?: number
          p_cursor_started_at?: string
          p_days?: number
          p_limit?: number
          p_plan_id?: number
          p_search?: string
          p_subject_id?: number
        }
        Returns: {
          activity_type: string
          duration_seconds: number
          notes: string | null
          pages_read: number | null
          plan_id: number
          plan_name: string
          questions_correct: number | null
          questions_total: number | null
          session_id: number
          session_source: string
          started_at: string
          subject_color: string
          subject_id: number
          subject_name: string
          subject_soft_color: string
          topic_id: number | null
          topic_name: string
        }[]
      }
      record_manual_session: {
        Args: {
          p_activity_type?: string
          p_create_review?: boolean
          p_duration_minutes?: number
          p_notes?: string
          p_pages_read?: number
          p_plan_id: number
          p_questions_correct?: number
          p_questions_total?: number
          p_started_at?: string
          p_subject_id: number
          p_topic_id?: number
        }
        Returns: number
      }
      record_task_session: {
        Args: { p_duration_seconds: number; p_task_id: number }
        Returns: number
      }
      record_task_session_v2: {
        Args: {
          p_create_review?: boolean
          p_duration_seconds: number
          p_notes?: string
          p_pages_read?: number
          p_questions_correct?: number
          p_questions_total?: number
          p_task_id: number
        }
        Returns: number
      }
      reorder_study_week: {
        Args: {
          p_placements: Json
          p_plan_id: number
          p_week_start: string
        }
        Returns: number
      }
      pause_task_timer: { Args: { p_session_id: number }; Returns: number }
      reorganize_study_week: { Args: never; Returns: number }
      resume_task_timer: { Args: { p_session_id: number }; Returns: number }
      reschedule_review_occurrence: {
        Args: { p_due_at: string; p_review_id: number }
        Returns: number
      }
      restore_plan_subject: { Args: { p_subject_id: number }; Returns: number }
      restore_plan_topic: { Args: { p_topic_id: number }; Returns: number }
      restore_study_plan: { Args: { p_plan_id: number }; Returns: number }
      set_active_study_plan: { Args: { p_plan_id: number }; Returns: number }
      set_plan_availability: {
        Args: { p_availability_minutes: number[]; p_plan_id: number }
        Returns: number
      }
      skip_review_occurrence: { Args: { p_review_id: number }; Returns: number }
      start_task_timer: { Args: { p_task_id: number }; Returns: number }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
