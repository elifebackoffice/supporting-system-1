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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      admin_permissions: {
        Row: {
          created_at: string
          granted_by: string | null
          id: string
          permission: Database["public"]["Enums"]["admin_permission"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          granted_by?: string | null
          id?: string
          permission: Database["public"]["Enums"]["admin_permission"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          granted_by?: string | null
          id?: string
          permission?: Database["public"]["Enums"]["admin_permission"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      departments: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "departments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      job_applications: {
        Row: {
          approved_cash_amount: number | null
          approved_points_amount: number
          created_at: string
          id: string
          job_id: string
          remarks: string | null
          reward_approved_at: string | null
          reward_approved_by: string | null
          staff_id: string
          status: Database["public"]["Enums"]["job_application_status"]
          status_updated_at: string | null
          updated_at: string
          work_status: string
        }
        ComputedFields: never
        Insert: {
          approved_cash_amount?: number | null
          approved_points_amount?: number
          created_at?: string
          id?: string
          job_id: string
          remarks?: string | null
          reward_approved_at?: string | null
          reward_approved_by?: string | null
          staff_id: string
          status?: Database["public"]["Enums"]["job_application_status"]
          status_updated_at?: string | null
          updated_at?: string
          work_status?: string
        }
        Update: {
          approved_cash_amount?: number | null
          approved_points_amount?: number
          created_at?: string
          id?: string
          job_id?: string
          remarks?: string | null
          reward_approved_at?: string | null
          reward_approved_by?: string | null
          staff_id?: string
          status?: Database["public"]["Enums"]["job_application_status"]
          status_updated_at?: string | null
          updated_at?: string
          work_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_applications_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      job_categories: {
        Row: {
          created_at: string
          description: string
          id: string
          is_active: boolean
          is_demo: boolean
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          is_demo?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          is_demo?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      job_category_mappings: {
        Row: {
          category_id: string
          created_at: string
          job_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          created_at?: string
          job_id: string
          updated_at?: string
        }
        Update: {
          category_id?: string
          created_at?: string
          job_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_category_mappings_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "job_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_category_mappings_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      job_private_details: {
        Row: {
          contact_person_name: string
          contact_phone_number: string
          contacts: NonNullable<Json>
          created_at: string
          job_explanation: string
          job_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          contact_person_name: string
          contact_phone_number: string
          contacts?: NonNullable<Json>
          created_at?: string
          job_explanation: string
          job_id: string
          updated_at?: string
        }
        Update: {
          contact_person_name?: string
          contact_phone_number?: string
          contacts?: NonNullable<Json>
          created_at?: string
          job_explanation?: string
          job_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_private_details_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: true
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      jobs: {
        Row: {
          available_slots: number
          cash_reward_amount: number | null
          cash_reward_variable: boolean
          completed_at: string | null
          created_at: string
          created_by: string | null
          current_applied_count: number
          department_id: string | null
          end_date: string
          id: string
          panchayath_id: string | null
          points_reward: number
          short_description: string
          start_date: string
          status: Database["public"]["Enums"]["job_status"]
          title: string
          updated_at: string
          ward_id: string | null
          ward_number: number | null
        }
        ComputedFields: never
        Insert: {
          available_slots?: number
          cash_reward_amount?: number | null
          cash_reward_variable?: boolean
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          current_applied_count?: number
          department_id?: string | null
          end_date: string
          id?: string
          panchayath_id?: string | null
          points_reward?: number
          short_description: string
          start_date: string
          status?: Database["public"]["Enums"]["job_status"]
          title: string
          updated_at?: string
          ward_id?: string | null
          ward_number?: number | null
        }
        Update: {
          available_slots?: number
          cash_reward_amount?: number | null
          cash_reward_variable?: boolean
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          current_applied_count?: number
          department_id?: string | null
          end_date?: string
          id?: string
          panchayath_id?: string | null
          points_reward?: number
          short_description?: string
          start_date?: string
          status?: Database["public"]["Enums"]["job_status"]
          title?: string
          updated_at?: string
          ward_id?: string | null
          ward_number?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "jobs_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jobs_panchayath_id_fkey"
            columns: ["panchayath_id"]
            isOneToOne: false
            referencedRelation: "panchayaths"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jobs_ward_id_fkey"
            columns: ["ward_id"]
            isOneToOne: false
            referencedRelation: "wards"
            referencedColumns: ["id"]
          },
        ]
      }
      panchayaths: {
        Row: {
          created_at: string
          district: string
          id: string
          is_active: boolean
          is_demo: boolean
          name: string
          updated_at: string
          ward_count: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          district?: string
          id?: string
          is_active?: boolean
          is_demo?: boolean
          name: string
          updated_at?: string
          ward_count?: number | null
        }
        Update: {
          created_at?: string
          district?: string
          id?: string
          is_active?: boolean
          is_demo?: boolean
          name?: string
          updated_at?: string
          ward_count?: number | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          date_of_birth: string | null
          full_name: string
          is_active: boolean
          mobile_number: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date_of_birth?: string | null
          full_name: string
          is_active?: boolean
          mobile_number?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          date_of_birth?: string | null
          full_name?: string
          is_active?: boolean
          mobile_number?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      staff_departments: {
        Row: {
          created_at: string
          department_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          department_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          department_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_departments_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_departments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      staff_job_categories: {
        Row: {
          category_id: string
          created_at: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          created_at?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          category_id?: string
          created_at?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_job_categories_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "job_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_job_categories_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      staff_login_activity: {
        Row: {
          id: string
          ip_address: string | null
          signed_in_at: string
          staff_id: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          ip_address?: string | null
          signed_in_at?: string
          staff_id: string
          user_agent?: string | null
        }
        Update: {
          id?: string
          ip_address?: string | null
          signed_in_at?: string
          staff_id?: string
          user_agent?: string | null
        }
        Relationships: []
      }
      staff_members: {
        Row: {
          approval_status: string
          created_at: string
          created_by: string | null
          is_active: boolean
          job_category_id: string
          panchayath_id: string
          rank: string | null
          updated_at: string
          user_id: string
          ward_id: string
          ward_number: number | null
        }
        ComputedFields: never
        Insert: {
          approval_status?: string
          created_at?: string
          created_by?: string | null
          is_active?: boolean
          job_category_id: string
          panchayath_id: string
          rank?: string | null
          updated_at?: string
          user_id: string
          ward_id: string
          ward_number?: number | null
        }
        Update: {
          approval_status?: string
          created_at?: string
          created_by?: string | null
          is_active?: boolean
          job_category_id?: string
          panchayath_id?: string
          rank?: string | null
          updated_at?: string
          user_id?: string
          ward_id?: string
          ward_number?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "staff_members_job_category_id_fkey"
            columns: ["job_category_id"]
            isOneToOne: false
            referencedRelation: "job_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_members_panchayath_id_fkey"
            columns: ["panchayath_id"]
            isOneToOne: false
            referencedRelation: "panchayaths"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_members_ward_id_fkey"
            columns: ["ward_id"]
            isOneToOne: false
            referencedRelation: "wards"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_notification_reads: {
        Row: {
          notification_id: string
          read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          notification_id: string
          read_at?: string
          user_id: string
        }
        Update: {
          notification_id?: string
          read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_notification_reads_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "staff_notifications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_notification_reads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      staff_notifications: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          message: string
          priority: string
          target_id: string | null
          target_type: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          message: string
          priority?: string
          target_id?: string | null
          target_type: string
          title: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          message?: string
          priority?: string
          target_id?: string | null
          target_type?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_notifications_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      staff_revocation_logs: {
        Row: {
          id: string
          job_id: string | null
          reason: string | null
          revoked_at: string
          staff_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          job_id?: string | null
          reason?: string | null
          revoked_at?: string
          staff_id: string
        }
        Update: {
          id?: string
          job_id?: string | null
          reason?: string | null
          revoked_at?: string
          staff_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_revocation_logs_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_skills: {
        Row: {
          created_at: string
          id: string
          skill_name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          skill_name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          skill_name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_skills_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      staff_wallets: {
        Row: {
          cash_balance: number
          created_at: string
          point_balance: number
          staff_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cash_balance?: number
          created_at?: string
          point_balance?: number
          staff_id: string
          updated_at?: string
        }
        Update: {
          cash_balance?: number
          created_at?: string
          point_balance?: number
          staff_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      wallet_transactions: {
        Row: {
          amount: number
          approved_by: string | null
          created_at: string
          id: string
          job_application_id: string
          job_id: string
          staff_id: string
          wallet_type: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          approved_by?: string | null
          created_at?: string
          id?: string
          job_application_id: string
          job_id: string
          staff_id: string
          wallet_type: string
        }
        Update: {
          amount?: number
          approved_by?: string | null
          created_at?: string
          id?: string
          job_application_id?: string
          job_id?: string
          staff_id?: string
          wallet_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallet_transactions_job_application_id_fkey"
            columns: ["job_application_id"]
            isOneToOne: false
            referencedRelation: "job_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_transactions_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      wards: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          is_demo: boolean
          panchayath_id: string
          updated_at: string
          ward_name: string
          ward_number: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          is_demo?: boolean
          panchayath_id: string
          updated_at?: string
          ward_name?: string
          ward_number: number
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          is_demo?: boolean
          panchayath_id?: string
          updated_at?: string
          ward_name?: string
          ward_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "wards_panchayath_id_fkey"
            columns: ["panchayath_id"]
            isOneToOne: false
            referencedRelation: "panchayaths"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      job_category_assignments: {
        Row: {
          category_id: string | null
          created_at: string | null
          job_id: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          category_id?: string | null
          created_at?: string | null
          job_id?: string | null
          updated_at?: string | null
        }
        Update: {
          category_id?: string | null
          created_at?: string | null
          job_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "job_category_mappings_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "job_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_category_mappings_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      approve_job_reward: {
        Args: {
          _approved_cash_amount?: number
          _approver_id: string
          _job_application_id: string
        }
        Returns: string
      }
      claim_first_super_admin: { Args: { _user_id: string }; Returns: boolean }
      claim_job: { Args: { _job_id: string }; Returns: string }
      claim_job_slot: { Args: { _job_id: string }; Returns: string }
      get_staff_performance: {
        Args: { _staff_ids: string[] }
        Returns: {
          completed_count: number
          in_progress_count: number
          recent_jobs: Json
          staff_id: string
          total_cash_earned: number
          total_claimed: number
          total_points_earned: number
          unable_to_complete_count: number
        }[]
      }
      has_permission: {
        Args: {
          _permission: Database["public"]["Enums"]["admin_permission"]
          _user_id: string
        }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      admin_permission:
        | "staff:view"
        | "staff:manage"
        | "categories:manage"
        | "locations:manage"
      app_role: "super_admin" | "admin" | "staff"
      job_application_status: "applied"
      job_status: "open" | "locked" | "closed" | "completed"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      admin_permission: [
        "staff:view",
        "staff:manage",
        "categories:manage",
        "locations:manage",
      ],
      app_role: ["super_admin", "admin", "staff"],
      job_application_status: ["applied"],
      job_status: ["open", "locked", "closed", "completed"],
    },
  },
} as const
