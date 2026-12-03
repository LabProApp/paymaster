// Hand-written to mirror supabase/migrations/*.sql. Regenerate with
// `supabase gen types typescript --linked > src/lib/database.types.ts`
// once the project is linked to a live Supabase instance, and keep this
// file in sync with new migrations until then.

export type EmploymentType = "full_time" | "part_time" | "contract" | "intern" | "consultant";
export type EmployeeStatus = "active" | "on_leave" | "resigned" | "terminated" | "separated" | "inactive";
export type MembershipStatus = "invited" | "active" | "suspended" | "revoked";
export type ApprovalStatus = "pending" | "approved" | "rejected" | "needs_correction";
export type GenderType = "male" | "female" | "other" | "prefer_not_to_say";

export type RoleCode = "company_admin" | "payroll_admin" | "hr_user" | "employee" | "approver";

export interface Database {
  public: {
    Tables: {
      companies: {
        Row: {
          id: string;
          legal_name: string;
          display_name: string;
          pan: string | null;
          tan: string | null;
          logo_url: string | null;
          website: string | null;
          address: Record<string, unknown>;
          contact_email: string | null;
          contact_phone: string | null;
          financial_year_start_month: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["companies"]["Row"]> & {
          legal_name: string;
          display_name: string;
        };
        Update: Partial<Database["public"]["Tables"]["companies"]["Row"]>;
      };
      roles: {
        Row: { id: string; code: RoleCode; name: string; description: string | null; is_system: boolean };
        Insert: never;
        Update: never;
      };
      company_memberships: {
        Row: {
          id: string;
          company_id: string;
          user_id: string;
          role_id: string;
          status: MembershipStatus;
          invited_by: string | null;
          invited_at: string;
          accepted_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["company_memberships"]["Row"]> & {
          company_id: string;
          user_id: string;
          role_id: string;
        };
        Update: Partial<Database["public"]["Tables"]["company_memberships"]["Row"]>;
      };
      user_profiles: {
        Row: {
          id: string;
          full_name: string;
          email: string;
          phone: string | null;
          is_super_admin: boolean;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["user_profiles"]["Row"]> & { id: string; full_name: string; email: string };
        Update: Partial<Database["public"]["Tables"]["user_profiles"]["Row"]>;
      };
      departments: {
        Row: { id: string; company_id: string; name: string; code: string | null; parent_department_id: string | null; is_active: boolean; created_at: string };
        Insert: Partial<Database["public"]["Tables"]["departments"]["Row"]> & { company_id: string; name: string };
        Update: Partial<Database["public"]["Tables"]["departments"]["Row"]>;
      };
      designations: {
        Row: { id: string; company_id: string; name: string; code: string | null; is_active: boolean; created_at: string };
        Insert: Partial<Database["public"]["Tables"]["designations"]["Row"]> & { company_id: string; name: string };
        Update: Partial<Database["public"]["Tables"]["designations"]["Row"]>;
      };
      locations: {
        Row: { id: string; company_id: string; name: string; state: string; city: string | null; address: Record<string, unknown>; is_active: boolean; created_at: string };
        Insert: Partial<Database["public"]["Tables"]["locations"]["Row"]> & { company_id: string; name: string; state: string };
        Update: Partial<Database["public"]["Tables"]["locations"]["Row"]>;
      };
      cost_centers: {
        Row: { id: string; company_id: string; name: string; code: string | null; is_active: boolean; created_at: string };
        Insert: Partial<Database["public"]["Tables"]["cost_centers"]["Row"]> & { company_id: string; name: string };
        Update: Partial<Database["public"]["Tables"]["cost_centers"]["Row"]>;
      };
      employees: {
        Row: {
          id: string;
          company_id: string;
          user_id: string | null;
          employee_code: string;
          first_name: string;
          last_name: string | null;
          preferred_name: string | null;
          personal_email: string | null;
          official_email: string | null;
          mobile: string | null;
          date_of_birth: string | null;
          gender: GenderType | null;
          residential_address: Record<string, unknown>;
          date_of_joining: string;
          date_of_exit: string | null;
          employment_type: EmploymentType;
          status: EmployeeStatus;
          department_id: string | null;
          designation_id: string | null;
          location_id: string | null;
          cost_center_id: string | null;
          reporting_manager_id: string | null;
          pan_number: string | null;
          uan_number: string | null;
          pf_number: string | null;
          esi_number: string | null;
          bank_account_number: string | null;
          bank_ifsc: string | null;
          bank_name: string | null;
          bank_account_holder_name: string | null;
          created_by: string | null;
          updated_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["employees"]["Row"]> & {
          company_id: string;
          employee_code: string;
          first_name: string;
          date_of_joining: string;
        };
        Update: Partial<Database["public"]["Tables"]["employees"]["Row"]>;
      };
      audit_logs: {
        Row: {
          id: string;
          company_id: string | null;
          actor_user_id: string | null;
          action: string;
          entity_type: string;
          entity_id: string | null;
          before: Record<string, unknown> | null;
          after: Record<string, unknown> | null;
          ip_address: string | null;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["audit_logs"]["Row"]> & { action: string; entity_type: string };
        Update: never;
      };
    };
  };
}
