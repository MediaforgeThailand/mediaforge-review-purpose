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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      admin_audit_logs: {
        Row: {
          action_type: string
          admin_email: string
          after_state: Json | null
          before_state: Json | null
          created_at: string
          details: Json | null
          diff_summary: string | null
          id: string
          target_email: string | null
        }
        Insert: {
          action_type: string
          admin_email: string
          after_state?: Json | null
          before_state?: Json | null
          created_at?: string
          details?: Json | null
          diff_summary?: string | null
          id?: string
          target_email?: string | null
        }
        Update: {
          action_type?: string
          admin_email?: string
          after_state?: Json | null
          before_state?: Json | null
          created_at?: string
          details?: Json | null
          diff_summary?: string | null
          id?: string
          target_email?: string | null
        }
        Relationships: []
      }
      demo_budget: {
        Row: {
          id: string
          max_monthly_credits: number
          month: string
          total_credits_granted: number
          updated_at: string
        }
        Insert: {
          id?: string
          max_monthly_credits?: number
          month: string
          total_credits_granted?: number
          updated_at?: string
        }
        Update: {
          id?: string
          max_monthly_credits?: number
          month?: string
          total_credits_granted?: number
          updated_at?: string
        }
        Relationships: []
      }
      demo_links: {
        Row: {
          created_at: string
          created_by: string | null
          credits_budget: number
          expires_at: string
          id: string
          is_active: boolean
          notes: string | null
          redeemed_at: string | null
          redeemed_by: string | null
          token: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          credits_budget?: number
          expires_at: string
          id?: string
          is_active?: boolean
          notes?: string | null
          redeemed_at?: string | null
          redeemed_by?: string | null
          token: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          credits_budget?: number
          expires_at?: string
          id?: string
          is_active?: boolean
          notes?: string | null
          redeemed_at?: string | null
          redeemed_by?: string | null
          token?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          current_plan_id: string | null
          email: string
          stripe_customer_id: string | null
          subscription_status: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          current_plan_id?: string | null
          email: string
          stripe_customer_id?: string | null
          subscription_status?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_plan_id?: string | null
          email?: string
          stripe_customer_id?: string | null
          subscription_status?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      redemption_codes: {
        Row: {
          billing_cycle: string
          code: string
          created_at: string
          credits: number
          customer_email: string | null
          expires_at: string
          id: string
          is_redeemed: boolean
          plan_id: string | null
          plan_name: string
          price_thb: number
          redeemed_at: string | null
          redeemed_by: string | null
          stripe_session_id: string | null
        }
        Insert: {
          billing_cycle: string
          code: string
          created_at?: string
          credits?: number
          customer_email?: string | null
          expires_at?: string
          id?: string
          is_redeemed?: boolean
          plan_id?: string | null
          plan_name: string
          price_thb?: number
          redeemed_at?: string | null
          redeemed_by?: string | null
          stripe_session_id?: string | null
        }
        Update: {
          billing_cycle?: string
          code?: string
          created_at?: string
          credits?: number
          customer_email?: string | null
          expires_at?: string
          id?: string
          is_redeemed?: boolean
          plan_id?: string | null
          plan_name?: string
          price_thb?: number
          redeemed_at?: string | null
          redeemed_by?: string | null
          stripe_session_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "redemption_codes_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_plans: {
        Row: {
          billing_cycle: string
          created_at: string
          features: Json | null
          id: string
          is_active: boolean
          name: string
          price_thb: number
          stripe_price_id: string | null
        }
        Insert: {
          billing_cycle?: string
          created_at?: string
          features?: Json | null
          id?: string
          is_active?: boolean
          name: string
          price_thb?: number
          stripe_price_id?: string | null
        }
        Update: {
          billing_cycle?: string
          created_at?: string
          features?: Json | null
          id?: string
          is_active?: boolean
          name?: string
          price_thb?: number
          stripe_price_id?: string | null
        }
        Relationships: []
      }
      user_credits: {
        Row: {
          balance: number
          total_purchased: number
          total_used: number
          updated_at: string
          user_id: string
        }
        Insert: {
          balance?: number
          total_purchased?: number
          total_used?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: number
          total_purchased?: number
          total_used?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      grant_credits: {
        Args: {
          p_amount: number
          p_description?: string
          p_expiry_days?: number
          p_reference_id?: string
          p_source_type?: string
          p_user_id: string
        }
        Returns: undefined
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin_or_sales: { Args: { _user_id: string }; Returns: boolean }
      redeem_code: { Args: { p_code: string }; Returns: Json }
    }
    Enums: {
      app_role: "admin" | "sales" | "user" | "creator"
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
    Enums: {
      app_role: ["admin", "sales", "user", "creator"],
    },
  },
} as const
