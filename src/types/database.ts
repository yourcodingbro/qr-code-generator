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
    PostgrestVersion: "14.18"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      campaigns: {
        Row: {
          created_at: string
          default_destination_url: string | null
          id: string
          name: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          default_destination_url?: string | null
          id?: string
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          default_destination_url?: string | null
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_type: string | null
          avatar_url: string | null
          created_at: string
          first_name: string | null
          id: string
          last_name: string | null
          preset_avatar_id: number | null
          updated_at: string
        }
        Insert: {
          avatar_type?: string | null
          avatar_url?: string | null
          created_at?: string
          first_name?: string | null
          id: string
          last_name?: string | null
          preset_avatar_id?: number | null
          updated_at?: string
        }
        Update: {
          avatar_type?: string | null
          avatar_url?: string | null
          created_at?: string
          first_name?: string | null
          id?: string
          last_name?: string | null
          preset_avatar_id?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      qr_codes: {
        Row: {
          campaign_id: string | null
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          utm_term: string | null
          content: Json | null
          created_at: string
          destination_url: string | null
          id: string
          is_active: boolean
          name: string
          slug: string
          style: Json | null
          type: string
          updated_at: string
          user_id: string
        }
        Insert: {
          campaign_id?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          content?: Json | null
          created_at?: string
          destination_url?: string | null
          id?: string
          is_active?: boolean
          name: string
          slug: string
          style?: Json | null
          type?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          campaign_id?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          content?: Json | null
          created_at?: string
          destination_url?: string | null
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          style?: Json | null
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "qr_codes_campaign_owner_fkey"
            columns: ["campaign_id", "user_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      qr_feedback_responses: {
        Row: {
          comment: string | null
          created_at: string
          id: number
          qr_code_id: string
          rating: number
          submission_key: string
        }
        Insert: {
          comment?: string | null
          created_at?: string
          id?: never
          qr_code_id: string
          rating: number
          submission_key: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          id?: never
          qr_code_id?: string
          rating?: number
          submission_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "qr_feedback_responses_qr_code_id_fkey"
            columns: ["qr_code_id"]
            isOneToOne: false
            referencedRelation: "qr_codes"
            referencedColumns: ["id"]
          },
        ]
      }
      qr_scan_events: {
        Row: {
          browser: string | null
          city: string | null
          country_code: string | null
          device_type: string | null
          id: number
          is_bot: boolean
          operating_system: string | null
          qr_code_id: string
          region: string | null
          scanned_at: string
          visitor_id: string | null
        }
        Insert: {
          browser?: string | null
          city?: string | null
          country_code?: string | null
          device_type?: string | null
          id?: never
          is_bot?: boolean
          operating_system?: string | null
          qr_code_id: string
          region?: string | null
          scanned_at?: string
          visitor_id?: string | null
        }
        Update: {
          browser?: string | null
          city?: string | null
          country_code?: string | null
          device_type?: string | null
          id?: never
          is_bot?: boolean
          operating_system?: string | null
          qr_code_id?: string
          region?: string | null
          scanned_at?: string
          visitor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "qr_scan_events_qr_code_id_fkey"
            columns: ["qr_code_id"]
            isOneToOne: false
            referencedRelation: "qr_codes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "qr_scan_events_visitor_id_fkey"
            columns: ["visitor_id"]
            isOneToOne: false
            referencedRelation: "qr_visitors"
            referencedColumns: ["id"]
          },
        ]
      }
      qr_visitors: {
        Row: {
          first_seen_at: string
          id: string
          last_seen_at: string
          scan_count: number
          visitor_hash: string
        }
        Insert: {
          first_seen_at?: string
          id?: string
          last_seen_at?: string
          scan_count?: number
          visitor_hash: string
        }
        Update: {
          first_seen_at?: string
          id?: string
          last_seen_at?: string
          scan_count?: number
          visitor_hash?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_feedback_summary: {
        Args: { p_qr_code_id: string }
        Returns: { average_rating: number | null; response_count: number }[]
      }
      get_public_qr_page: {
        Args: { p_slug: string }
        Returns: {
          content: Json | null
          id: string
          is_active: boolean
          type: string
          updated_at: string
        }[]
      }
      submit_feedback: {
        Args: { p_comment: string | null; p_rating: number; p_slug: string; p_submission_key: string }
        Returns: string
      }
      get_campaigns_overview: {
        Args: never
        Returns: {
          created_at: string
          default_destination_url: string | null
          id: string
          name: string
          qr_count: number
          scan_count: number
        }[]
      }
      get_dashboard_qr_codes: {
        Args: { p_campaign_id?: string }
        Returns: {
          campaign_id: string | null
          created_at: string
          destination_url: string | null
          type: string
          id: string
          is_active: boolean
          name: string
          scan_count: number
        }[]
      }
      assert_qr_code_owner: {
        Args: { p_qr_code_id: string }
        Returns: undefined
      }
      get_qr_daily_series: {
        Args: { p_days: number; p_metric: string; p_qr_code_id: string }
        Returns: {
          day: string
          value: number
        }[]
      }
      get_qr_summary: {
        Args: { p_qr_code_id: string }
        Returns: {
          returning_visitors: number
          today_unique_visitors: number
          total_openings: number
          unique_visitors: number
        }[]
      }
      get_qr_visitor_history: {
        Args: { p_limit?: number; p_qr_code_id: string; p_visitor_key: string }
        Returns: {
          browser: string
          city: string
          country_code: string
          device_type: string
          operating_system: string
          region: string
          scanned_at: string
        }[]
      }
      get_qr_visitors: {
        Args: { p_limit?: number; p_offset?: number; p_qr_code_id: string }
        Returns: {
          country_code: string
          device_type: string
          first_opened_at: string
          last_opened_at: string
          opening_count: number
          operating_system: string
          total_count: number
          visitor_key: string
        }[]
      }
      profile_seed: {
        Args: { app_meta: Json; meta: Json }
        Returns: {
          avatar_type: string
          avatar_url: string
          first_name: string
          last_name: string
        }[]
      }
      qr_visitor_key: {
        Args: { p_qr_code_id: string; p_visitor_id: string }
        Returns: string
      }
      record_bot_scan: {
        Args: {
          p_browser?: string
          p_city?: string
          p_country_code?: string
          p_device_type?: string
          p_operating_system?: string
          p_qr_code_id: string
          p_region?: string
          p_scanned_at?: string
        }
        Returns: number
      }
      record_human_scan: {
        Args: {
          p_browser?: string
          p_city?: string
          p_country_code?: string
          p_device_type?: string
          p_operating_system?: string
          p_qr_code_id: string
          p_region?: string
          p_scanned_at?: string
          p_visitor_hash: string
        }
        Returns: {
          event_id: number
          visitor_id: string
        }[]
      }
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
