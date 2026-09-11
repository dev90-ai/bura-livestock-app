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
      breeds: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          is_indigenous: boolean
          name: string
          sort_order: number
          species_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          is_indigenous?: boolean
          name: string
          sort_order?: number
          species_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          is_indigenous?: boolean
          name?: string
          sort_order?: number
          species_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "breeds_species_id_fkey"
            columns: ["species_id"]
            isOneToOne: false
            referencedRelation: "species"
            referencedColumns: ["id"]
          },
        ]
      }
      business_profiles: {
        Row: {
          business_name: string
          business_type: Database["public"]["Enums"]["business_type"]
          created_at: string
          facility_address: string | null
          kra_pin: string
          licence_number: string
          location_id: string | null
          profile_id: string
          unverified_offer_ceiling: number | null
          updated_at: string
        }
        Insert: {
          business_name: string
          business_type: Database["public"]["Enums"]["business_type"]
          created_at?: string
          facility_address?: string | null
          kra_pin: string
          licence_number: string
          location_id?: string | null
          profile_id: string
          unverified_offer_ceiling?: number | null
          updated_at?: string
        }
        Update: {
          business_name?: string
          business_type?: Database["public"]["Enums"]["business_type"]
          created_at?: string
          facility_address?: string | null
          kra_pin?: string
          licence_number?: string
          location_id?: string | null
          profile_id?: string
          unverified_offer_ceiling?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_profiles_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_profiles_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_profiles_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      farmer_profiles: {
        Row: {
          created_at: string
          declared_herd_size: number | null
          homestead_accuracy: number | null
          homestead_lat: number | null
          homestead_lng: number | null
          national_id: string
          primary_species_id: string | null
          profile_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          declared_herd_size?: number | null
          homestead_accuracy?: number | null
          homestead_lat?: number | null
          homestead_lng?: number | null
          national_id: string
          primary_species_id?: string | null
          profile_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          declared_herd_size?: number | null
          homestead_accuracy?: number | null
          homestead_lat?: number | null
          homestead_lng?: number | null
          national_id?: string
          primary_species_id?: string | null
          profile_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "farmer_profiles_primary_species_id_fkey"
            columns: ["primary_species_id"]
            isOneToOne: false
            referencedRelation: "species"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "farmer_profiles_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "farmer_profiles_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      locations: {
        Row: {
          created_at: string
          id: string
          latitude: number | null
          level: Database["public"]["Enums"]["location_level"]
          longitude: number | null
          name: string
          parent_id: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          latitude?: number | null
          level: Database["public"]["Enums"]["location_level"]
          longitude?: number | null
          name: string
          parent_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          latitude?: number | null
          level?: Database["public"]["Enums"]["location_level"]
          longitude?: number | null
          name?: string
          parent_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "locations_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          category: Database["public"]["Enums"]["notification_category"]
          channels: Database["public"]["Enums"]["notification_channel"][]
          profile_id: string
          updated_at: string
        }
        Insert: {
          category: Database["public"]["Enums"]["notification_category"]
          channels?: Database["public"]["Enums"]["notification_channel"][]
          profile_id: string
          updated_at?: string
        }
        Update: {
          category?: Database["public"]["Enums"]["notification_category"]
          channels?: Database["public"]["Enums"]["notification_channel"][]
          profile_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_preferences_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_preferences_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body_key: string
          category: Database["public"]["Enums"]["notification_category"]
          created_at: string
          deep_link: string | null
          id: string
          notification_type: Database["public"]["Enums"]["notification_type"]
          params: Json
          profile_id: string
          read_at: string | null
          title_key: string
        }
        Insert: {
          body_key: string
          category: Database["public"]["Enums"]["notification_category"]
          created_at?: string
          deep_link?: string | null
          id?: string
          notification_type: Database["public"]["Enums"]["notification_type"]
          params?: Json
          profile_id: string
          read_at?: string | null
          title_key: string
        }
        Update: {
          body_key?: string
          category?: Database["public"]["Enums"]["notification_category"]
          created_at?: string
          deep_link?: string | null
          id?: string
          notification_type?: Database["public"]["Enums"]["notification_type"]
          params?: Json
          profile_id?: string
          read_at?: string | null
          title_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          account_status: Database["public"]["Enums"]["account_status"]
          avatar_url: string | null
          average_rating: number | null
          completed_transactions: number
          created_at: string
          email: string | null
          email_verified_at: string | null
          full_name: string
          id: string
          location_id: string | null
          phone: string
          phone_verified_at: string | null
          preferred_language: Database["public"]["Enums"]["app_language"]
          role: Database["public"]["Enums"]["user_role"]
          updated_at: string
          verification_status: Database["public"]["Enums"]["verification_status"]
        }
        Insert: {
          account_status?: Database["public"]["Enums"]["account_status"]
          avatar_url?: string | null
          average_rating?: number | null
          completed_transactions?: number
          created_at?: string
          email?: string | null
          email_verified_at?: string | null
          full_name: string
          id: string
          location_id?: string | null
          phone: string
          phone_verified_at?: string | null
          preferred_language?: Database["public"]["Enums"]["app_language"]
          role: Database["public"]["Enums"]["user_role"]
          updated_at?: string
          verification_status?: Database["public"]["Enums"]["verification_status"]
        }
        Update: {
          account_status?: Database["public"]["Enums"]["account_status"]
          avatar_url?: string | null
          average_rating?: number | null
          completed_transactions?: number
          created_at?: string
          email?: string | null
          email_verified_at?: string | null
          full_name?: string
          id?: string
          location_id?: string | null
          phone?: string
          phone_verified_at?: string | null
          preferred_language?: Database["public"]["Enums"]["app_language"]
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
          verification_status?: Database["public"]["Enums"]["verification_status"]
        }
        Relationships: [
          {
            foreignKeyName: "profiles_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      push_tokens: {
        Row: {
          created_at: string
          id: string
          last_seen_at: string
          platform: string
          profile_id: string
          token: string
        }
        Insert: {
          created_at?: string
          id?: string
          last_seen_at?: string
          platform: string
          profile_id: string
          token: string
        }
        Update: {
          created_at?: string
          id?: string
          last_seen_at?: string
          platform?: string
          profile_id?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_tokens_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "push_tokens_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      species: {
        Row: {
          code: string
          created_at: string
          id: string
          is_active: boolean
          key: string
          name_en: string
          name_sw: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          code: string
          created_at?: string
          id?: string
          is_active?: boolean
          key: string
          name_en: string
          name_sw: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          is_active?: boolean
          key?: string
          name_en?: string
          name_sw?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      user_documents: {
        Row: {
          created_at: string
          document_type: Database["public"]["Enums"]["document_type"]
          id: string
          profile_id: string
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["verification_status"]
          storage_path: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          document_type: Database["public"]["Enums"]["document_type"]
          id?: string
          profile_id: string
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["verification_status"]
          storage_path: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          document_type?: Database["public"]["Enums"]["document_type"]
          id?: string
          profile_id?: string
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["verification_status"]
          storage_path?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_documents_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_documents_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_documents_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_documents_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      vet_assigned_locations: {
        Row: {
          location_id: string
          profile_id: string
        }
        Insert: {
          location_id: string
          profile_id: string
        }
        Update: {
          location_id?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vet_assigned_locations_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vet_assigned_locations_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "vet_profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      vet_profiles: {
        Row: {
          created_at: string
          inspections_completed: number
          practice_licence_number: string | null
          profile_id: string
          registration_number: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          inspections_completed?: number
          practice_licence_number?: string | null
          profile_id: string
          registration_number: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          inspections_completed?: number
          practice_licence_number?: string | null
          profile_id?: string
          registration_number?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "vet_profiles_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vet_profiles_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      public_profiles: {
        Row: {
          avatar_url: string | null
          average_rating: number | null
          completed_transactions: number | null
          display_name: string | null
          id: string | null
          member_since: string | null
          role: Database["public"]["Enums"]["user_role"] | null
          verification_status:
            | Database["public"]["Enums"]["verification_status"]
            | null
          ward_name: string | null
        }
        Insert: {
          avatar_url?: string | null
          average_rating?: number | null
          completed_transactions?: number | null
          display_name?: never
          id?: string | null
          member_since?: string | null
          role?: Database["public"]["Enums"]["user_role"] | null
          verification_status?:
            | Database["public"]["Enums"]["verification_status"]
            | null
          ward_name?: never
        }
        Update: {
          avatar_url?: string | null
          average_rating?: number | null
          completed_transactions?: number | null
          display_name?: never
          id?: string | null
          member_since?: string | null
          role?: Database["public"]["Enums"]["user_role"] | null
          verification_status?:
            | Database["public"]["Enums"]["verification_status"]
            | null
          ward_name?: never
        }
        Relationships: []
      }
    }
    Functions: {
      auth_role: {
        Args: never
        Returns: Database["public"]["Enums"]["user_role"]
      }
      is_active_user: { Args: never; Returns: boolean }
      is_admin: { Args: never; Returns: boolean }
      is_vet_officer: { Args: never; Returns: boolean }
      location_path: {
        Args: { target: string }
        Returns: {
          county: string
          sub_county: string
          village: string
          ward: string
        }[]
      }
      mark_all_notifications_read: { Args: never; Returns: number }
      masked_name: { Args: { full_name: string }; Returns: string }
      show_limit: { Args: never; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
      unread_notification_count: { Args: never; Returns: number }
    }
    Enums: {
      account_status: "ACTIVE" | "SUSPENDED" | "DEACTIVATED"
      age_source: "KNOWN_BIRTH_DATE" | "DENTITION_ESTIMATE" | "OWNER_ESTIMATE"
      animal_sex: "MALE" | "FEMALE" | "CASTRATED_MALE"
      animal_status:
        | "REGISTERED"
        | "VERIFIED"
        | "AVAILABLE_FOR_SALE"
        | "OFFER_PENDING"
        | "SOLD"
        | "IN_TRANSIT"
        | "RECEIVED"
        | "SLAUGHTERED"
        | "PROCESSED"
        | "FLAGGED"
        | "STOLEN"
        | "DECEASED"
        | "ARCHIVED"
      app_language: "en" | "sw"
      business_type: "TRADER" | "BUTCHERY" | "ABATTOIR" | "EXPORTER"
      carcass_grade:
        | "PRIME"
        | "CHOICE"
        | "STANDARD"
        | "COMMERCIAL"
        | "MANUFACTURING"
      destination_type:
        | "WHOLESALER"
        | "BUTCHERY"
        | "MARKET"
        | "EXPORT"
        | "INSTITUTIONAL"
      dispute_status:
        | "RAISED"
        | "UNDER_REVIEW"
        | "AWAITING_EVIDENCE"
        | "RESOLVED_BUYER"
        | "RESOLVED_SELLER"
        | "RESOLVED_SPLIT"
        | "WITHDRAWN"
      document_type:
        | "NATIONAL_ID_FRONT"
        | "NATIONAL_ID_BACK"
        | "BUSINESS_LICENCE"
        | "KRA_PIN_CERTIFICATE"
        | "FACILITY_PERMIT"
        | "VET_PRACTICE_LICENCE"
      health_record_type:
        | "VACCINATION"
        | "TREATMENT"
        | "DEWORMING"
        | "ROUTINE_EXAMINATION"
        | "DISEASE_INCIDENT"
        | "INJURY"
      inspection_result: "PASS" | "CONDITIONAL" | "REJECT"
      inspection_stage: "ANTE_MORTEM" | "POST_MORTEM"
      listing_status:
        | "DRAFT"
        | "ACTIVE"
        | "RESERVED"
        | "SOLD"
        | "WITHDRAWN"
        | "EXPIRED"
      location_level: "COUNTY" | "SUB_COUNTY" | "WARD" | "VILLAGE"
      loss_reason:
        | "DISEASE"
        | "DROUGHT"
        | "PREDATION"
        | "ACCIDENT"
        | "THEFT"
        | "SLAUGHTERED_HOME"
        | "UNKNOWN"
      meat_product_type:
        | "WHOLE_CARCASS"
        | "HALF_CARCASS"
        | "PRIMAL_CUT"
        | "MINCE"
        | "OFFAL"
        | "HIDE"
      movement_purpose:
        | "SALE"
        | "SLAUGHTER"
        | "GRAZING"
        | "BREEDING"
        | "VETERINARY_TREATMENT"
        | "RELOCATION"
      notification_category:
        | "TRADING"
        | "HEALTH"
        | "SECURITY"
        | "MOVEMENT"
        | "PROCESSING"
        | "ACCOUNT"
      notification_channel: "IN_APP" | "PUSH" | "SMS"
      notification_type:
        | "ANIMAL_VERIFIED"
        | "ANIMAL_VERIFICATION_REJECTED"
        | "OFFER_RECEIVED"
        | "OFFER_COUNTERED"
        | "OFFER_ACCEPTED"
        | "OFFER_REJECTED"
        | "PAYMENT_RECEIVED"
        | "PAYMENT_CONFIRMED"
        | "OWNERSHIP_TRANSFERRED"
        | "VACCINATION_DUE"
        | "PERMIT_APPROVED"
        | "PERMIT_EXPIRING"
        | "ANIMAL_SCANNED"
        | "ANIMAL_FLAGGED"
        | "PROCESSING_UPDATE"
        | "SAVED_SEARCH_MATCH"
        | "ACCOUNT_VERIFICATION_RESULT"
        | "READY_FOR_COLLECTION"
        | "OUTBREAK_ALERT"
        | "DISPUTE_RAISED"
        | "DISPUTE_RESOLVED"
        | "MESSAGE_RECEIVED"
        | "SYSTEM_ANNOUNCEMENT"
      offer_status:
        | "PENDING"
        | "COUNTERED"
        | "ACCEPTED"
        | "REJECTED"
        | "WITHDRAWN"
        | "EXPIRED"
        | "SUPERSEDED"
      outbreak_severity: "ADVISORY" | "WARNING" | "QUARANTINE"
      payment_method: "MPESA_STK" | "MPESA_C2B" | "CASH_ON_COLLECTION"
      payment_status:
        | "INITIATED"
        | "STK_PUSHED"
        | "HELD_IN_ESCROW"
        | "RELEASED"
        | "REFUNDED"
        | "FAILED"
        | "CANCELLED"
        | "TIMED_OUT"
      permit_status:
        | "REQUESTED"
        | "APPROVED"
        | "CONDITIONAL"
        | "REJECTED"
        | "IN_USE"
        | "COMPLETED"
        | "EXPIRED"
        | "REVOKED"
      photo_angle:
        | "LEFT_FLANK"
        | "RIGHT_FLANK"
        | "FRONT"
        | "REAR"
        | "MUZZLE"
        | "EAR_TAG"
        | "DISTINGUISHING_MARK"
      processing_status:
        | "RECEIVED"
        | "ANTE_MORTEM_PASSED"
        | "ANTE_MORTEM_REJECTED"
        | "SLAUGHTERED"
        | "POST_MORTEM_PASSED"
        | "POST_MORTEM_CONDEMNED"
        | "PROCESSED"
        | "DISPATCHED"
      slaughter_method: "HALAL" | "CAPTIVE_BOLT" | "ELECTRICAL_STUNNING"
      storage_condition: "CHILLED" | "FROZEN" | "AMBIENT"
      theft_report_status:
        | "OPEN"
        | "UNDER_INVESTIGATION"
        | "RECOVERED"
        | "CLOSED_UNRESOLVED"
        | "WITHDRAWN"
      trace_event_type:
        | "REGISTERED"
        | "PHOTO_ADDED"
        | "HEALTH_RECORD_ADDED"
        | "VACCINATED"
        | "TREATED"
        | "VERIFIED"
        | "VERIFICATION_REJECTED"
        | "LISTED_FOR_SALE"
        | "LISTING_UPDATED"
        | "LISTING_WITHDRAWN"
        | "OFFER_RECEIVED"
        | "OFFER_ACCEPTED"
        | "PAYMENT_CONFIRMED"
        | "OWNERSHIP_TRANSFERRED"
        | "PERMIT_ISSUED"
        | "IN_TRANSIT"
        | "RECEIVED_AT_FACILITY"
        | "ANTE_MORTEM_INSPECTION"
        | "SLAUGHTERED"
        | "POST_MORTEM_INSPECTION"
        | "MEAT_BATCH_CREATED"
        | "PROCESSED"
        | "DISPATCHED"
        | "REPORTED_STOLEN"
        | "RECOVERED"
        | "DECEASED"
        | "FLAGGED"
        | "ARCHIVED"
      transaction_status:
        | "OFFER_MADE"
        | "OFFER_COUNTERED"
        | "OFFER_ACCEPTED"
        | "PAYMENT_PENDING"
        | "PAYMENT_CONFIRMED"
        | "OWNERSHIP_TRANSFERRED"
        | "IN_TRANSIT"
        | "RECEIVED_BY_PROCESSOR"
        | "COMPLETED"
        | "OFFER_REJECTED"
        | "OFFER_EXPIRED"
        | "CANCELLED"
        | "DISPUTED"
        | "RESOLVED"
      user_role: "FARMER" | "TRADER" | "VET_OFFICER" | "PROCESSOR" | "ADMIN"
      verification_status:
        | "UNVERIFIED"
        | "PENDING"
        | "VERIFIED"
        | "REJECTED"
        | "EXPIRED"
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
      account_status: ["ACTIVE", "SUSPENDED", "DEACTIVATED"],
      age_source: ["KNOWN_BIRTH_DATE", "DENTITION_ESTIMATE", "OWNER_ESTIMATE"],
      animal_sex: ["MALE", "FEMALE", "CASTRATED_MALE"],
      animal_status: [
        "REGISTERED",
        "VERIFIED",
        "AVAILABLE_FOR_SALE",
        "OFFER_PENDING",
        "SOLD",
        "IN_TRANSIT",
        "RECEIVED",
        "SLAUGHTERED",
        "PROCESSED",
        "FLAGGED",
        "STOLEN",
        "DECEASED",
        "ARCHIVED",
      ],
      app_language: ["en", "sw"],
      business_type: ["TRADER", "BUTCHERY", "ABATTOIR", "EXPORTER"],
      carcass_grade: [
        "PRIME",
        "CHOICE",
        "STANDARD",
        "COMMERCIAL",
        "MANUFACTURING",
      ],
      destination_type: [
        "WHOLESALER",
        "BUTCHERY",
        "MARKET",
        "EXPORT",
        "INSTITUTIONAL",
      ],
      dispute_status: [
        "RAISED",
        "UNDER_REVIEW",
        "AWAITING_EVIDENCE",
        "RESOLVED_BUYER",
        "RESOLVED_SELLER",
        "RESOLVED_SPLIT",
        "WITHDRAWN",
      ],
      document_type: [
        "NATIONAL_ID_FRONT",
        "NATIONAL_ID_BACK",
        "BUSINESS_LICENCE",
        "KRA_PIN_CERTIFICATE",
        "FACILITY_PERMIT",
        "VET_PRACTICE_LICENCE",
      ],
      health_record_type: [
        "VACCINATION",
        "TREATMENT",
        "DEWORMING",
        "ROUTINE_EXAMINATION",
        "DISEASE_INCIDENT",
        "INJURY",
      ],
      inspection_result: ["PASS", "CONDITIONAL", "REJECT"],
      inspection_stage: ["ANTE_MORTEM", "POST_MORTEM"],
      listing_status: [
        "DRAFT",
        "ACTIVE",
        "RESERVED",
        "SOLD",
        "WITHDRAWN",
        "EXPIRED",
      ],
      location_level: ["COUNTY", "SUB_COUNTY", "WARD", "VILLAGE"],
      loss_reason: [
        "DISEASE",
        "DROUGHT",
        "PREDATION",
        "ACCIDENT",
        "THEFT",
        "SLAUGHTERED_HOME",
        "UNKNOWN",
      ],
      meat_product_type: [
        "WHOLE_CARCASS",
        "HALF_CARCASS",
        "PRIMAL_CUT",
        "MINCE",
        "OFFAL",
        "HIDE",
      ],
      movement_purpose: [
        "SALE",
        "SLAUGHTER",
        "GRAZING",
        "BREEDING",
        "VETERINARY_TREATMENT",
        "RELOCATION",
      ],
      notification_category: [
        "TRADING",
        "HEALTH",
        "SECURITY",
        "MOVEMENT",
        "PROCESSING",
        "ACCOUNT",
      ],
      notification_channel: ["IN_APP", "PUSH", "SMS"],
      notification_type: [
        "ANIMAL_VERIFIED",
        "ANIMAL_VERIFICATION_REJECTED",
        "OFFER_RECEIVED",
        "OFFER_COUNTERED",
        "OFFER_ACCEPTED",
        "OFFER_REJECTED",
        "PAYMENT_RECEIVED",
        "PAYMENT_CONFIRMED",
        "OWNERSHIP_TRANSFERRED",
        "VACCINATION_DUE",
        "PERMIT_APPROVED",
        "PERMIT_EXPIRING",
        "ANIMAL_SCANNED",
        "ANIMAL_FLAGGED",
        "PROCESSING_UPDATE",
        "SAVED_SEARCH_MATCH",
        "ACCOUNT_VERIFICATION_RESULT",
        "READY_FOR_COLLECTION",
        "OUTBREAK_ALERT",
        "DISPUTE_RAISED",
        "DISPUTE_RESOLVED",
        "MESSAGE_RECEIVED",
        "SYSTEM_ANNOUNCEMENT",
      ],
      offer_status: [
        "PENDING",
        "COUNTERED",
        "ACCEPTED",
        "REJECTED",
        "WITHDRAWN",
        "EXPIRED",
        "SUPERSEDED",
      ],
      outbreak_severity: ["ADVISORY", "WARNING", "QUARANTINE"],
      payment_method: ["MPESA_STK", "MPESA_C2B", "CASH_ON_COLLECTION"],
      payment_status: [
        "INITIATED",
        "STK_PUSHED",
        "HELD_IN_ESCROW",
        "RELEASED",
        "REFUNDED",
        "FAILED",
        "CANCELLED",
        "TIMED_OUT",
      ],
      permit_status: [
        "REQUESTED",
        "APPROVED",
        "CONDITIONAL",
        "REJECTED",
        "IN_USE",
        "COMPLETED",
        "EXPIRED",
        "REVOKED",
      ],
      photo_angle: [
        "LEFT_FLANK",
        "RIGHT_FLANK",
        "FRONT",
        "REAR",
        "MUZZLE",
        "EAR_TAG",
        "DISTINGUISHING_MARK",
      ],
      processing_status: [
        "RECEIVED",
        "ANTE_MORTEM_PASSED",
        "ANTE_MORTEM_REJECTED",
        "SLAUGHTERED",
        "POST_MORTEM_PASSED",
        "POST_MORTEM_CONDEMNED",
        "PROCESSED",
        "DISPATCHED",
      ],
      slaughter_method: ["HALAL", "CAPTIVE_BOLT", "ELECTRICAL_STUNNING"],
      storage_condition: ["CHILLED", "FROZEN", "AMBIENT"],
      theft_report_status: [
        "OPEN",
        "UNDER_INVESTIGATION",
        "RECOVERED",
        "CLOSED_UNRESOLVED",
        "WITHDRAWN",
      ],
      trace_event_type: [
        "REGISTERED",
        "PHOTO_ADDED",
        "HEALTH_RECORD_ADDED",
        "VACCINATED",
        "TREATED",
        "VERIFIED",
        "VERIFICATION_REJECTED",
        "LISTED_FOR_SALE",
        "LISTING_UPDATED",
        "LISTING_WITHDRAWN",
        "OFFER_RECEIVED",
        "OFFER_ACCEPTED",
        "PAYMENT_CONFIRMED",
        "OWNERSHIP_TRANSFERRED",
        "PERMIT_ISSUED",
        "IN_TRANSIT",
        "RECEIVED_AT_FACILITY",
        "ANTE_MORTEM_INSPECTION",
        "SLAUGHTERED",
        "POST_MORTEM_INSPECTION",
        "MEAT_BATCH_CREATED",
        "PROCESSED",
        "DISPATCHED",
        "REPORTED_STOLEN",
        "RECOVERED",
        "DECEASED",
        "FLAGGED",
        "ARCHIVED",
      ],
      transaction_status: [
        "OFFER_MADE",
        "OFFER_COUNTERED",
        "OFFER_ACCEPTED",
        "PAYMENT_PENDING",
        "PAYMENT_CONFIRMED",
        "OWNERSHIP_TRANSFERRED",
        "IN_TRANSIT",
        "RECEIVED_BY_PROCESSOR",
        "COMPLETED",
        "OFFER_REJECTED",
        "OFFER_EXPIRED",
        "CANCELLED",
        "DISPUTED",
        "RESOLVED",
      ],
      user_role: ["FARMER", "TRADER", "VET_OFFICER", "PROCESSOR", "ADMIN"],
      verification_status: [
        "UNVERIFIED",
        "PENDING",
        "VERIFIED",
        "REJECTED",
        "EXPIRED",
      ],
    },
  },
} as const
