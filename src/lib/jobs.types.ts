import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

export type JobStatus = "open" | "locked" | "closed" | "completed";
export type JobApplicationStatus = "applied";
export type JobContact = { name: string; phone: string };

type LocalTable<Row, Insert, Update> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

type JobRow = {
  id: string;
  title: string;
  short_description: string;
  start_date: string;
  end_date: string;
  panchayath_id: string | null;
  ward_id: string | null;
  available_slots: number;
  current_applied_count: number;
  status: JobStatus;
  created_by: string | null;
  cash_reward_amount: number | null;
  cash_reward_variable: boolean;
  points_reward: number;
  created_at: string;
  completed_at: string | null;
  updated_at: string;
};

type JobPrivateDetailsRow = {
  job_id: string;
  job_explanation: string;
  contact_person_name: string;
  contact_phone_number: string;
  contacts: JobContact[];
  created_at: string;
  updated_at: string;
};

type JobCategoryMappingRow = {
  job_id: string;
  category_id: string;
  created_at: string;
  updated_at: string;
};

type JobApplicationRow = {
  id: string;
  job_id: string;
  staff_id: string;
  status: JobApplicationStatus;
  approved_cash_amount: number | null;
  approved_points_amount: number;
  reward_approved_at: string | null;
  reward_approved_by: string | null;
  created_at: string;
  updated_at: string;
  work_status: string;
  remarks: string | null;
  status_updated_at: string | null;
};

export type StaffWorkStatus = "assigned" | "in_progress" | "completed" | "unable_to_complete";

export interface StaffJob {
  id: string;
  title: string;
  short_description: string;
  start_date: string;
  end_date: string;
  status: JobStatus;
  available_slots: number;
  current_applied_count: number;
  remaining_slots: number;
  has_claimed: boolean;
  categories: Array<{ id: string; name: string }>;
  panchayath_id: string | null;
  ward_id: string | null;
  location_label: string;
  explanation?: string;
  contact_person_name?: string;
  contact_person_phone?: string;
  // New fields for staff progress tracking:
  work_status?: StaffWorkStatus;
  remarks?: string | null;
  status_updated_at?: string | null;
}

export type JobsDatabase = Omit<Database, "public"> & {
  public: Omit<Database["public"], "Tables" | "Functions" | "Enums"> & {
    Tables: Pick<
      Database["public"]["Tables"],
      "job_categories" | "panchayaths" | "wards" | "staff_members" | "profiles"
    > & {
      jobs: LocalTable<
        JobRow,
        Omit<
          JobRow,
          | "id"
          | "current_applied_count"
          | "created_at"
          | "completed_at"
          | "updated_at"
          | "status"
          | "cash_reward_amount"
          | "cash_reward_variable"
          | "points_reward"
        > & {
          id?: string;
          current_applied_count?: number;
          status?: JobStatus;
          cash_reward_amount?: number | null;
          cash_reward_variable?: boolean;
          points_reward?: number;
          created_at?: string;
          updated_at?: string;
        },
        Partial<JobRow>
      >;
      job_private_details: LocalTable<
        JobPrivateDetailsRow,
        Omit<JobPrivateDetailsRow, "created_at" | "updated_at"> & {
          created_at?: string;
          updated_at?: string;
        },
        Partial<JobPrivateDetailsRow>
      >;
      job_category_mappings: LocalTable<
        JobCategoryMappingRow,
        Omit<JobCategoryMappingRow, "created_at" | "updated_at"> & {
          created_at?: string;
          updated_at?: string;
        },
        Partial<JobCategoryMappingRow>
      >;
      job_applications: LocalTable<
        JobApplicationRow,
        Omit<
          JobApplicationRow,
          | "id"
          | "created_at"
          | "updated_at"
          | "work_status"
          | "remarks"
          | "status_updated_at"
          | "approved_cash_amount"
          | "approved_points_amount"
          | "reward_approved_at"
          | "reward_approved_by"
        > & {
          id?: string;
          created_at?: string;
          updated_at?: string;
          work_status?: string;
          remarks?: string | null;
          status_updated_at?: string | null;
          approved_cash_amount?: number | null;
          approved_points_amount?: number;
          reward_approved_at?: string | null;
          reward_approved_by?: string | null;
        },
        Partial<JobApplicationRow>
      >;
    };
    Functions: Database["public"]["Functions"] & {
      claim_job_slot: { Args: { _job_id: string }; Returns: string };
    };
    Enums: Database["public"]["Enums"] & {
      job_status: JobStatus;
      job_application_status: JobApplicationStatus;
    };
  };
};

export type JobsClient = SupabaseClient<JobsDatabase>;

export function asJobsClient(client: SupabaseClient<Database>): JobsClient {
  return client as unknown as JobsClient;
}
