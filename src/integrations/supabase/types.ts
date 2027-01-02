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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      admin_activity_logs: {
        Row: {
          action_type: string
          created_at: string
          details: Json | null
          entity_id: string | null
          entity_name: string | null
          entity_type: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_type: string
          created_at?: string
          details?: Json | null
          entity_id?: string | null
          entity_name?: string | null
          entity_type: string
          id?: string
          user_id: string
        }
        Update: {
          action_type?: string
          created_at?: string
          details?: Json | null
          entity_id?: string | null
          entity_name?: string | null
          entity_type?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      ambiance_pricing: {
        Row: {
          ambiance_tag: string
          created_at: string
          display_order: number
          id: string
          is_active: boolean
          monthly_price: number
        }
        ComputedFields: never
        Insert: {
          ambiance_tag: string
          created_at?: string
          display_order?: number
          id?: string
          is_active?: boolean
          monthly_price?: number
        }
        Update: {
          ambiance_tag?: string
          created_at?: string
          display_order?: number
          id?: string
          is_active?: boolean
          monthly_price?: number
        }
        Relationships: []
      }
      analytics_events: {
        Row: {
          city_id: string | null
          created_at: string
          dish_id: string | null
          event_type: string
          id: string
          metadata: Json | null
          restaurant_id: string | null
          session_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          city_id?: string | null
          created_at?: string
          dish_id?: string | null
          event_type: string
          id?: string
          metadata?: Json | null
          restaurant_id?: string | null
          session_id?: string | null
          user_id?: string | null
        }
        Update: {
          city_id?: string | null
          created_at?: string
          dish_id?: string | null
          event_type?: string
          id?: string
          metadata?: Json | null
          restaurant_id?: string | null
          session_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "analytics_events_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analytics_events_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "seo_page_kandidaten"
            referencedColumns: ["city_id"]
          },
          {
            foreignKeyName: "analytics_events_dish_id_fkey"
            columns: ["dish_id"]
            isOneToOne: false
            referencedRelation: "dishes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analytics_events_dish_id_fkey"
            columns: ["dish_id"]
            isOneToOne: false
            referencedRelation: "seo_page_kandidaten"
            referencedColumns: ["dish_id"]
          },
          {
            foreignKeyName: "analytics_events_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "analytics_events_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      app_settings: {
        Row: {
          created_at: string
          description: string | null
          id: string
          key: string
          updated_at: string
          value: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          key: string
          updated_at?: string
          value: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          key?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      cities: {
        Row: {
          country_code: string
          created_at: string
          id: string
          is_active: boolean
          name: string
          province: string | null
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          country_code?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          province?: string | null
          slug: string
          updated_at?: string
        }
        Update: {
          country_code?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          province?: string | null
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      city_aliases: {
        Row: {
          alias_name: string
          city_id: string
        }
        ComputedFields: never
        Insert: {
          alias_name: string
          city_id: string
        }
        Update: {
          alias_name?: string
          city_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "city_aliases_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "city_aliases_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "seo_page_kandidaten"
            referencedColumns: ["city_id"]
          },
        ]
      }
      claim_activity_logs: {
        Row: {
          action_category: string
          action_type: string
          actor_id: string
          actor_role: string
          after_data: Json | null
          before_data: Json | null
          claim_id: string | null
          created_at: string
          id: string
          ip_address: unknown
          metadata: Json | null
          restaurant_id: string | null
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          action_category: string
          action_type: string
          actor_id: string
          actor_role: string
          after_data?: Json | null
          before_data?: Json | null
          claim_id?: string | null
          created_at?: string
          id?: string
          ip_address?: unknown
          metadata?: Json | null
          restaurant_id?: string | null
          user_agent?: string | null
        }
        Update: {
          action_category?: string
          action_type?: string
          actor_id?: string
          actor_role?: string
          after_data?: Json | null
          before_data?: Json | null
          claim_id?: string | null
          created_at?: string
          id?: string
          ip_address?: unknown
          metadata?: Json | null
          restaurant_id?: string | null
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "claim_activity_logs_claim_id_fkey"
            columns: ["claim_id"]
            isOneToOne: false
            referencedRelation: "restaurant_claims"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "claim_activity_logs_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "claim_activity_logs_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      claim_requests: {
        Row: {
          admin_notes: string | null
          created_at: string
          id: string
          notes: string | null
          proof_documents: string[] | null
          restaurant_id: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          proof_documents?: string[] | null
          restaurant_id: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_notes?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          proof_documents?: string[] | null
          restaurant_id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "claim_requests_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "claim_requests_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      claim_verification_secrets: {
        Row: {
          attempts: number
          claim_id: string
          code_hash: string
          created_at: string
          email: string | null
          expires_at: string
          method: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          claim_id: string
          code_hash: string
          created_at?: string
          email?: string | null
          expires_at: string
          method: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          claim_id?: string
          code_hash?: string
          created_at?: string
          email?: string | null
          expires_at?: string
          method?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "claim_verification_secrets_claim_id_fkey"
            columns: ["claim_id"]
            isOneToOne: true
            referencedRelation: "restaurant_claims"
            referencedColumns: ["id"]
          },
        ]
      }
      collection_entries: {
        Row: {
          city_id: string | null
          collection_id: string
          dish_name: string | null
          dish_price: number | null
          eligible: boolean
          restaurant_id: string
          review_avg: number | null
          review_count: number
          score: number
        }
        ComputedFields: never
        Insert: {
          city_id?: string | null
          collection_id: string
          dish_name?: string | null
          dish_price?: number | null
          eligible?: boolean
          restaurant_id: string
          review_avg?: number | null
          review_count?: number
          score?: number
        }
        Update: {
          city_id?: string | null
          collection_id?: string
          dish_name?: string | null
          dish_price?: number | null
          eligible?: boolean
          restaurant_id?: string
          review_avg?: number | null
          review_count?: number
          score?: number
        }
        Relationships: [
          {
            foreignKeyName: "collection_entries_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "collections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collection_entries_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "collection_entries_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      collection_restaurants: {
        Row: {
          collection_id: string
          created_at: string
          featured_reason: string | null
          id: string
          restaurant_id: string
          sort_order: number | null
          tested_at: string | null
        }
        ComputedFields: never
        Insert: {
          collection_id: string
          created_at?: string
          featured_reason?: string | null
          id?: string
          restaurant_id: string
          sort_order?: number | null
          tested_at?: string | null
        }
        Update: {
          collection_id?: string
          created_at?: string
          featured_reason?: string | null
          id?: string
          restaurant_id?: string
          sort_order?: number | null
          tested_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "collection_restaurants_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "collections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collection_restaurants_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "collection_restaurants_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      collections: {
        Row: {
          ambience_tag: string | null
          auto_cover: string | null
          city_id: string | null
          cover_image: string | null
          created_at: string
          created_by: string | null
          cuisine: string | null
          description: string | null
          description_i18n: NonNullable<Json>
          dish_id: string | null
          id: string
          is_active: boolean | null
          is_featured: boolean | null
          listed_count: number | null
          match_concepts: string[] | null
          match_dietary: string | null
          match_dish_names: string[] | null
          match_dishes: string[] | null
          seo_description: string | null
          seo_title: string | null
          slug: string
          sort_order: number | null
          subtitle: string | null
          subtitle_i18n: NonNullable<Json>
          title: string
          title_i18n: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ambience_tag?: string | null
          auto_cover?: string | null
          city_id?: string | null
          cover_image?: string | null
          created_at?: string
          created_by?: string | null
          cuisine?: string | null
          description?: string | null
          description_i18n?: NonNullable<Json>
          dish_id?: string | null
          id?: string
          is_active?: boolean | null
          is_featured?: boolean | null
          listed_count?: number | null
          match_concepts?: string[] | null
          match_dietary?: string | null
          match_dish_names?: string[] | null
          match_dishes?: string[] | null
          seo_description?: string | null
          seo_title?: string | null
          slug: string
          sort_order?: number | null
          subtitle?: string | null
          subtitle_i18n?: NonNullable<Json>
          title: string
          title_i18n?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          ambience_tag?: string | null
          auto_cover?: string | null
          city_id?: string | null
          cover_image?: string | null
          created_at?: string
          created_by?: string | null
          cuisine?: string | null
          description?: string | null
          description_i18n?: NonNullable<Json>
          dish_id?: string | null
          id?: string
          is_active?: boolean | null
          is_featured?: boolean | null
          listed_count?: number | null
          match_concepts?: string[] | null
          match_dietary?: string | null
          match_dish_names?: string[] | null
          match_dishes?: string[] | null
          seo_description?: string | null
          seo_title?: string | null
          slug?: string
          sort_order?: number | null
          subtitle?: string | null
          subtitle_i18n?: NonNullable<Json>
          title?: string
          title_i18n?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "collections_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collections_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "seo_page_kandidaten"
            referencedColumns: ["city_id"]
          },
          {
            foreignKeyName: "collections_dish_id_fkey"
            columns: ["dish_id"]
            isOneToOne: false
            referencedRelation: "dishes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collections_dish_id_fkey"
            columns: ["dish_id"]
            isOneToOne: false
            referencedRelation: "seo_page_kandidaten"
            referencedColumns: ["dish_id"]
          },
        ]
      }
      contact_messages: {
        Row: {
          admin_notes: string | null
          category: string | null
          created_at: string
          email: string
          handled_at: string | null
          id: string
          message: string
          name: string
          restaurant_id: string | null
          status: string
          subject: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          category?: string | null
          created_at?: string
          email: string
          handled_at?: string | null
          id?: string
          message: string
          name: string
          restaurant_id?: string | null
          status?: string
          subject: string
          user_id?: string | null
        }
        Update: {
          admin_notes?: string | null
          category?: string | null
          created_at?: string
          email?: string
          handled_at?: string | null
          id?: string
          message?: string
          name?: string
          restaurant_id?: string | null
          status?: string
          subject?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contact_messages_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "contact_messages_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      cross_promotions: {
        Row: {
          created_at: string
          description: string | null
          ends_at: string | null
          id: string
          initiator_restaurant_id: string
          partner_restaurant_id: string
          starts_at: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          ends_at?: string | null
          id?: string
          initiator_restaurant_id: string
          partner_restaurant_id: string
          starts_at?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          ends_at?: string | null
          id?: string
          initiator_restaurant_id?: string
          partner_restaurant_id?: string
          starts_at?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cross_promotions_initiator_restaurant_id_fkey"
            columns: ["initiator_restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "cross_promotions_initiator_restaurant_id_fkey"
            columns: ["initiator_restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cross_promotions_partner_restaurant_id_fkey"
            columns: ["partner_restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "cross_promotions_partner_restaurant_id_fkey"
            columns: ["partner_restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      cuisine_dishes: {
        Row: {
          cuisine: string
          dish_slug: string
        }
        ComputedFields: never
        Insert: {
          cuisine: string
          dish_slug: string
        }
        Update: {
          cuisine?: string
          dish_slug?: string
        }
        Relationships: []
      }
      demand_routing_events: {
        Row: {
          created_at: string
          dish_id: string | null
          id: string
          match_score: number | null
          routing_reason: string
          source_restaurant_id: string
          target_restaurant_id: string
          was_clicked: boolean | null
          was_converted: boolean | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dish_id?: string | null
          id?: string
          match_score?: number | null
          routing_reason: string
          source_restaurant_id: string
          target_restaurant_id: string
          was_clicked?: boolean | null
          was_converted?: boolean | null
        }
        Update: {
          created_at?: string
          dish_id?: string | null
          id?: string
          match_score?: number | null
          routing_reason?: string
          source_restaurant_id?: string
          target_restaurant_id?: string
          was_clicked?: boolean | null
          was_converted?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "demand_routing_events_dish_id_fkey"
            columns: ["dish_id"]
            isOneToOne: false
            referencedRelation: "dishes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demand_routing_events_dish_id_fkey"
            columns: ["dish_id"]
            isOneToOne: false
            referencedRelation: "seo_page_kandidaten"
            referencedColumns: ["dish_id"]
          },
          {
            foreignKeyName: "demand_routing_events_source_restaurant_id_fkey"
            columns: ["source_restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "demand_routing_events_source_restaurant_id_fkey"
            columns: ["source_restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demand_routing_events_target_restaurant_id_fkey"
            columns: ["target_restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "demand_routing_events_target_restaurant_id_fkey"
            columns: ["target_restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      discovery_grid_points: {
        Row: {
          city_id: string
          created_at: string
          id: string
          is_active: boolean
          last_scanned_at: string | null
          lat: number
          lng: number
          name: string
          radius_meters: number
          search_terms: string[] | null
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          city_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          last_scanned_at?: string | null
          lat: number
          lng: number
          name: string
          radius_meters?: number
          search_terms?: string[] | null
          type?: string
          updated_at?: string
        }
        Update: {
          city_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          last_scanned_at?: string | null
          lat?: number
          lng?: number
          name?: string
          radius_meters?: number
          search_terms?: string[] | null
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "discovery_grid_points_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discovery_grid_points_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "seo_page_kandidaten"
            referencedColumns: ["city_id"]
          },
        ]
      }
      discovery_results: {
        Row: {
          address: string | null
          category: string | null
          city_id: string | null
          confidence: number | null
          discovered_at: string
          external_id: string | null
          id: string
          lat: number | null
          licenses: string[] | null
          lng: number | null
          matched_restaurant_id: string | null
          name: string
          phone: string | null
          photo_reference: string | null
          place_id: string | null
          postcode: string | null
          price_level: number | null
          rating: number | null
          raw_data: Json | null
          reject_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          source: string
          source_grid_point_id: string | null
          source_search_term: string | null
          status: string
          triage: string | null
          triage_reason: string | null
          types: string[] | null
          user_ratings_total: number | null
          venue_category: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          category?: string | null
          city_id?: string | null
          confidence?: number | null
          discovered_at?: string
          external_id?: string | null
          id?: string
          lat?: number | null
          licenses?: string[] | null
          lng?: number | null
          matched_restaurant_id?: string | null
          name: string
          phone?: string | null
          photo_reference?: string | null
          place_id?: string | null
          postcode?: string | null
          price_level?: number | null
          rating?: number | null
          raw_data?: Json | null
          reject_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          source?: string
          source_grid_point_id?: string | null
          source_search_term?: string | null
          status?: string
          triage?: string | null
          triage_reason?: string | null
          types?: string[] | null
          user_ratings_total?: number | null
          venue_category?: string
          website?: string | null
        }
        Update: {
          address?: string | null
          category?: string | null
          city_id?: string | null
          confidence?: number | null
          discovered_at?: string
          external_id?: string | null
          id?: string
          lat?: number | null
          licenses?: string[] | null
          lng?: number | null
          matched_restaurant_id?: string | null
          name?: string
          phone?: string | null
          photo_reference?: string | null
          place_id?: string | null
          postcode?: string | null
          price_level?: number | null
          rating?: number | null
          raw_data?: Json | null
          reject_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          source?: string
          source_grid_point_id?: string | null
          source_search_term?: string | null
          status?: string
          triage?: string | null
          triage_reason?: string | null
          types?: string[] | null
          user_ratings_total?: number | null
          venue_category?: string
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "discovery_results_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discovery_results_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "seo_page_kandidaten"
            referencedColumns: ["city_id"]
          },
          {
            foreignKeyName: "discovery_results_matched_restaurant_id_fkey"
            columns: ["matched_restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "discovery_results_matched_restaurant_id_fkey"
            columns: ["matched_restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discovery_results_source_grid_point_id_fkey"
            columns: ["source_grid_point_id"]
            isOneToOne: false
            referencedRelation: "discovery_grid_points"
            referencedColumns: ["id"]
          },
        ]
      }
      discovery_runs: {
        Row: {
          api_calls_used: number
          city_id: string | null
          completed_at: string | null
          duplicates: number
          error_message: string | null
          grid_point_id: string | null
          id: string
          new_results: number
          results_found: number
          started_at: string
          status: string
          triggered_by: string | null
        }
        ComputedFields: never
        Insert: {
          api_calls_used?: number
          city_id?: string | null
          completed_at?: string | null
          duplicates?: number
          error_message?: string | null
          grid_point_id?: string | null
          id?: string
          new_results?: number
          results_found?: number
          started_at?: string
          status?: string
          triggered_by?: string | null
        }
        Update: {
          api_calls_used?: number
          city_id?: string | null
          completed_at?: string | null
          duplicates?: number
          error_message?: string | null
          grid_point_id?: string | null
          id?: string
          new_results?: number
          results_found?: number
          started_at?: string
          status?: string
          triggered_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "discovery_runs_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discovery_runs_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "seo_page_kandidaten"
            referencedColumns: ["city_id"]
          },
          {
            foreignKeyName: "discovery_runs_grid_point_id_fkey"
            columns: ["grid_point_id"]
            isOneToOne: false
            referencedRelation: "discovery_grid_points"
            referencedColumns: ["id"]
          },
        ]
      }
      dish_ratings: {
        Row: {
          created_at: string
          dish_id: string
          id: string
          rating: number
          review_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dish_id: string
          id?: string
          rating: number
          review_id: string
        }
        Update: {
          created_at?: string
          dish_id?: string
          id?: string
          rating?: number
          review_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dish_ratings_dish_id_fkey"
            columns: ["dish_id"]
            isOneToOne: false
            referencedRelation: "dishes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dish_ratings_dish_id_fkey"
            columns: ["dish_id"]
            isOneToOne: false
            referencedRelation: "seo_page_kandidaten"
            referencedColumns: ["dish_id"]
          },
          {
            foreignKeyName: "dish_ratings_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "reviews"
            referencedColumns: ["id"]
          },
        ]
      }
      dish_synonym_blocklist: {
        Row: {
          created_at: string
          term: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          term: string
        }
        Update: {
          created_at?: string
          term?: string
        }
        Relationships: []
      }
      dish_synonyms_backup: {
        Row: {
          created_at: string
          dish_id: string
          id: number
          synonyms: string[]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dish_id: string
          id?: never
          synonyms?: string[]
        }
        Update: {
          created_at?: string
          dish_id?: string
          id?: never
          synonyms?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "dish_synonyms_backup_dish_id_fkey"
            columns: ["dish_id"]
            isOneToOne: false
            referencedRelation: "dishes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dish_synonyms_backup_dish_id_fkey"
            columns: ["dish_id"]
            isOneToOne: false
            referencedRelation: "seo_page_kandidaten"
            referencedColumns: ["dish_id"]
          },
        ]
      }
      dishes: {
        Row: {
          canonical_slug: string | null
          course: string | null
          created_at: string
          cuisine_tags: string[] | null
          dish_group: string | null
          id: string
          is_active: boolean
          is_gluten_free: boolean
          is_halal: boolean
          is_vegan: boolean
          is_vegetarian: boolean
          name: string
          name_en: string | null
          search_count: number
          seasonal_tags: string[] | null
          slug: string
          synonyms: string[] | null
          updated_at: string
          vertaling_nl: string | null
        }
        ComputedFields: never
        Insert: {
          canonical_slug?: string | null
          course?: string | null
          created_at?: string
          cuisine_tags?: string[] | null
          dish_group?: string | null
          id?: string
          is_active?: boolean
          is_gluten_free?: boolean
          is_halal?: boolean
          is_vegan?: boolean
          is_vegetarian?: boolean
          name: string
          name_en?: string | null
          search_count?: number
          seasonal_tags?: string[] | null
          slug: string
          synonyms?: string[] | null
          updated_at?: string
          vertaling_nl?: string | null
        }
        Update: {
          canonical_slug?: string | null
          course?: string | null
          created_at?: string
          cuisine_tags?: string[] | null
          dish_group?: string | null
          id?: string
          is_active?: boolean
          is_gluten_free?: boolean
          is_halal?: boolean
          is_vegan?: boolean
          is_vegetarian?: boolean
          name?: string
          name_en?: string | null
          search_count?: number
          seasonal_tags?: string[] | null
          slug?: string
          synonyms?: string[] | null
          updated_at?: string
          vertaling_nl?: string | null
        }
        Relationships: []
      }
      dishes_backup_20260628: {
        Row: {
          canonical_slug: string | null
          course: string | null
          created_at: string | null
          cuisine_tags: string[] | null
          id: string | null
          is_active: boolean | null
          is_gluten_free: boolean | null
          is_halal: boolean | null
          is_vegan: boolean | null
          is_vegetarian: boolean | null
          name: string | null
          name_en: string | null
          search_count: number | null
          seasonal_tags: string[] | null
          slug: string | null
          synonyms: string[] | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          canonical_slug?: string | null
          course?: string | null
          created_at?: string | null
          cuisine_tags?: string[] | null
          id?: string | null
          is_active?: boolean | null
          is_gluten_free?: boolean | null
          is_halal?: boolean | null
          is_vegan?: boolean | null
          is_vegetarian?: boolean | null
          name?: string | null
          name_en?: string | null
          search_count?: number | null
          seasonal_tags?: string[] | null
          slug?: string | null
          synonyms?: string[] | null
          updated_at?: string | null
        }
        Update: {
          canonical_slug?: string | null
          course?: string | null
          created_at?: string | null
          cuisine_tags?: string[] | null
          id?: string | null
          is_active?: boolean | null
          is_gluten_free?: boolean | null
          is_halal?: boolean | null
          is_vegan?: boolean | null
          is_vegetarian?: boolean | null
          name?: string | null
          name_en?: string | null
          search_count?: number | null
          seasonal_tags?: string[] | null
          slug?: string | null
          synonyms?: string[] | null
          updated_at?: string | null
        }
        Relationships: []
      }
      dishes_backup_20260826: {
        Row: {
          canonical_slug: string | null
          course: string | null
          created_at: string | null
          cuisine_tags: string[] | null
          dish_group: string | null
          id: string | null
          is_active: boolean | null
          is_gluten_free: boolean | null
          is_halal: boolean | null
          is_vegan: boolean | null
          is_vegetarian: boolean | null
          name: string | null
          name_en: string | null
          search_count: number | null
          seasonal_tags: string[] | null
          slug: string | null
          synonyms: string[] | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          canonical_slug?: string | null
          course?: string | null
          created_at?: string | null
          cuisine_tags?: string[] | null
          dish_group?: string | null
          id?: string | null
          is_active?: boolean | null
          is_gluten_free?: boolean | null
          is_halal?: boolean | null
          is_vegan?: boolean | null
          is_vegetarian?: boolean | null
          name?: string | null
          name_en?: string | null
          search_count?: number | null
          seasonal_tags?: string[] | null
          slug?: string | null
          synonyms?: string[] | null
          updated_at?: string | null
        }
        Update: {
          canonical_slug?: string | null
          course?: string | null
          created_at?: string | null
          cuisine_tags?: string[] | null
          dish_group?: string | null
          id?: string | null
          is_active?: boolean | null
          is_gluten_free?: boolean | null
          is_halal?: boolean | null
          is_vegan?: boolean | null
          is_vegetarian?: boolean | null
          name?: string | null
          name_en?: string | null
          search_count?: number | null
          seasonal_tags?: string[] | null
          slug?: string | null
          synonyms?: string[] | null
          updated_at?: string | null
        }
        Relationships: []
      }
      dishes_backup_canon: {
        Row: {
          backup_at: string | null
          canonical_slug: string | null
          id: string | null
          slug: string | null
        }
        ComputedFields: never
        Insert: {
          backup_at?: string | null
          canonical_slug?: string | null
          id?: string | null
          slug?: string | null
        }
        Update: {
          backup_at?: string | null
          canonical_slug?: string | null
          id?: string | null
          slug?: string | null
        }
        Relationships: []
      }
      dishes_backup_course: {
        Row: {
          backup_at: string | null
          course: string | null
          id: string | null
          slug: string | null
        }
        ComputedFields: never
        Insert: {
          backup_at?: string | null
          course?: string | null
          id?: string | null
          slug?: string | null
        }
        Update: {
          backup_at?: string | null
          course?: string | null
          id?: string | null
          slug?: string | null
        }
        Relationships: []
      }
      dishes_backup_vertaling: {
        Row: {
          backup_at: string | null
          id: string | null
          slug: string | null
          vertaling_nl: string | null
        }
        ComputedFields: never
        Insert: {
          backup_at?: string | null
          id?: string | null
          slug?: string | null
          vertaling_nl?: string | null
        }
        Update: {
          backup_at?: string | null
          id?: string | null
          slug?: string | null
          vertaling_nl?: string | null
        }
        Relationships: []
      }
      dishes_course_backup_20260725: {
        Row: {
          canonical_slug: string | null
          course: string | null
          id: string | null
          name: string | null
        }
        ComputedFields: never
        Insert: {
          canonical_slug?: string | null
          course?: string | null
          id?: string | null
          name?: string | null
        }
        Update: {
          canonical_slug?: string | null
          course?: string | null
          id?: string | null
          name?: string | null
        }
        Relationships: []
      }
      email_campaigns: {
        Row: {
          completed_at: string | null
          created_at: string
          created_by: string | null
          custom_filter: Json | null
          edition_id: string | null
          failed_count: number | null
          html_content: string
          id: string
          last_cursor: string | null
          segment: string
          sent_count: number | null
          started_at: string | null
          status: string
          subject: string
          title: string
          total_recipients: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          custom_filter?: Json | null
          edition_id?: string | null
          failed_count?: number | null
          html_content: string
          id?: string
          last_cursor?: string | null
          segment?: string
          sent_count?: number | null
          started_at?: string | null
          status?: string
          subject: string
          title: string
          total_recipients?: number | null
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          custom_filter?: Json | null
          edition_id?: string | null
          failed_count?: number | null
          html_content?: string
          id?: string
          last_cursor?: string | null
          segment?: string
          sent_count?: number | null
          started_at?: string | null
          status?: string
          subject?: string
          title?: string
          total_recipients?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_campaigns_edition_id_fkey"
            columns: ["edition_id"]
            isOneToOne: false
            referencedRelation: "newsletter_editions"
            referencedColumns: ["id"]
          },
        ]
      }
      error_logs: {
        Row: {
          app_version: string | null
          component_stack: string | null
          created_at: string
          id: string
          message: string
          metadata: NonNullable<Json>
          route: string | null
          stack: string | null
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          app_version?: string | null
          component_stack?: string | null
          created_at?: string
          id?: string
          message: string
          metadata?: NonNullable<Json>
          route?: string | null
          stack?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          app_version?: string | null
          component_stack?: string | null
          created_at?: string
          id?: string
          message?: string
          metadata?: NonNullable<Json>
          route?: string | null
          stack?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      favorites: {
        Row: {
          created_at: string
          id: string
          restaurant_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          restaurant_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          restaurant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorites_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "favorites_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      featured_pricing_history: {
        Row: {
          created_at: string
          id: string
          new_price: number
          old_price: number
          reason: string | null
          slot_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          new_price: number
          old_price: number
          reason?: string | null
          slot_id: string
        }
        Update: {
          created_at?: string
          id?: string
          new_price?: number
          old_price?: number
          reason?: string | null
          slot_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "featured_pricing_history_slot_id_fkey"
            columns: ["slot_id"]
            isOneToOne: false
            referencedRelation: "featured_slots"
            referencedColumns: ["id"]
          },
        ]
      }
      featured_slots: {
        Row: {
          base_price: number
          city_id: string
          cooling_off_days: number
          created_at: string
          cuisine: string
          demand_multiplier: number
          id: string
          is_active: boolean
          last_price_update: string | null
          max_slots: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          base_price?: number
          city_id: string
          cooling_off_days?: number
          created_at?: string
          cuisine: string
          demand_multiplier?: number
          id?: string
          is_active?: boolean
          last_price_update?: string | null
          max_slots?: number
          updated_at?: string
        }
        Update: {
          base_price?: number
          city_id?: string
          cooling_off_days?: number
          created_at?: string
          cuisine?: string
          demand_multiplier?: number
          id?: string
          is_active?: boolean
          last_price_update?: string | null
          max_slots?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "featured_slots_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "featured_slots_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "seo_page_kandidaten"
            referencedColumns: ["city_id"]
          },
        ]
      }
      featured_subscriptions: {
        Row: {
          ambiance_addon_price: number
          consecutive_months: number
          cooling_off_until: string | null
          created_at: string
          expires_at: string
          extra_ambiances: string[] | null
          id: string
          included_ambiance: string | null
          max_duration_months: number
          monthly_price: number
          restaurant_id: string
          review_request_sent_at: string | null
          slot_id: string
          starts_at: string
          status: Database["public"]["Enums"]["featured_subscription_status"]
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          total_clicks: number
          total_monthly_price: number
          total_views: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ambiance_addon_price?: number
          consecutive_months?: number
          cooling_off_until?: string | null
          created_at?: string
          expires_at: string
          extra_ambiances?: string[] | null
          id?: string
          included_ambiance?: string | null
          max_duration_months?: number
          monthly_price: number
          restaurant_id: string
          review_request_sent_at?: string | null
          slot_id: string
          starts_at?: string
          status?: Database["public"]["Enums"]["featured_subscription_status"]
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          total_clicks?: number
          total_monthly_price: number
          total_views?: number
          updated_at?: string
        }
        Update: {
          ambiance_addon_price?: number
          consecutive_months?: number
          cooling_off_until?: string | null
          created_at?: string
          expires_at?: string
          extra_ambiances?: string[] | null
          id?: string
          included_ambiance?: string | null
          max_duration_months?: number
          monthly_price?: number
          restaurant_id?: string
          review_request_sent_at?: string | null
          slot_id?: string
          starts_at?: string
          status?: Database["public"]["Enums"]["featured_subscription_status"]
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          total_clicks?: number
          total_monthly_price?: number
          total_views?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "featured_subscriptions_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "featured_subscriptions_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "featured_subscriptions_slot_id_fkey"
            columns: ["slot_id"]
            isOneToOne: false
            referencedRelation: "featured_slots"
            referencedColumns: ["id"]
          },
        ]
      }
      featured_waitlist: {
        Row: {
          created_at: string
          expires_at: string | null
          id: string
          notified_at: string | null
          position: number
          price_at_registration: number
          restaurant_id: string
          selected_ambiances: string[] | null
          slot_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string | null
          id?: string
          notified_at?: string | null
          position: number
          price_at_registration: number
          restaurant_id: string
          selected_ambiances?: string[] | null
          slot_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          id?: string
          notified_at?: string | null
          position?: number
          price_at_registration?: number
          restaurant_id?: string
          selected_ambiances?: string[] | null
          slot_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "featured_waitlist_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "featured_waitlist_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "featured_waitlist_slot_id_fkey"
            columns: ["slot_id"]
            isOneToOne: false
            referencedRelation: "featured_slots"
            referencedColumns: ["id"]
          },
        ]
      }
      food_match_answers: {
        Row: {
          ambiences: string[]
          created_at: string
          dishes: string[]
          id: string
          participant_name: string
          participant_token: string
          session_id: string
        }
        ComputedFields: never
        Insert: {
          ambiences?: string[]
          created_at?: string
          dishes?: string[]
          id?: string
          participant_name: string
          participant_token: string
          session_id: string
        }
        Update: {
          ambiences?: string[]
          created_at?: string
          dishes?: string[]
          id?: string
          participant_name?: string
          participant_token?: string
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "food_match_answers_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "food_match_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      food_match_sessions: {
        Row: {
          city_id: string | null
          created_at: string
          host_name: string | null
          id: string
          share_code: string
          status: string
        }
        ComputedFields: never
        Insert: {
          city_id?: string | null
          created_at?: string
          host_name?: string | null
          id?: string
          share_code?: string
          status?: string
        }
        Update: {
          city_id?: string | null
          created_at?: string
          host_name?: string | null
          id?: string
          share_code?: string
          status?: string
        }
        Relationships: []
      }
      founding_stats_daily: {
        Row: {
          dag: string
          metric: string
          n: number
          page_slug: string
          restaurant_id: string
        }
        ComputedFields: never
        Insert: {
          dag?: string
          metric: string
          n?: number
          page_slug: string
          restaurant_id: string
        }
        Update: {
          dag?: string
          metric?: string
          n?: number
          page_slug?: string
          restaurant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "founding_stats_daily_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "founding_stats_daily_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      helpful_votes: {
        Row: {
          created_at: string
          id: string
          review_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          review_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          review_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "helpful_votes_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "reviews"
            referencedColumns: ["id"]
          },
        ]
      }
      integration_events: {
        Row: {
          attempts: number
          error_code: string | null
          event_id: string
          event_type: string
          id: string
          processed_at: string | null
          processing_status: string
          provider: string
          received_at: string
          restaurant_id: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          error_code?: string | null
          event_id: string
          event_type: string
          id?: string
          processed_at?: string | null
          processing_status?: string
          provider: string
          received_at?: string
          restaurant_id?: string | null
        }
        Update: {
          attempts?: number
          error_code?: string | null
          event_id?: string
          event_type?: string
          id?: string
          processed_at?: string | null
          processing_status?: string
          provider?: string
          received_at?: string
          restaurant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "integration_events_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "integration_events_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      internal_feedback: {
        Row: {
          category: string | null
          comment: string | null
          contact_email: string | null
          created_at: string
          id: string
          is_resolved: boolean
          rating: number
          resolved_at: string | null
          restaurant_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          comment?: string | null
          contact_email?: string | null
          created_at?: string
          id?: string
          is_resolved?: boolean
          rating: number
          resolved_at?: string | null
          restaurant_id: string
        }
        Update: {
          category?: string | null
          comment?: string | null
          contact_email?: string | null
          created_at?: string
          id?: string
          is_resolved?: boolean
          rating?: number
          resolved_at?: string | null
          restaurant_id?: string
        }
        Relationships: []
      }
      internal_job_secrets: {
        Row: {
          created_at: string
          name: string
          secret: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          name: string
          secret?: string
        }
        Update: {
          created_at?: string
          name?: string
          secret?: string
        }
        Relationships: []
      }
      kaartlezer_nieuwe_dishes: {
        Row: {
          created_at: string | null
          dish_id: string
          slug: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          dish_id: string
          slug?: string | null
        }
        Update: {
          created_at?: string | null
          dish_id?: string
          slug?: string | null
        }
        Relationships: []
      }
      kaartlezer_nieuwe_dishes_b2: {
        Row: {
          created_at: string | null
          dish_id: string
          slug: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          dish_id: string
          slug?: string | null
        }
        Update: {
          created_at?: string | null
          dish_id?: string
          slug?: string | null
        }
        Relationships: []
      }
      landing_page_counts: {
        Row: {
          page_slug: string
          refreshed_at: string
          restaurant_count: number
        }
        ComputedFields: never
        Insert: {
          page_slug: string
          refreshed_at?: string
          restaurant_count: number
        }
        Update: {
          page_slug?: string
          refreshed_at?: string
          restaurant_count?: number
        }
        Relationships: []
      }
      loyalty_programs: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          restaurant_id: string
          reward_description: string
          stamps_required: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          restaurant_id: string
          reward_description?: string
          stamps_required?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          restaurant_id?: string
          reward_description?: string
          stamps_required?: number
          updated_at?: string
        }
        Relationships: []
      }
      loyalty_stamps: {
        Row: {
          created_at: string
          id: string
          redeemed: boolean
          restaurant_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          redeemed?: boolean
          restaurant_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          redeemed?: boolean
          restaurant_id?: string
          user_id?: string
        }
        Relationships: []
      }
      menu_items: {
        Row: {
          allergens: string[] | null
          category: string
          created_at: string
          description: string | null
          id: string
          image_url: string | null
          is_available: boolean | null
          is_gluten_free: boolean | null
          is_vegan: boolean | null
          is_vegetarian: boolean | null
          name: string
          price: number | null
          restaurant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allergens?: string[] | null
          category: string
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          is_available?: boolean | null
          is_gluten_free?: boolean | null
          is_vegan?: boolean | null
          is_vegetarian?: boolean | null
          name: string
          price?: number | null
          restaurant_id: string
          updated_at?: string
        }
        Update: {
          allergens?: string[] | null
          category?: string
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          is_available?: boolean | null
          is_gluten_free?: boolean | null
          is_vegan?: boolean | null
          is_vegetarian?: boolean | null
          name?: string
          price?: number | null
          restaurant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "menu_items_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "menu_items_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_scrape_runs: {
        Row: {
          completed_at: string
          created_at: string
          dishes_added: number
          dishes_existing: number
          dishes_extracted: number
          error_message: string | null
          id: string
          restaurant_id: string
          scraped_url: string | null
          source: string
          started_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string
          created_at?: string
          dishes_added?: number
          dishes_existing?: number
          dishes_extracted?: number
          error_message?: string | null
          id?: string
          restaurant_id: string
          scraped_url?: string | null
          source?: string
          started_at?: string
          status: string
        }
        Update: {
          completed_at?: string
          created_at?: string
          dishes_added?: number
          dishes_existing?: number
          dishes_extracted?: number
          error_message?: string | null
          id?: string
          restaurant_id?: string
          scraped_url?: string | null
          source?: string
          started_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "menu_scrape_runs_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "menu_scrape_runs_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      newsletter_editions: {
        Row: {
          city_id: string | null
          created_at: string
          created_by: string | null
          edition_date: string | null
          id: string
          intro_text: string | null
          recipient_count: number | null
          scheduled_for: string | null
          sent_at: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          city_id?: string | null
          created_at?: string
          created_by?: string | null
          edition_date?: string | null
          id?: string
          intro_text?: string | null
          recipient_count?: number | null
          scheduled_for?: string | null
          sent_at?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          city_id?: string | null
          created_at?: string
          created_by?: string | null
          edition_date?: string | null
          id?: string
          intro_text?: string | null
          recipient_count?: number | null
          scheduled_for?: string | null
          sent_at?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "newsletter_editions_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "newsletter_editions_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "seo_page_kandidaten"
            referencedColumns: ["city_id"]
          },
        ]
      }
      newsletter_placements: {
        Row: {
          admin_notes: string | null
          checked_at: string | null
          created_at: string
          description: string | null
          edition_date: string | null
          edition_id: string | null
          id: string
          image_url: string | null
          pdf_url: string | null
          price_paid: number
          promo_type: string
          restaurant_id: string
          review_request_sent_at: string | null
          scope: string
          status: string
          stripe_payment_id: string | null
          target_city_id: string | null
          target_province: string | null
          title: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          checked_at?: string | null
          created_at?: string
          description?: string | null
          edition_date?: string | null
          edition_id?: string | null
          id?: string
          image_url?: string | null
          pdf_url?: string | null
          price_paid?: number
          promo_type?: string
          restaurant_id: string
          review_request_sent_at?: string | null
          scope?: string
          status?: string
          stripe_payment_id?: string | null
          target_city_id?: string | null
          target_province?: string | null
          title: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          admin_notes?: string | null
          checked_at?: string | null
          created_at?: string
          description?: string | null
          edition_date?: string | null
          edition_id?: string | null
          id?: string
          image_url?: string | null
          pdf_url?: string | null
          price_paid?: number
          promo_type?: string
          restaurant_id?: string
          review_request_sent_at?: string | null
          scope?: string
          status?: string
          stripe_payment_id?: string | null
          target_city_id?: string | null
          target_province?: string | null
          title?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "newsletter_placements_edition_id_fkey"
            columns: ["edition_id"]
            isOneToOne: false
            referencedRelation: "newsletter_editions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "newsletter_placements_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "newsletter_placements_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      newsletter_subscribers: {
        Row: {
          city_id: string | null
          email: string
          id: string
          is_active: boolean
          subscribed_at: string
          unsubscribed_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          city_id?: string | null
          email: string
          id?: string
          is_active?: boolean
          subscribed_at?: string
          unsubscribed_at?: string | null
          user_id?: string | null
        }
        Update: {
          city_id?: string | null
          email?: string
          id?: string
          is_active?: boolean
          subscribed_at?: string
          unsubscribed_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "newsletter_subscribers_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "newsletter_subscribers_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "seo_page_kandidaten"
            referencedColumns: ["city_id"]
          },
        ]
      }
      nl_provinces: {
        Row: {
          created_at: string
          name: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          name: string
          slug: string
        }
        Update: {
          created_at?: string
          name?: string
          slug?: string
        }
        Relationships: []
      }
      notification_queue: {
        Row: {
          created_at: string
          id: string
          notification_type: string
          restaurant_id: string
          sent_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          notification_type?: string
          restaurant_id: string
          sent_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          notification_type?: string
          restaurant_id?: string
          sent_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_queue_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "notification_queue_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      opening_hours_exceptions: {
        Row: {
          close_time: string | null
          created_at: string
          exception_date: string
          id: string
          is_closed: boolean
          open_time: string | null
          reason: string | null
          restaurant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          close_time?: string | null
          created_at?: string
          exception_date: string
          id?: string
          is_closed?: boolean
          open_time?: string | null
          reason?: string | null
          restaurant_id: string
          updated_at?: string
        }
        Update: {
          close_time?: string | null
          created_at?: string
          exception_date?: string
          id?: string
          is_closed?: boolean
          open_time?: string | null
          reason?: string | null
          restaurant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "opening_hours_exceptions_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "opening_hours_exceptions_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      opruiming_20261010: {
        Row: {
          doel: string
          doel_id: string
          gedaan_op: string
          id: number
          oude_waarde: string | null
          soort: string
        }
        ComputedFields: never
        Insert: {
          doel: string
          doel_id: string
          gedaan_op?: string
          id?: number
          oude_waarde?: string | null
          soort: string
        }
        Update: {
          doel?: string
          doel_id?: string
          gedaan_op?: string
          id?: number
          oude_waarde?: string | null
          soort?: string
        }
        Relationships: []
      }
      outreach_messages: {
        Row: {
          created_at: string
          error: string | null
          id: string
          provider_id: string | null
          restaurant_id: string
          segment: string
          sent_at: string | null
          status: string
          subject: string
          to_email: string
          wave: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error?: string | null
          id?: string
          provider_id?: string | null
          restaurant_id: string
          segment: string
          sent_at?: string | null
          status?: string
          subject: string
          to_email: string
          wave: number
        }
        Update: {
          created_at?: string
          error?: string | null
          id?: string
          provider_id?: string | null
          restaurant_id?: string
          segment?: string
          sent_at?: string | null
          status?: string
          subject?: string
          to_email?: string
          wave?: number
        }
        Relationships: [
          {
            foreignKeyName: "outreach_messages_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "outreach_messages_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      outreach_reminders: {
        Row: {
          created_at: string
          error: string | null
          id: string
          provider_id: string | null
          restaurant_id: string
          segment: string
          sent_at: string | null
          status: string
          step: number
          subject: string
          to_email: string
          views_mentioned: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error?: string | null
          id?: string
          provider_id?: string | null
          restaurant_id: string
          segment: string
          sent_at?: string | null
          status?: string
          step: number
          subject: string
          to_email: string
          views_mentioned?: number | null
        }
        Update: {
          created_at?: string
          error?: string | null
          id?: string
          provider_id?: string | null
          restaurant_id?: string
          segment?: string
          sent_at?: string | null
          status?: string
          step?: number
          subject?: string
          to_email?: string
          views_mentioned?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "outreach_reminders_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "outreach_reminders_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      outreach_replies: {
        Row: {
          aanbevolen_actie: string | null
          actie_afgerond_op: string | null
          answer_text: string | null
          answered_at: string | null
          attachments: NonNullable<Json>
          body_text: string | null
          categorie: string | null
          classified_at: string | null
          classify_error: string | null
          concept_antwoord: string | null
          deal_kans: number | null
          development_op: string | null
          from_email: string
          from_name: string | null
          id: string
          message_id: string | null
          prioriteit: string | null
          provider_email_id: string | null
          received_at: string
          restaurant_id: string | null
          samenvatting: string | null
          status: string
          subject: string | null
        }
        ComputedFields: never
        Insert: {
          aanbevolen_actie?: string | null
          actie_afgerond_op?: string | null
          answer_text?: string | null
          answered_at?: string | null
          attachments?: NonNullable<Json>
          body_text?: string | null
          categorie?: string | null
          classified_at?: string | null
          classify_error?: string | null
          concept_antwoord?: string | null
          deal_kans?: number | null
          development_op?: string | null
          from_email: string
          from_name?: string | null
          id?: string
          message_id?: string | null
          prioriteit?: string | null
          provider_email_id?: string | null
          received_at?: string
          restaurant_id?: string | null
          samenvatting?: string | null
          status?: string
          subject?: string | null
        }
        Update: {
          aanbevolen_actie?: string | null
          actie_afgerond_op?: string | null
          answer_text?: string | null
          answered_at?: string | null
          attachments?: NonNullable<Json>
          body_text?: string | null
          categorie?: string | null
          classified_at?: string | null
          classify_error?: string | null
          concept_antwoord?: string | null
          deal_kans?: number | null
          development_op?: string | null
          from_email?: string
          from_name?: string | null
          id?: string
          message_id?: string | null
          prioriteit?: string | null
          provider_email_id?: string | null
          received_at?: string
          restaurant_id?: string | null
          samenvatting?: string | null
          status?: string
          subject?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "outreach_replies_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "outreach_replies_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      outreach_settings: {
        Row: {
          batch_size: number
          daily_cap: number
          enabled: boolean
          flyer_checked_at: string | null
          flyer_mode: string
          flyer_warning: string | null
          id: boolean
          menu_minimum: number
          reminder_interval_days: number
          reminder_max: number
          reminders_enabled: boolean
          skip_natural_persons: boolean
          updated_at: string
          wave: number
        }
        ComputedFields: never
        Insert: {
          batch_size?: number
          daily_cap?: number
          enabled?: boolean
          flyer_checked_at?: string | null
          flyer_mode?: string
          flyer_warning?: string | null
          id?: boolean
          menu_minimum?: number
          reminder_interval_days?: number
          reminder_max?: number
          reminders_enabled?: boolean
          skip_natural_persons?: boolean
          updated_at?: string
          wave?: number
        }
        Update: {
          batch_size?: number
          daily_cap?: number
          enabled?: boolean
          flyer_checked_at?: string | null
          flyer_mode?: string
          flyer_warning?: string | null
          id?: boolean
          menu_minimum?: number
          reminder_interval_days?: number
          reminder_max?: number
          reminders_enabled?: boolean
          skip_natural_persons?: boolean
          updated_at?: string
          wave?: number
        }
        Relationships: []
      }
      overture_pipeline: {
        Row: {
          enabled: boolean
          id: number
          include_sterk: boolean
          last_result: Json | null
          last_tick_at: string | null
          per_tick: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          id?: number
          include_sterk?: boolean
          last_result?: Json | null
          last_tick_at?: string | null
          per_tick?: number
          updated_at?: string
        }
        Update: {
          enabled?: boolean
          id?: number
          include_sterk?: boolean
          last_result?: Json | null
          last_tick_at?: string | null
          per_tick?: number
          updated_at?: string
        }
        Relationships: []
      }
      owner_anomaly_alerts_log: {
        Row: {
          created_at: string
          delta_pct: number | null
          id: string
          metric: string
          restaurant_id: string
          severity: string
          user_id: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delta_pct?: number | null
          id?: string
          metric: string
          restaurant_id: string
          severity: string
          user_id: string
          week_start: string
        }
        Update: {
          created_at?: string
          delta_pct?: number | null
          id?: string
          metric?: string
          restaurant_id?: string
          severity?: string
          user_id?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "owner_anomaly_alerts_log_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "owner_anomaly_alerts_log_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      owner_email_preferences: {
        Row: {
          anomaly_alert_frequency: string
          anomaly_alert_severity: string
          anomaly_alerts: boolean
          created_at: string
          event_report: boolean
          founding_report: boolean
          updated_at: string
          user_id: string
          weekly_report: boolean
        }
        ComputedFields: never
        Insert: {
          anomaly_alert_frequency?: string
          anomaly_alert_severity?: string
          anomaly_alerts?: boolean
          created_at?: string
          event_report?: boolean
          founding_report?: boolean
          updated_at?: string
          user_id: string
          weekly_report?: boolean
        }
        Update: {
          anomaly_alert_frequency?: string
          anomaly_alert_severity?: string
          anomaly_alerts?: boolean
          created_at?: string
          event_report?: boolean
          founding_report?: boolean
          updated_at?: string
          user_id?: string
          weekly_report?: boolean
        }
        Relationships: []
      }
      owner_event_report_log: {
        Row: {
          month: string
          sent_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          month: string
          sent_at?: string
          user_id: string
        }
        Update: {
          month?: string
          sent_at?: string
          user_id?: string
        }
        Relationships: []
      }
      owner_founding_report_log: {
        Row: {
          month: string
          sent_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          month: string
          sent_at?: string
          user_id: string
        }
        Update: {
          month?: string
          sent_at?: string
          user_id?: string
        }
        Relationships: []
      }
      owner_notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          is_read: boolean
          link: string | null
          restaurant_id: string | null
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          is_read?: boolean
          link?: string | null
          restaurant_id?: string | null
          title: string
          type: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          is_read?: boolean
          link?: string | null
          restaurant_id?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      owner_pro_subscriptions: {
        Row: {
          apple_environment: string | null
          apple_original_transaction_id: string | null
          apple_product_id: string | null
          billing_interval: string | null
          cancel_at_period_end: boolean
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          google_product_id: string | null
          google_purchase_token: string | null
          id: string
          provider: string
          review_request_sent_at: string | null
          status: string
          stripe_customer_id: string | null
          stripe_price_id: string | null
          stripe_subscription_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          apple_environment?: string | null
          apple_original_transaction_id?: string | null
          apple_product_id?: string | null
          billing_interval?: string | null
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          google_product_id?: string | null
          google_purchase_token?: string | null
          id?: string
          provider?: string
          review_request_sent_at?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_price_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          apple_environment?: string | null
          apple_original_transaction_id?: string | null
          apple_product_id?: string | null
          billing_interval?: string | null
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          google_product_id?: string | null
          google_purchase_token?: string | null
          id?: string
          provider?: string
          review_request_sent_at?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_price_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      owner_simulation_credits: {
        Row: {
          credits: number
          restaurant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          credits?: number
          restaurant_id: string
          updated_at?: string
        }
        Update: {
          credits?: number
          restaurant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "owner_simulation_credits_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "owner_simulation_credits_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      owner_simulation_purchases: {
        Row: {
          created_at: string
          quantity: number
          restaurant_id: string
          stripe_session_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          quantity: number
          restaurant_id: string
          stripe_session_id: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          quantity?: number
          restaurant_id?: string
          stripe_session_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "owner_simulation_purchases_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "owner_simulation_purchases_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      owner_simulations: {
        Row: {
          charge: string
          created_at: string
          id: string
          kind: string
          params: NonNullable<Json>
          restaurant_id: string
          result: NonNullable<Json>
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          charge?: string
          created_at?: string
          id?: string
          kind: string
          params?: NonNullable<Json>
          restaurant_id: string
          result?: NonNullable<Json>
          user_id?: string | null
        }
        Update: {
          charge?: string
          created_at?: string
          id?: string
          kind?: string
          params?: NonNullable<Json>
          restaurant_id?: string
          result?: NonNullable<Json>
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "owner_simulations_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "owner_simulations_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      owner_weekly_recommendations: {
        Row: {
          actions: NonNullable<Json>
          created_at: string
          id: string
          model: string | null
          restaurant_id: string
          summary: string | null
          week_start: string
        }
        ComputedFields: never
        Insert: {
          actions?: NonNullable<Json>
          created_at?: string
          id?: string
          model?: string | null
          restaurant_id: string
          summary?: string | null
          week_start: string
        }
        Update: {
          actions?: NonNullable<Json>
          created_at?: string
          id?: string
          model?: string | null
          restaurant_id?: string
          summary?: string | null
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "owner_weekly_recommendations_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "owner_weekly_recommendations_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      package_checkout_holds: {
        Row: {
          bid_id: string | null
          created_at: string
          id: string
          kind: string
          page_slug: string
          reserved_until: string
          restaurant_id: string
          stripe_session_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          bid_id?: string | null
          created_at?: string
          id?: string
          kind: string
          page_slug: string
          reserved_until: string
          restaurant_id: string
          stripe_session_id?: string | null
          user_id?: string | null
        }
        Update: {
          bid_id?: string | null
          created_at?: string
          id?: string
          kind?: string
          page_slug?: string
          reserved_until?: string
          restaurant_id?: string
          stripe_session_id?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      package_orders: {
        Row: {
          amount_cents: number
          bundle_order_id: string | null
          commitment_months: number | null
          commitment_until: string | null
          created_at: string
          current_period_end: string | null
          fulfillment_status: string
          id: string
          is_founding: boolean | null
          package: string
          page_slug: string | null
          plan: string
          restaurant_id: string
          status: string
          stripe_customer_id: string | null
          stripe_session_id: string | null
          stripe_subscription_id: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          bundle_order_id?: string | null
          commitment_months?: number | null
          commitment_until?: string | null
          created_at?: string
          current_period_end?: string | null
          fulfillment_status?: string
          id?: string
          is_founding?: boolean | null
          package: string
          page_slug?: string | null
          plan: string
          restaurant_id: string
          status?: string
          stripe_customer_id?: string | null
          stripe_session_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          amount_cents?: number
          bundle_order_id?: string | null
          commitment_months?: number | null
          commitment_until?: string | null
          created_at?: string
          current_period_end?: string | null
          fulfillment_status?: string
          id?: string
          is_founding?: boolean | null
          package?: string
          page_slug?: string | null
          plan?: string
          restaurant_id?: string
          status?: string
          stripe_customer_id?: string | null
          stripe_session_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "package_orders_bundle_order_id_fkey"
            columns: ["bundle_order_id"]
            isOneToOne: false
            referencedRelation: "package_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "package_orders_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "package_orders_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      paid_stats_daily: {
        Row: {
          dag: string
          metric: string
          n: number
          page_slug: string
          restaurant_id: string
          surface: string
        }
        ComputedFields: never
        Insert: {
          dag?: string
          metric: string
          n?: number
          page_slug: string
          restaurant_id: string
          surface: string
        }
        Update: {
          dag?: string
          metric?: string
          n?: number
          page_slug?: string
          restaurant_id?: string
          surface?: string
        }
        Relationships: [
          {
            foreignKeyName: "paid_stats_daily_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "paid_stats_daily_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      presale_combos: {
        Row: {
          city_id: string | null
          created_at: string | null
          dish_slug: string | null
          gerecht: string | null
          pagina_slug: string
          rang_in_stad: number | null
          restaurants: number | null
          stad: string | null
        }
        ComputedFields: never
        Insert: {
          city_id?: string | null
          created_at?: string | null
          dish_slug?: string | null
          gerecht?: string | null
          pagina_slug: string
          rang_in_stad?: number | null
          restaurants?: number | null
          stad?: string | null
        }
        Update: {
          city_id?: string | null
          created_at?: string | null
          dish_slug?: string | null
          gerecht?: string | null
          pagina_slug?: string
          rang_in_stad?: number | null
          restaurants?: number | null
          stad?: string | null
        }
        Relationships: []
      }
      presale_targets: {
        Row: {
          created_at: string | null
          gerecht: string | null
          id: number
          notitie: string | null
          pagina_slug: string
          positie: number | null
          restaurant_id: string
          stad: string | null
          status: string
          totaal: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          gerecht?: string | null
          id?: never
          notitie?: string | null
          pagina_slug: string
          positie?: number | null
          restaurant_id: string
          stad?: string | null
          status?: string
          totaal?: number | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          gerecht?: string | null
          id?: never
          notitie?: string | null
          pagina_slug?: string
          positie?: number | null
          restaurant_id?: string
          stad?: string | null
          status?: string
          totaal?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "presale_targets_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "presale_targets_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      pro_waitlist: {
        Row: {
          created_at: string
          email: string
          id: string
          restaurant_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          restaurant_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          restaurant_id?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string
          email: string | null
          food_photos: string[] | null
          helpful_votes: number | null
          id: string
          instagram_url: string | null
          name: string | null
          preferred_language: string | null
          reviewer_level: string | null
          tiktok_url: string | null
          total_reviews: number | null
          twitter_url: string | null
          updated_at: string
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          email?: string | null
          food_photos?: string[] | null
          helpful_votes?: number | null
          id: string
          instagram_url?: string | null
          name?: string | null
          preferred_language?: string | null
          reviewer_level?: string | null
          tiktok_url?: string | null
          total_reviews?: number | null
          twitter_url?: string | null
          updated_at?: string
          website_url?: string | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          email?: string | null
          food_photos?: string[] | null
          helpful_votes?: number | null
          id?: string
          instagram_url?: string | null
          name?: string | null
          preferred_language?: string | null
          reviewer_level?: string | null
          tiktok_url?: string | null
          total_reviews?: number | null
          twitter_url?: string | null
          updated_at?: string
          website_url?: string | null
        }
        Relationships: []
      }
      promo_bids: {
        Row: {
          amount_cents: number
          clearing_cents: number | null
          created_at: string
          id: string
          market_id: string
          page_slug: string | null
          pay_by: string | null
          restaurant_id: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          clearing_cents?: number | null
          created_at?: string
          id?: string
          market_id: string
          page_slug?: string | null
          pay_by?: string | null
          restaurant_id: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_cents?: number
          clearing_cents?: number | null
          created_at?: string
          id?: string
          market_id?: string
          page_slug?: string | null
          pay_by?: string | null
          restaurant_id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "promo_bids_market_id_fkey"
            columns: ["market_id"]
            isOneToOne: false
            referencedRelation: "promo_markets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "promo_bids_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "promo_bids_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      promo_code_redemptions: {
        Row: {
          created_at: string
          id: string
          promo_code_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          promo_code_id: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          promo_code_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "promo_code_redemptions_promo_code_id_fkey"
            columns: ["promo_code_id"]
            isOneToOne: false
            referencedRelation: "promo_codes"
            referencedColumns: ["id"]
          },
        ]
      }
      promo_codes: {
        Row: {
          code: string
          created_at: string
          description: string | null
          discount_type: string
          discount_value: number
          id: string
          is_active: boolean
          max_uses: number | null
          restaurant_id: string
          updated_at: string
          use_count: number
          valid_from: string
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          description?: string | null
          discount_type?: string
          discount_value?: number
          id?: string
          is_active?: boolean
          max_uses?: number | null
          restaurant_id: string
          updated_at?: string
          use_count?: number
          valid_from?: string
          valid_until?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          description?: string | null
          discount_type?: string
          discount_value?: number
          id?: string
          is_active?: boolean
          max_uses?: number | null
          restaurant_id?: string
          updated_at?: string
          use_count?: number
          valid_from?: string
          valid_until?: string | null
        }
        Relationships: []
      }
      promo_markets: {
        Row: {
          city_id: string | null
          created_at: string
          dish_id: string | null
          id: string
          page_slug: string | null
          product: string
          slots: number
        }
        ComputedFields: never
        Insert: {
          city_id?: string | null
          created_at?: string
          dish_id?: string | null
          id?: string
          page_slug?: string | null
          product: string
          slots?: number
        }
        Update: {
          city_id?: string | null
          created_at?: string
          dish_id?: string | null
          id?: string
          page_slug?: string | null
          product?: string
          slots?: number
        }
        Relationships: [
          {
            foreignKeyName: "promo_markets_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "promo_markets_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "seo_page_kandidaten"
            referencedColumns: ["city_id"]
          },
          {
            foreignKeyName: "promo_markets_dish_id_fkey"
            columns: ["dish_id"]
            isOneToOne: false
            referencedRelation: "dishes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "promo_markets_dish_id_fkey"
            columns: ["dish_id"]
            isOneToOne: false
            referencedRelation: "seo_page_kandidaten"
            referencedColumns: ["dish_id"]
          },
        ]
      }
      promo_slots: {
        Row: {
          bid_id: string | null
          created_at: string
          id: string
          market_id: string
          price_cents: number
          reserved_until: string | null
          restaurant_id: string
          status: string
          stripe_subscription_id: string | null
          term_end: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bid_id?: string | null
          created_at?: string
          id?: string
          market_id: string
          price_cents: number
          reserved_until?: string | null
          restaurant_id: string
          status?: string
          stripe_subscription_id?: string | null
          term_end?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          bid_id?: string | null
          created_at?: string
          id?: string
          market_id?: string
          price_cents?: number
          reserved_until?: string | null
          restaurant_id?: string
          status?: string
          stripe_subscription_id?: string | null
          term_end?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "promo_slots_market_id_fkey"
            columns: ["market_id"]
            isOneToOne: false
            referencedRelation: "promo_markets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "promo_slots_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "promo_slots_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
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
          token: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          last_seen_at?: string
          platform: string
          token: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          last_seen_at?: string
          platform?: string
          token?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_tokens_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "push_tokens_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      rate_limit_log: {
        Row: {
          created_at: string
          function_name: string
          id: string
          identifier: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          function_name: string
          id?: string
          identifier: string
        }
        Update: {
          created_at?: string
          function_name?: string
          id?: string
          identifier?: string
        }
        Relationships: []
      }
      reservation_funnel_daily: {
        Row: {
          context: string
          dag: string
          n: number
          restaurant_id: string
          stage: string
        }
        ComputedFields: never
        Insert: {
          context?: string
          dag: string
          n?: number
          restaurant_id: string
          stage: string
        }
        Update: {
          context?: string
          dag?: string
          n?: number
          restaurant_id?: string
          stage?: string
        }
        Relationships: [
          {
            foreignKeyName: "reservation_funnel_daily_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "reservation_funnel_daily_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      reservation_intents: {
        Row: {
          clicked_at: string
          follow_up_sent_at: string | null
          id: string
          restaurant_id: string
          review_submitted: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          clicked_at?: string
          follow_up_sent_at?: string | null
          id?: string
          restaurant_id: string
          review_submitted?: boolean
          user_id: string
        }
        Update: {
          clicked_at?: string
          follow_up_sent_at?: string | null
          id?: string
          restaurant_id?: string
          review_submitted?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reservation_intents_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "reservation_intents_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      reservations: {
        Row: {
          campaign_id: string | null
          created_at: string
          dish_context: string | null
          error_code: string | null
          evidence: string | null
          external_reservation_id: string | null
          id: string
          idempotency_key: string
          manage_token_hash: string | null
          party_size: number
          provider: string
          provider_updated_at: string | null
          restaurant_id: string
          source: string
          starts_at: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          campaign_id?: string | null
          created_at?: string
          dish_context?: string | null
          error_code?: string | null
          evidence?: string | null
          external_reservation_id?: string | null
          id?: string
          idempotency_key: string
          manage_token_hash?: string | null
          party_size: number
          provider: string
          provider_updated_at?: string | null
          restaurant_id: string
          source?: string
          starts_at: string
          status?: string
          updated_at?: string
        }
        Update: {
          campaign_id?: string | null
          created_at?: string
          dish_context?: string | null
          error_code?: string | null
          evidence?: string | null
          external_reservation_id?: string | null
          id?: string
          idempotency_key?: string
          manage_token_hash?: string | null
          party_size?: number
          provider?: string
          provider_updated_at?: string | null
          restaurant_id?: string
          source?: string
          starts_at?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reservations_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "reservations_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      response_templates: {
        Row: {
          body: string
          category: string
          created_at: string
          id: string
          restaurant_id: string
          sentiment: string | null
          title: string
          updated_at: string
          use_count: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          category?: string
          created_at?: string
          id?: string
          restaurant_id: string
          sentiment?: string | null
          title: string
          updated_at?: string
          use_count?: number
          user_id: string
        }
        Update: {
          body?: string
          category?: string
          created_at?: string
          id?: string
          restaurant_id?: string
          sentiment?: string | null
          title?: string
          updated_at?: string
          use_count?: number
          user_id?: string
        }
        Relationships: []
      }
      restaurant_chains: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          logo_url: string | null
          name: string
          slug: string
          updated_at: string
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          logo_url?: string | null
          name: string
          slug: string
          updated_at?: string
          website_url?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          logo_url?: string | null
          name?: string
          slug?: string
          updated_at?: string
          website_url?: string | null
        }
        Relationships: []
      }
      restaurant_claims: {
        Row: {
          admin_notes: string | null
          claim_attempt_count: number
          created_at: string
          email_verified: boolean
          email_verified_at: string | null
          id: string
          is_primary: boolean
          phone_code_expires_at: string | null
          phone_number: string | null
          phone_verification_code: string | null
          phone_verified: boolean
          phone_verified_at: string | null
          restaurant_id: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
          user_id: string
          verification_completed_at: string | null
          verification_method:
            | Database["public"]["Enums"]["verification_method"]
            | null
          verification_proof: Json | null
          verification_started_at: string | null
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          claim_attempt_count?: number
          created_at?: string
          email_verified?: boolean
          email_verified_at?: string | null
          id?: string
          is_primary?: boolean
          phone_code_expires_at?: string | null
          phone_number?: string | null
          phone_verification_code?: string | null
          phone_verified?: boolean
          phone_verified_at?: string | null
          restaurant_id: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          user_id: string
          verification_completed_at?: string | null
          verification_method?:
            | Database["public"]["Enums"]["verification_method"]
            | null
          verification_proof?: Json | null
          verification_started_at?: string | null
        }
        Update: {
          admin_notes?: string | null
          claim_attempt_count?: number
          created_at?: string
          email_verified?: boolean
          email_verified_at?: string | null
          id?: string
          is_primary?: boolean
          phone_code_expires_at?: string | null
          phone_number?: string | null
          phone_verification_code?: string | null
          phone_verified?: boolean
          phone_verified_at?: string | null
          restaurant_id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          verification_completed_at?: string | null
          verification_method?:
            | Database["public"]["Enums"]["verification_method"]
            | null
          verification_proof?: Json | null
          verification_started_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_claims_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "restaurant_claims_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_contacts: {
        Row: {
          afgemeld_op: string | null
          afmeld_token: string
          alle_emails: string[] | null
          bron: string
          created_at: string
          email: string | null
          email_bron: string | null
          email_kwaliteit: string | null
          email_op_domein: boolean | null
          facebook: string | null
          gedeeld_door: number | null
          gevonden_op: string | null
          instagram: string | null
          kvk: string | null
          laatst_gemaild_op: string | null
          mail_golf: number | null
          rechtsvorm: string | null
          restaurant_id: string
          status: string | null
          telefoon_site: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          afgemeld_op?: string | null
          afmeld_token?: string
          alle_emails?: string[] | null
          bron?: string
          created_at?: string
          email?: string | null
          email_bron?: string | null
          email_kwaliteit?: string | null
          email_op_domein?: boolean | null
          facebook?: string | null
          gedeeld_door?: number | null
          gevonden_op?: string | null
          instagram?: string | null
          kvk?: string | null
          laatst_gemaild_op?: string | null
          mail_golf?: number | null
          rechtsvorm?: string | null
          restaurant_id: string
          status?: string | null
          telefoon_site?: string | null
          updated_at?: string
        }
        Update: {
          afgemeld_op?: string | null
          afmeld_token?: string
          alle_emails?: string[] | null
          bron?: string
          created_at?: string
          email?: string | null
          email_bron?: string | null
          email_kwaliteit?: string | null
          email_op_domein?: boolean | null
          facebook?: string | null
          gedeeld_door?: number | null
          gevonden_op?: string | null
          instagram?: string | null
          kvk?: string | null
          laatst_gemaild_op?: string | null
          mail_golf?: number | null
          rechtsvorm?: string | null
          restaurant_id?: string
          status?: string | null
          telefoon_site?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_contacts_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "restaurant_contacts_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_contacts_backup_20261023: {
        Row: {
          afgemeld_op: string | null
          afmeld_token: string | null
          alle_emails: string[] | null
          bron: string | null
          created_at: string | null
          email: string | null
          email_bron: string | null
          email_kwaliteit: string | null
          email_op_domein: boolean | null
          facebook: string | null
          gedeeld_door: number | null
          gevonden_op: string | null
          instagram: string | null
          kvk: string | null
          laatst_gemaild_op: string | null
          mail_golf: number | null
          rechtsvorm: string | null
          restaurant_id: string | null
          status: string | null
          telefoon_site: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          afgemeld_op?: string | null
          afmeld_token?: string | null
          alle_emails?: string[] | null
          bron?: string | null
          created_at?: string | null
          email?: string | null
          email_bron?: string | null
          email_kwaliteit?: string | null
          email_op_domein?: boolean | null
          facebook?: string | null
          gedeeld_door?: number | null
          gevonden_op?: string | null
          instagram?: string | null
          kvk?: string | null
          laatst_gemaild_op?: string | null
          mail_golf?: number | null
          rechtsvorm?: string | null
          restaurant_id?: string | null
          status?: string | null
          telefoon_site?: string | null
          updated_at?: string | null
        }
        Update: {
          afgemeld_op?: string | null
          afmeld_token?: string | null
          alle_emails?: string[] | null
          bron?: string | null
          created_at?: string | null
          email?: string | null
          email_bron?: string | null
          email_kwaliteit?: string | null
          email_op_domein?: boolean | null
          facebook?: string | null
          gedeeld_door?: number | null
          gevonden_op?: string | null
          instagram?: string | null
          kvk?: string | null
          laatst_gemaild_op?: string | null
          mail_golf?: number | null
          rechtsvorm?: string | null
          restaurant_id?: string | null
          status?: string | null
          telefoon_site?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      restaurant_deals: {
        Row: {
          conditions: string | null
          created_at: string
          deal_type: string
          description: string | null
          discount_percentage: number | null
          id: string
          is_active: boolean
          restaurant_id: string
          title: string
          updated_at: string
          valid_from: string
          valid_until: string
        }
        ComputedFields: never
        Insert: {
          conditions?: string | null
          created_at?: string
          deal_type?: string
          description?: string | null
          discount_percentage?: number | null
          id?: string
          is_active?: boolean
          restaurant_id: string
          title: string
          updated_at?: string
          valid_from?: string
          valid_until: string
        }
        Update: {
          conditions?: string | null
          created_at?: string
          deal_type?: string
          description?: string | null
          discount_percentage?: number | null
          id?: string
          is_active?: boolean
          restaurant_id?: string
          title?: string
          updated_at?: string
          valid_from?: string
          valid_until?: string
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_deals_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "restaurant_deals_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_dishes: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          clicks: number
          confidence_score: number
          course_type: string | null
          created_at: string
          created_by: string | null
          description: string | null
          dietary_tags: string[]
          dish_id: string
          id: string
          is_gluten_free: boolean
          is_halal: boolean
          is_signature: boolean
          is_vegan: boolean
          is_vegetarian: boolean
          menu_section: string | null
          price: number | null
          rejected_reason: string | null
          restaurant_id: string
          screen_canonical: string | null
          screen_course: string | null
          screen_reason: string | null
          screen_score: number | null
          sort_order: number | null
          source: string | null
          status: string | null
          tier: string | null
          updated_at: string | null
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          clicks?: number
          confidence_score?: number
          course_type?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          dietary_tags?: string[]
          dish_id: string
          id?: string
          is_gluten_free?: boolean
          is_halal?: boolean
          is_signature?: boolean
          is_vegan?: boolean
          is_vegetarian?: boolean
          menu_section?: string | null
          price?: number | null
          rejected_reason?: string | null
          restaurant_id: string
          screen_canonical?: string | null
          screen_course?: string | null
          screen_reason?: string | null
          screen_score?: number | null
          sort_order?: number | null
          source?: string | null
          status?: string | null
          tier?: string | null
          updated_at?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          clicks?: number
          confidence_score?: number
          course_type?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          dietary_tags?: string[]
          dish_id?: string
          id?: string
          is_gluten_free?: boolean
          is_halal?: boolean
          is_signature?: boolean
          is_vegan?: boolean
          is_vegetarian?: boolean
          menu_section?: string | null
          price?: number | null
          rejected_reason?: string | null
          restaurant_id?: string
          screen_canonical?: string | null
          screen_course?: string | null
          screen_reason?: string | null
          screen_score?: number | null
          sort_order?: number | null
          source?: string | null
          status?: string | null
          tier?: string | null
          updated_at?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_dishes_dish_id_fkey"
            columns: ["dish_id"]
            isOneToOne: false
            referencedRelation: "dishes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "restaurant_dishes_dish_id_fkey"
            columns: ["dish_id"]
            isOneToOne: false
            referencedRelation: "seo_page_kandidaten"
            referencedColumns: ["dish_id"]
          },
          {
            foreignKeyName: "restaurant_dishes_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "restaurant_dishes_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_dishes_backup_20260628: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          clicks: number | null
          confidence_score: number | null
          course_type: string | null
          created_at: string | null
          created_by: string | null
          dish_id: string | null
          id: string | null
          is_gluten_free: boolean | null
          is_halal: boolean | null
          is_signature: boolean | null
          is_vegan: boolean | null
          is_vegetarian: boolean | null
          rejected_reason: string | null
          restaurant_id: string | null
          screen_canonical: string | null
          screen_course: string | null
          screen_reason: string | null
          screen_score: number | null
          source: string | null
          status: string | null
          updated_at: string | null
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          clicks?: number | null
          confidence_score?: number | null
          course_type?: string | null
          created_at?: string | null
          created_by?: string | null
          dish_id?: string | null
          id?: string | null
          is_gluten_free?: boolean | null
          is_halal?: boolean | null
          is_signature?: boolean | null
          is_vegan?: boolean | null
          is_vegetarian?: boolean | null
          rejected_reason?: string | null
          restaurant_id?: string | null
          screen_canonical?: string | null
          screen_course?: string | null
          screen_reason?: string | null
          screen_score?: number | null
          source?: string | null
          status?: string | null
          updated_at?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          clicks?: number | null
          confidence_score?: number | null
          course_type?: string | null
          created_at?: string | null
          created_by?: string | null
          dish_id?: string | null
          id?: string | null
          is_gluten_free?: boolean | null
          is_halal?: boolean | null
          is_signature?: boolean | null
          is_vegan?: boolean | null
          is_vegetarian?: boolean | null
          rejected_reason?: string | null
          restaurant_id?: string | null
          screen_canonical?: string | null
          screen_course?: string | null
          screen_reason?: string | null
          screen_score?: number | null
          source?: string | null
          status?: string | null
          updated_at?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: []
      }
      restaurant_dishes_backup_20260725: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          clicks: number | null
          confidence_score: number | null
          course_type: string | null
          created_at: string | null
          created_by: string | null
          dietary_tags: string[] | null
          dish_id: string | null
          id: string | null
          is_gluten_free: boolean | null
          is_halal: boolean | null
          is_signature: boolean | null
          is_vegan: boolean | null
          is_vegetarian: boolean | null
          price: number | null
          rejected_reason: string | null
          restaurant_id: string | null
          screen_canonical: string | null
          screen_course: string | null
          screen_reason: string | null
          screen_score: number | null
          source: string | null
          status: string | null
          updated_at: string | null
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          clicks?: number | null
          confidence_score?: number | null
          course_type?: string | null
          created_at?: string | null
          created_by?: string | null
          dietary_tags?: string[] | null
          dish_id?: string | null
          id?: string | null
          is_gluten_free?: boolean | null
          is_halal?: boolean | null
          is_signature?: boolean | null
          is_vegan?: boolean | null
          is_vegetarian?: boolean | null
          price?: number | null
          rejected_reason?: string | null
          restaurant_id?: string | null
          screen_canonical?: string | null
          screen_course?: string | null
          screen_reason?: string | null
          screen_score?: number | null
          source?: string | null
          status?: string | null
          updated_at?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          clicks?: number | null
          confidence_score?: number | null
          course_type?: string | null
          created_at?: string | null
          created_by?: string | null
          dietary_tags?: string[] | null
          dish_id?: string | null
          id?: string | null
          is_gluten_free?: boolean | null
          is_halal?: boolean | null
          is_signature?: boolean | null
          is_vegan?: boolean | null
          is_vegetarian?: boolean | null
          price?: number | null
          rejected_reason?: string | null
          restaurant_id?: string | null
          screen_canonical?: string | null
          screen_course?: string | null
          screen_reason?: string | null
          screen_score?: number | null
          source?: string | null
          status?: string | null
          updated_at?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: []
      }
      restaurant_dishes_backup_20260826: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          clicks: number | null
          confidence_score: number | null
          course_type: string | null
          created_at: string | null
          created_by: string | null
          description: string | null
          dietary_tags: string[] | null
          dish_id: string | null
          id: string | null
          is_gluten_free: boolean | null
          is_halal: boolean | null
          is_signature: boolean | null
          is_vegan: boolean | null
          is_vegetarian: boolean | null
          menu_section: string | null
          price: number | null
          rejected_reason: string | null
          restaurant_id: string | null
          screen_canonical: string | null
          screen_course: string | null
          screen_reason: string | null
          screen_score: number | null
          sort_order: number | null
          source: string | null
          status: string | null
          tier: string | null
          updated_at: string | null
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          clicks?: number | null
          confidence_score?: number | null
          course_type?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          dietary_tags?: string[] | null
          dish_id?: string | null
          id?: string | null
          is_gluten_free?: boolean | null
          is_halal?: boolean | null
          is_signature?: boolean | null
          is_vegan?: boolean | null
          is_vegetarian?: boolean | null
          menu_section?: string | null
          price?: number | null
          rejected_reason?: string | null
          restaurant_id?: string | null
          screen_canonical?: string | null
          screen_course?: string | null
          screen_reason?: string | null
          screen_score?: number | null
          sort_order?: number | null
          source?: string | null
          status?: string | null
          tier?: string | null
          updated_at?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          clicks?: number | null
          confidence_score?: number | null
          course_type?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          dietary_tags?: string[] | null
          dish_id?: string | null
          id?: string | null
          is_gluten_free?: boolean | null
          is_halal?: boolean | null
          is_signature?: boolean | null
          is_vegan?: boolean | null
          is_vegetarian?: boolean | null
          menu_section?: string | null
          price?: number | null
          rejected_reason?: string | null
          restaurant_id?: string | null
          screen_canonical?: string | null
          screen_course?: string | null
          screen_reason?: string | null
          screen_score?: number | null
          sort_order?: number | null
          source?: string | null
          status?: string | null
          tier?: string | null
          updated_at?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: []
      }
      restaurant_dishes_backup_course: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          backup_at: string | null
          clicks: number | null
          confidence_score: number | null
          course_type: string | null
          created_at: string | null
          created_by: string | null
          description: string | null
          dietary_tags: string[] | null
          dish_id: string | null
          id: string | null
          is_gluten_free: boolean | null
          is_halal: boolean | null
          is_signature: boolean | null
          is_vegan: boolean | null
          is_vegetarian: boolean | null
          menu_section: string | null
          price: number | null
          rejected_reason: string | null
          restaurant_id: string | null
          screen_canonical: string | null
          screen_course: string | null
          screen_reason: string | null
          screen_score: number | null
          sort_order: number | null
          source: string | null
          status: string | null
          tier: string | null
          updated_at: string | null
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          backup_at?: string | null
          clicks?: number | null
          confidence_score?: number | null
          course_type?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          dietary_tags?: string[] | null
          dish_id?: string | null
          id?: string | null
          is_gluten_free?: boolean | null
          is_halal?: boolean | null
          is_signature?: boolean | null
          is_vegan?: boolean | null
          is_vegetarian?: boolean | null
          menu_section?: string | null
          price?: number | null
          rejected_reason?: string | null
          restaurant_id?: string | null
          screen_canonical?: string | null
          screen_course?: string | null
          screen_reason?: string | null
          screen_score?: number | null
          sort_order?: number | null
          source?: string | null
          status?: string | null
          tier?: string | null
          updated_at?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          backup_at?: string | null
          clicks?: number | null
          confidence_score?: number | null
          course_type?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          dietary_tags?: string[] | null
          dish_id?: string | null
          id?: string | null
          is_gluten_free?: boolean | null
          is_halal?: boolean | null
          is_signature?: boolean | null
          is_vegan?: boolean | null
          is_vegetarian?: boolean | null
          menu_section?: string | null
          price?: number | null
          rejected_reason?: string | null
          restaurant_id?: string | null
          screen_canonical?: string | null
          screen_course?: string | null
          screen_reason?: string | null
          screen_score?: number | null
          sort_order?: number | null
          source?: string | null
          status?: string | null
          tier?: string | null
          updated_at?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: []
      }
      restaurant_dishes_backup_dedup: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          backup_at: string | null
          clicks: number | null
          confidence_score: number | null
          course_type: string | null
          created_at: string | null
          created_by: string | null
          description: string | null
          dietary_tags: string[] | null
          dish_id: string | null
          id: string | null
          is_gluten_free: boolean | null
          is_halal: boolean | null
          is_signature: boolean | null
          is_vegan: boolean | null
          is_vegetarian: boolean | null
          menu_section: string | null
          price: number | null
          rejected_reason: string | null
          restaurant_id: string | null
          screen_canonical: string | null
          screen_course: string | null
          screen_reason: string | null
          screen_score: number | null
          sort_order: number | null
          source: string | null
          status: string | null
          tier: string | null
          updated_at: string | null
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          backup_at?: string | null
          clicks?: number | null
          confidence_score?: number | null
          course_type?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          dietary_tags?: string[] | null
          dish_id?: string | null
          id?: string | null
          is_gluten_free?: boolean | null
          is_halal?: boolean | null
          is_signature?: boolean | null
          is_vegan?: boolean | null
          is_vegetarian?: boolean | null
          menu_section?: string | null
          price?: number | null
          rejected_reason?: string | null
          restaurant_id?: string | null
          screen_canonical?: string | null
          screen_course?: string | null
          screen_reason?: string | null
          screen_score?: number | null
          sort_order?: number | null
          source?: string | null
          status?: string | null
          tier?: string | null
          updated_at?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          backup_at?: string | null
          clicks?: number | null
          confidence_score?: number | null
          course_type?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          dietary_tags?: string[] | null
          dish_id?: string | null
          id?: string | null
          is_gluten_free?: boolean | null
          is_halal?: boolean | null
          is_signature?: boolean | null
          is_vegan?: boolean | null
          is_vegetarian?: boolean | null
          menu_section?: string | null
          price?: number | null
          rejected_reason?: string | null
          restaurant_id?: string | null
          screen_canonical?: string | null
          screen_course?: string | null
          screen_reason?: string | null
          screen_score?: number | null
          sort_order?: number | null
          source?: string | null
          status?: string | null
          tier?: string | null
          updated_at?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: []
      }
      restaurant_dishes_backup_kaartlezer: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          backup_at: string | null
          clicks: number | null
          confidence_score: number | null
          course_type: string | null
          created_at: string | null
          created_by: string | null
          description: string | null
          dietary_tags: string[] | null
          dish_id: string | null
          id: string | null
          is_gluten_free: boolean | null
          is_halal: boolean | null
          is_signature: boolean | null
          is_vegan: boolean | null
          is_vegetarian: boolean | null
          menu_section: string | null
          price: number | null
          rejected_reason: string | null
          restaurant_id: string | null
          screen_canonical: string | null
          screen_course: string | null
          screen_reason: string | null
          screen_score: number | null
          sort_order: number | null
          source: string | null
          status: string | null
          tier: string | null
          updated_at: string | null
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          backup_at?: string | null
          clicks?: number | null
          confidence_score?: number | null
          course_type?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          dietary_tags?: string[] | null
          dish_id?: string | null
          id?: string | null
          is_gluten_free?: boolean | null
          is_halal?: boolean | null
          is_signature?: boolean | null
          is_vegan?: boolean | null
          is_vegetarian?: boolean | null
          menu_section?: string | null
          price?: number | null
          rejected_reason?: string | null
          restaurant_id?: string | null
          screen_canonical?: string | null
          screen_course?: string | null
          screen_reason?: string | null
          screen_score?: number | null
          sort_order?: number | null
          source?: string | null
          status?: string | null
          tier?: string | null
          updated_at?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          backup_at?: string | null
          clicks?: number | null
          confidence_score?: number | null
          course_type?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          dietary_tags?: string[] | null
          dish_id?: string | null
          id?: string | null
          is_gluten_free?: boolean | null
          is_halal?: boolean | null
          is_signature?: boolean | null
          is_vegan?: boolean | null
          is_vegetarian?: boolean | null
          menu_section?: string | null
          price?: number | null
          rejected_reason?: string | null
          restaurant_id?: string | null
          screen_canonical?: string | null
          screen_course?: string | null
          screen_reason?: string | null
          screen_score?: number | null
          sort_order?: number | null
          source?: string | null
          status?: string | null
          tier?: string | null
          updated_at?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: []
      }
      restaurant_dishes_backup_kaartlezer_b2: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          backup_at: string | null
          clicks: number | null
          confidence_score: number | null
          course_type: string | null
          created_at: string | null
          created_by: string | null
          description: string | null
          dietary_tags: string[] | null
          dish_id: string | null
          id: string | null
          is_gluten_free: boolean | null
          is_halal: boolean | null
          is_signature: boolean | null
          is_vegan: boolean | null
          is_vegetarian: boolean | null
          menu_section: string | null
          price: number | null
          rejected_reason: string | null
          restaurant_id: string | null
          screen_canonical: string | null
          screen_course: string | null
          screen_reason: string | null
          screen_score: number | null
          sort_order: number | null
          source: string | null
          status: string | null
          tier: string | null
          updated_at: string | null
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          backup_at?: string | null
          clicks?: number | null
          confidence_score?: number | null
          course_type?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          dietary_tags?: string[] | null
          dish_id?: string | null
          id?: string | null
          is_gluten_free?: boolean | null
          is_halal?: boolean | null
          is_signature?: boolean | null
          is_vegan?: boolean | null
          is_vegetarian?: boolean | null
          menu_section?: string | null
          price?: number | null
          rejected_reason?: string | null
          restaurant_id?: string | null
          screen_canonical?: string | null
          screen_course?: string | null
          screen_reason?: string | null
          screen_score?: number | null
          sort_order?: number | null
          source?: string | null
          status?: string | null
          tier?: string | null
          updated_at?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          backup_at?: string | null
          clicks?: number | null
          confidence_score?: number | null
          course_type?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          dietary_tags?: string[] | null
          dish_id?: string | null
          id?: string | null
          is_gluten_free?: boolean | null
          is_halal?: boolean | null
          is_signature?: boolean | null
          is_vegan?: boolean | null
          is_vegetarian?: boolean | null
          menu_section?: string | null
          price?: number | null
          rejected_reason?: string | null
          restaurant_id?: string | null
          screen_canonical?: string | null
          screen_course?: string | null
          screen_reason?: string | null
          screen_score?: number | null
          sort_order?: number | null
          source?: string | null
          status?: string | null
          tier?: string | null
          updated_at?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: []
      }
      restaurant_dishes_backup_kaartmotor_f1: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          backup_at: string | null
          clicks: number | null
          confidence_score: number | null
          course_type: string | null
          created_at: string | null
          created_by: string | null
          description: string | null
          dietary_tags: string[] | null
          dish_id: string | null
          id: string | null
          is_gluten_free: boolean | null
          is_halal: boolean | null
          is_signature: boolean | null
          is_vegan: boolean | null
          is_vegetarian: boolean | null
          menu_section: string | null
          price: number | null
          rejected_reason: string | null
          restaurant_id: string | null
          screen_canonical: string | null
          screen_course: string | null
          screen_reason: string | null
          screen_score: number | null
          sort_order: number | null
          source: string | null
          status: string | null
          tier: string | null
          updated_at: string | null
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          backup_at?: string | null
          clicks?: number | null
          confidence_score?: number | null
          course_type?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          dietary_tags?: string[] | null
          dish_id?: string | null
          id?: string | null
          is_gluten_free?: boolean | null
          is_halal?: boolean | null
          is_signature?: boolean | null
          is_vegan?: boolean | null
          is_vegetarian?: boolean | null
          menu_section?: string | null
          price?: number | null
          rejected_reason?: string | null
          restaurant_id?: string | null
          screen_canonical?: string | null
          screen_course?: string | null
          screen_reason?: string | null
          screen_score?: number | null
          sort_order?: number | null
          source?: string | null
          status?: string | null
          tier?: string | null
          updated_at?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          backup_at?: string | null
          clicks?: number | null
          confidence_score?: number | null
          course_type?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          dietary_tags?: string[] | null
          dish_id?: string | null
          id?: string | null
          is_gluten_free?: boolean | null
          is_halal?: boolean | null
          is_signature?: boolean | null
          is_vegan?: boolean | null
          is_vegetarian?: boolean | null
          menu_section?: string | null
          price?: number | null
          rejected_reason?: string | null
          restaurant_id?: string | null
          screen_canonical?: string | null
          screen_course?: string | null
          screen_reason?: string | null
          screen_score?: number | null
          sort_order?: number | null
          source?: string | null
          status?: string | null
          tier?: string | null
          updated_at?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: []
      }
      restaurant_dishes_backup_prijs_f1b: {
        Row: {
          backup_at: string | null
          id: string | null
          price: number | null
          restaurant_id: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          backup_at?: string | null
          id?: string | null
          price?: number | null
          restaurant_id?: string | null
          updated_at?: string | null
        }
        Update: {
          backup_at?: string | null
          id?: string | null
          price?: number | null
          restaurant_id?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      restaurant_event_stats_daily: {
        Row: {
          dag: string
          event_id: string
          metric: string
          n: number
        }
        ComputedFields: never
        Insert: {
          dag?: string
          event_id: string
          metric: string
          n?: number
        }
        Update: {
          dag?: string
          event_id?: string
          metric?: string
          n?: number
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_event_stats_daily_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "restaurant_events"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_events: {
        Row: {
          created_at: string
          current_participants: number | null
          description: string | null
          end_date: string | null
          end_time: string | null
          event_date: string
          event_type: string
          id: string
          image_url: string | null
          is_active: boolean | null
          max_participants: number | null
          offer: string | null
          paid_until: string | null
          price: number | null
          promotion_status: string
          recurrence: string
          released_at: string | null
          released_by: string | null
          restaurant_id: string
          start_time: string | null
          stripe_subscription_id: string | null
          title: string
          updated_at: string
          weekdays: number[]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_participants?: number | null
          description?: string | null
          end_date?: string | null
          end_time?: string | null
          event_date: string
          event_type: string
          id?: string
          image_url?: string | null
          is_active?: boolean | null
          max_participants?: number | null
          offer?: string | null
          paid_until?: string | null
          price?: number | null
          promotion_status?: string
          recurrence?: string
          released_at?: string | null
          released_by?: string | null
          restaurant_id: string
          start_time?: string | null
          stripe_subscription_id?: string | null
          title: string
          updated_at?: string
          weekdays?: number[]
        }
        Update: {
          created_at?: string
          current_participants?: number | null
          description?: string | null
          end_date?: string | null
          end_time?: string | null
          event_date?: string
          event_type?: string
          id?: string
          image_url?: string | null
          is_active?: boolean | null
          max_participants?: number | null
          offer?: string | null
          paid_until?: string | null
          price?: number | null
          promotion_status?: string
          recurrence?: string
          released_at?: string | null
          released_by?: string | null
          restaurant_id?: string
          start_time?: string | null
          stripe_subscription_id?: string | null
          title?: string
          updated_at?: string
          weekdays?: number[]
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_events_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "restaurant_events_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_geo_pdok: {
        Row: {
          afstand_m: number | null
          created_at: string
          gecheckt: string | null
          kwaliteit: string | null
          opmerking: string | null
          pdok_adres: string | null
          pdok_id: string | null
          pdok_lat: number | null
          pdok_lng: number | null
          restaurant_id: string
          toegepast_op: string | null
        }
        ComputedFields: never
        Insert: {
          afstand_m?: number | null
          created_at?: string
          gecheckt?: string | null
          kwaliteit?: string | null
          opmerking?: string | null
          pdok_adres?: string | null
          pdok_id?: string | null
          pdok_lat?: number | null
          pdok_lng?: number | null
          restaurant_id: string
          toegepast_op?: string | null
        }
        Update: {
          afstand_m?: number | null
          created_at?: string
          gecheckt?: string | null
          kwaliteit?: string | null
          opmerking?: string | null
          pdok_adres?: string | null
          pdok_id?: string | null
          pdok_lat?: number | null
          pdok_lng?: number | null
          restaurant_id?: string
          toegepast_op?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_geo_pdok_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "restaurant_geo_pdok_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_integrations: {
        Row: {
          config: NonNullable<Json>
          created_at: string
          enabled: boolean
          external_restaurant_id: string
          id: string
          last_error_at: string | null
          last_error_code: string | null
          last_synced_at: string | null
          method: string
          provider: string
          restaurant_id: string
          status: string
          updated_at: string
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          config?: NonNullable<Json>
          created_at?: string
          enabled?: boolean
          external_restaurant_id: string
          id?: string
          last_error_at?: string | null
          last_error_code?: string | null
          last_synced_at?: string | null
          method?: string
          provider: string
          restaurant_id: string
          status?: string
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          config?: NonNullable<Json>
          created_at?: string
          enabled?: boolean
          external_restaurant_id?: string
          id?: string
          last_error_at?: string | null
          last_error_code?: string | null
          last_synced_at?: string | null
          method?: string
          provider?: string
          restaurant_id?: string
          status?: string
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_integrations_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "restaurant_integrations_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_managers: {
        Row: {
          accepted_at: string | null
          created_at: string
          id: string
          invited_by: string | null
          restaurant_id: string
          role: Database["public"]["Enums"]["manager_role"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          created_at?: string
          id?: string
          invited_by?: string | null
          restaurant_id: string
          role?: Database["public"]["Enums"]["manager_role"]
          updated_at?: string
          user_id: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          id?: string
          invited_by?: string | null
          restaurant_id?: string
          role?: Database["public"]["Enums"]["manager_role"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_managers_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "restaurant_managers_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_menus: {
        Row: {
          error: string | null
          generated_at: string | null
          items: NonNullable<Json>
          published_at: string | null
          restaurant_id: string
          source_url: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          error?: string | null
          generated_at?: string | null
          items?: NonNullable<Json>
          published_at?: string | null
          restaurant_id: string
          source_url?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          error?: string | null
          generated_at?: string | null
          items?: NonNullable<Json>
          published_at?: string | null
          restaurant_id?: string
          source_url?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_menus_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "restaurant_menus_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_merges: {
        Row: {
          dupe_id: string
          google_place_id: string | null
          keeper_id: string
          merged_at: string | null
          reden: string | null
        }
        ComputedFields: never
        Insert: {
          dupe_id: string
          google_place_id?: string | null
          keeper_id: string
          merged_at?: string | null
          reden?: string | null
        }
        Update: {
          dupe_id?: string
          google_place_id?: string | null
          keeper_id?: string
          merged_at?: string | null
          reden?: string | null
        }
        Relationships: []
      }
      restaurant_optout_requests: {
        Row: {
          admin_notitie: string | null
          afgehandeld_op: string | null
          created_at: string
          email: string
          id: string
          naam_aanvrager: string | null
          outreach_reply_id: string | null
          restaurant_id: string | null
          restaurant_naam: string
          soort: string
          status: string
          toelichting: string | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          admin_notitie?: string | null
          afgehandeld_op?: string | null
          created_at?: string
          email: string
          id?: string
          naam_aanvrager?: string | null
          outreach_reply_id?: string | null
          restaurant_id?: string | null
          restaurant_naam: string
          soort: string
          status?: string
          toelichting?: string | null
          website?: string | null
        }
        Update: {
          admin_notitie?: string | null
          afgehandeld_op?: string | null
          created_at?: string
          email?: string
          id?: string
          naam_aanvrager?: string | null
          outreach_reply_id?: string | null
          restaurant_id?: string | null
          restaurant_naam?: string
          soort?: string
          status?: string
          toelichting?: string | null
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_optout_requests_outreach_reply_id_fkey"
            columns: ["outreach_reply_id"]
            isOneToOne: false
            referencedRelation: "outreach_replies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "restaurant_optout_requests_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "restaurant_optout_requests_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_pending_edits: {
        Row: {
          checked_at: string | null
          created_at: string
          id: string
          proposed_changes: NonNullable<Json>
          restaurant_id: string
          review_notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          submitted_by: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          checked_at?: string | null
          created_at?: string
          id?: string
          proposed_changes: NonNullable<Json>
          restaurant_id: string
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_by: string
          updated_at?: string
        }
        Update: {
          checked_at?: string | null
          created_at?: string
          id?: string
          proposed_changes?: NonNullable<Json>
          restaurant_id?: string
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_by?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_pending_edits_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "restaurant_pending_edits_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_position_history: {
        Row: {
          dag: string
          page_slug: string
          position: number
          restaurant_id: string
          total: number
        }
        ComputedFields: never
        Insert: {
          dag: string
          page_slug: string
          position: number
          restaurant_id: string
          total: number
        }
        Update: {
          dag?: string
          page_slug?: string
          position?: number
          restaurant_id?: string
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_position_history_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "restaurant_position_history_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_stats_daily: {
        Row: {
          context: string
          dag: string
          metric: string
          n: number
          restaurant_id: string
        }
        ComputedFields: never
        Insert: {
          context?: string
          dag?: string
          metric: string
          n?: number
          restaurant_id: string
        }
        Update: {
          context?: string
          dag?: string
          metric?: string
          n?: number
          restaurant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_stats_daily_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "restaurant_stats_daily_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_suggestions: {
        Row: {
          address: string | null
          admin_notes: string | null
          city: string | null
          created_at: string
          cuisine: string | null
          id: string
          name: string
          notes: string | null
          phone: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          suggested_by: string | null
          suggester_email: string | null
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          admin_notes?: string | null
          city?: string | null
          created_at?: string
          cuisine?: string | null
          id?: string
          name: string
          notes?: string | null
          phone?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          suggested_by?: string | null
          suggester_email?: string | null
          updated_at?: string
          website?: string | null
        }
        Update: {
          address?: string | null
          admin_notes?: string | null
          city?: string | null
          created_at?: string
          cuisine?: string | null
          id?: string
          name?: string
          notes?: string | null
          phone?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          suggested_by?: string | null
          suggester_email?: string | null
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      restaurant_tag_requests: {
        Row: {
          admin_notes: string | null
          created_at: string
          id: string
          note: string | null
          requested_by: string
          restaurant_id: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          tag_type: string
          tag_value: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          created_at?: string
          id?: string
          note?: string | null
          requested_by: string
          restaurant_id: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          tag_type: string
          tag_value: string
        }
        Update: {
          admin_notes?: string | null
          created_at?: string
          id?: string
          note?: string | null
          requested_by?: string
          restaurant_id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          tag_type?: string
          tag_value?: string
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_tag_requests_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "restaurant_tag_requests_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_tag_subscriptions: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          payment_type: string
          restaurant_id: string
          stripe_subscription_id: string | null
          tag_category: string
          tag_value: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          payment_type?: string
          restaurant_id: string
          stripe_subscription_id?: string | null
          tag_category: string
          tag_value: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          payment_type?: string
          restaurant_id?: string
          stripe_subscription_id?: string | null
          tag_category?: string
          tag_value?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_tag_subscriptions_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "restaurant_tag_subscriptions_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_team_members: {
        Row: {
          accepted_at: string | null
          created_at: string
          id: string
          invited_at: string
          invited_by: string
          invited_email: string
          restaurant_id: string
          role: string
          status: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          created_at?: string
          id?: string
          invited_at?: string
          invited_by: string
          invited_email: string
          restaurant_id: string
          role?: string
          status?: string
          user_id?: string | null
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          id?: string
          invited_at?: string
          invited_by?: string
          invited_email?: string
          restaurant_id?: string
          role?: string
          status?: string
          user_id?: string | null
        }
        Relationships: []
      }
      restaurant_translations: {
        Row: {
          created_at: string
          description: string | null
          id: string
          language_code: string
          name: string | null
          restaurant_id: string
          tagline: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          language_code: string
          name?: string | null
          restaurant_id: string
          tagline?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          language_code?: string
          name?: string | null
          restaurant_id?: string
          tagline?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_translations_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "restaurant_translations_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurants: {
        Row: {
          accepts_reservations: boolean
          accepts_routed_demand: boolean | null
          added_by_source: string
          address: string
          ambience_clean: string | null
          ambience_tags: string[] | null
          chain_id: string | null
          city_id: string
          claim_status: Database["public"]["Enums"]["restaurant_claim_status"]
          claimed_by_owner_id: string | null
          concept_clean: string | null
          concepts: string[] | null
          created_at: string
          cuisine_primary: string | null
          cuisines: string[] | null
          current_busy_level: string | null
          dietary_options: string[] | null
          drinks_source: string | null
          experiences: string[] | null
          featured_until: string | null
          geo_lat: number | null
          geo_lng: number | null
          google_dine_in: boolean | null
          google_enriched_at: string | null
          google_place_id: string | null
          google_primary_type: string | null
          google_rating: number | null
          google_review_count: number | null
          google_reviews_count: number | null
          google_status: string | null
          has_delivery: boolean
          has_takeaway: boolean
          has_terrace: boolean
          id: string
          images: string[] | null
          instagram_url: string | null
          is_active: boolean
          is_featured: boolean
          is_fully_halal: boolean
          is_fully_vegan: boolean
          is_fully_vegetarian: boolean
          is_top_listing: boolean
          meal_types: string[] | null
          meal_types_clean: string | null
          name: string
          needs_manual_review: boolean | null
          opening_hours: Json | null
          overture_id: string | null
          owner_pro_override: boolean
          owner_tier: string
          parking_info: Json | null
          phone: string | null
          photos_fetched_at: string | null
          postal_code: string | null
          price_level: number
          price_source: string | null
          rating: number
          reservation_reminder_sent_at: string | null
          reservation_url: string | null
          review_count: number
          review_status: string | null
          routed_demand_dishes: string[] | null
          serves_beer: boolean | null
          serves_cocktails: boolean | null
          serves_coffee: boolean | null
          serves_wine: boolean | null
          slug: string
          sustainability_score: number | null
          tag_source: string | null
          terrace_checked_at: string | null
          terrace_source: string | null
          tiktok_url: string | null
          top_until: string | null
          updated_at: string
          verified_at: string | null
          website_checked_at: string | null
          website_status: string | null
          website_status_code: number | null
          website_url: string | null
          zenchef_id: string | null
        }
        ComputedFields: never
        Insert: {
          accepts_reservations?: boolean
          accepts_routed_demand?: boolean | null
          added_by_source?: string
          address: string
          ambience_clean?: string | null
          ambience_tags?: string[] | null
          chain_id?: string | null
          city_id: string
          claim_status?: Database["public"]["Enums"]["restaurant_claim_status"]
          claimed_by_owner_id?: string | null
          concept_clean?: string | null
          concepts?: string[] | null
          created_at?: string
          cuisine_primary?: string | null
          cuisines?: string[] | null
          current_busy_level?: string | null
          dietary_options?: string[] | null
          drinks_source?: string | null
          experiences?: string[] | null
          featured_until?: string | null
          geo_lat?: number | null
          geo_lng?: number | null
          google_dine_in?: boolean | null
          google_enriched_at?: string | null
          google_place_id?: string | null
          google_primary_type?: string | null
          google_rating?: number | null
          google_review_count?: number | null
          google_reviews_count?: number | null
          google_status?: string | null
          has_delivery?: boolean
          has_takeaway?: boolean
          has_terrace?: boolean
          id?: string
          images?: string[] | null
          instagram_url?: string | null
          is_active?: boolean
          is_featured?: boolean
          is_fully_halal?: boolean
          is_fully_vegan?: boolean
          is_fully_vegetarian?: boolean
          is_top_listing?: boolean
          meal_types?: string[] | null
          meal_types_clean?: string | null
          name: string
          needs_manual_review?: boolean | null
          opening_hours?: Json | null
          overture_id?: string | null
          owner_pro_override?: boolean
          owner_tier?: string
          parking_info?: Json | null
          phone?: string | null
          photos_fetched_at?: string | null
          postal_code?: string | null
          price_level?: number
          price_source?: string | null
          rating?: number
          reservation_reminder_sent_at?: string | null
          reservation_url?: string | null
          review_count?: number
          review_status?: string | null
          routed_demand_dishes?: string[] | null
          serves_beer?: boolean | null
          serves_cocktails?: boolean | null
          serves_coffee?: boolean | null
          serves_wine?: boolean | null
          slug: string
          sustainability_score?: number | null
          tag_source?: string | null
          terrace_checked_at?: string | null
          terrace_source?: string | null
          tiktok_url?: string | null
          top_until?: string | null
          updated_at?: string
          verified_at?: string | null
          website_checked_at?: string | null
          website_status?: string | null
          website_status_code?: number | null
          website_url?: string | null
          zenchef_id?: string | null
        }
        Update: {
          accepts_reservations?: boolean
          accepts_routed_demand?: boolean | null
          added_by_source?: string
          address?: string
          ambience_clean?: string | null
          ambience_tags?: string[] | null
          chain_id?: string | null
          city_id?: string
          claim_status?: Database["public"]["Enums"]["restaurant_claim_status"]
          claimed_by_owner_id?: string | null
          concept_clean?: string | null
          concepts?: string[] | null
          created_at?: string
          cuisine_primary?: string | null
          cuisines?: string[] | null
          current_busy_level?: string | null
          dietary_options?: string[] | null
          drinks_source?: string | null
          experiences?: string[] | null
          featured_until?: string | null
          geo_lat?: number | null
          geo_lng?: number | null
          google_dine_in?: boolean | null
          google_enriched_at?: string | null
          google_place_id?: string | null
          google_primary_type?: string | null
          google_rating?: number | null
          google_review_count?: number | null
          google_reviews_count?: number | null
          google_status?: string | null
          has_delivery?: boolean
          has_takeaway?: boolean
          has_terrace?: boolean
          id?: string
          images?: string[] | null
          instagram_url?: string | null
          is_active?: boolean
          is_featured?: boolean
          is_fully_halal?: boolean
          is_fully_vegan?: boolean
          is_fully_vegetarian?: boolean
          is_top_listing?: boolean
          meal_types?: string[] | null
          meal_types_clean?: string | null
          name?: string
          needs_manual_review?: boolean | null
          opening_hours?: Json | null
          overture_id?: string | null
          owner_pro_override?: boolean
          owner_tier?: string
          parking_info?: Json | null
          phone?: string | null
          photos_fetched_at?: string | null
          postal_code?: string | null
          price_level?: number
          price_source?: string | null
          rating?: number
          reservation_reminder_sent_at?: string | null
          reservation_url?: string | null
          review_count?: number
          review_status?: string | null
          routed_demand_dishes?: string[] | null
          serves_beer?: boolean | null
          serves_cocktails?: boolean | null
          serves_coffee?: boolean | null
          serves_wine?: boolean | null
          slug?: string
          sustainability_score?: number | null
          tag_source?: string | null
          terrace_checked_at?: string | null
          terrace_source?: string | null
          tiktok_url?: string | null
          top_until?: string | null
          updated_at?: string
          verified_at?: string | null
          website_checked_at?: string | null
          website_status?: string | null
          website_status_code?: number | null
          website_url?: string | null
          zenchef_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "restaurants_chain_id_fkey"
            columns: ["chain_id"]
            isOneToOne: false
            referencedRelation: "restaurant_chains"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "restaurants_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "restaurants_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "seo_page_kandidaten"
            referencedColumns: ["city_id"]
          },
        ]
      }
      restaurants_ambience_backup_f4: {
        Row: {
          ambience_tags: string[] | null
          id: string | null
        }
        ComputedFields: never
        Insert: {
          ambience_tags?: string[] | null
          id?: string | null
        }
        Update: {
          ambience_tags?: string[] | null
          id?: string | null
        }
        Relationships: []
      }
      restaurants_backup_20260624: {
        Row: {
          accepts_reservations: boolean | null
          accepts_routed_demand: boolean | null
          added_by_source: string | null
          address: string | null
          ambience_tags: string[] | null
          chain_id: string | null
          city_id: string | null
          claim_status:
            | Database["public"]["Enums"]["restaurant_claim_status"]
            | null
          claimed_by_owner_id: string | null
          concepts: string[] | null
          created_at: string | null
          cuisines: string[] | null
          current_busy_level: string | null
          dietary_options: string[] | null
          experiences: string[] | null
          featured_until: string | null
          geo_lat: number | null
          geo_lng: number | null
          google_enriched_at: string | null
          google_place_id: string | null
          google_rating: number | null
          google_reviews_count: number | null
          has_delivery: boolean | null
          has_takeaway: boolean | null
          has_terrace: boolean | null
          id: string | null
          images: string[] | null
          instagram_url: string | null
          is_active: boolean | null
          is_featured: boolean | null
          is_fully_halal: boolean | null
          is_fully_vegan: boolean | null
          is_fully_vegetarian: boolean | null
          is_top_listing: boolean | null
          meal_types: string[] | null
          name: string | null
          opening_hours: Json | null
          owner_tier: string | null
          phone: string | null
          photos_fetched_at: string | null
          postal_code: string | null
          price_level: number | null
          rating: number | null
          reservation_reminder_sent_at: string | null
          reservation_url: string | null
          review_count: number | null
          routed_demand_dishes: string[] | null
          slug: string | null
          sustainability_score: number | null
          tiktok_url: string | null
          top_until: string | null
          updated_at: string | null
          website_checked_at: string | null
          website_status: string | null
          website_status_code: number | null
          website_url: string | null
          zenchef_id: string | null
        }
        ComputedFields: never
        Insert: {
          accepts_reservations?: boolean | null
          accepts_routed_demand?: boolean | null
          added_by_source?: string | null
          address?: string | null
          ambience_tags?: string[] | null
          chain_id?: string | null
          city_id?: string | null
          claim_status?:
            | Database["public"]["Enums"]["restaurant_claim_status"]
            | null
          claimed_by_owner_id?: string | null
          concepts?: string[] | null
          created_at?: string | null
          cuisines?: string[] | null
          current_busy_level?: string | null
          dietary_options?: string[] | null
          experiences?: string[] | null
          featured_until?: string | null
          geo_lat?: number | null
          geo_lng?: number | null
          google_enriched_at?: string | null
          google_place_id?: string | null
          google_rating?: number | null
          google_reviews_count?: number | null
          has_delivery?: boolean | null
          has_takeaway?: boolean | null
          has_terrace?: boolean | null
          id?: string | null
          images?: string[] | null
          instagram_url?: string | null
          is_active?: boolean | null
          is_featured?: boolean | null
          is_fully_halal?: boolean | null
          is_fully_vegan?: boolean | null
          is_fully_vegetarian?: boolean | null
          is_top_listing?: boolean | null
          meal_types?: string[] | null
          name?: string | null
          opening_hours?: Json | null
          owner_tier?: string | null
          phone?: string | null
          photos_fetched_at?: string | null
          postal_code?: string | null
          price_level?: number | null
          rating?: number | null
          reservation_reminder_sent_at?: string | null
          reservation_url?: string | null
          review_count?: number | null
          routed_demand_dishes?: string[] | null
          slug?: string | null
          sustainability_score?: number | null
          tiktok_url?: string | null
          top_until?: string | null
          updated_at?: string | null
          website_checked_at?: string | null
          website_status?: string | null
          website_status_code?: number | null
          website_url?: string | null
          zenchef_id?: string | null
        }
        Update: {
          accepts_reservations?: boolean | null
          accepts_routed_demand?: boolean | null
          added_by_source?: string | null
          address?: string | null
          ambience_tags?: string[] | null
          chain_id?: string | null
          city_id?: string | null
          claim_status?:
            | Database["public"]["Enums"]["restaurant_claim_status"]
            | null
          claimed_by_owner_id?: string | null
          concepts?: string[] | null
          created_at?: string | null
          cuisines?: string[] | null
          current_busy_level?: string | null
          dietary_options?: string[] | null
          experiences?: string[] | null
          featured_until?: string | null
          geo_lat?: number | null
          geo_lng?: number | null
          google_enriched_at?: string | null
          google_place_id?: string | null
          google_rating?: number | null
          google_reviews_count?: number | null
          has_delivery?: boolean | null
          has_takeaway?: boolean | null
          has_terrace?: boolean | null
          id?: string | null
          images?: string[] | null
          instagram_url?: string | null
          is_active?: boolean | null
          is_featured?: boolean | null
          is_fully_halal?: boolean | null
          is_fully_vegan?: boolean | null
          is_fully_vegetarian?: boolean | null
          is_top_listing?: boolean | null
          meal_types?: string[] | null
          name?: string | null
          opening_hours?: Json | null
          owner_tier?: string | null
          phone?: string | null
          photos_fetched_at?: string | null
          postal_code?: string | null
          price_level?: number | null
          rating?: number | null
          reservation_reminder_sent_at?: string | null
          reservation_url?: string | null
          review_count?: number | null
          routed_demand_dishes?: string[] | null
          slug?: string | null
          sustainability_score?: number | null
          tiktok_url?: string | null
          top_until?: string | null
          updated_at?: string | null
          website_checked_at?: string | null
          website_status?: string | null
          website_status_code?: number | null
          website_url?: string | null
          zenchef_id?: string | null
        }
        Relationships: []
      }
      restaurants_backup_dedup: {
        Row: {
          backup_at: string | null
          google_place_id: string | null
          id: string | null
          is_active: boolean | null
          keeper: string | null
          rol: string | null
          updated_at: string | null
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          backup_at?: string | null
          google_place_id?: string | null
          id?: string | null
          is_active?: boolean | null
          keeper?: string | null
          rol?: string | null
          updated_at?: string | null
          website_url?: string | null
        }
        Update: {
          backup_at?: string | null
          google_place_id?: string | null
          id?: string | null
          is_active?: boolean | null
          keeper?: string | null
          rol?: string | null
          updated_at?: string | null
          website_url?: string | null
        }
        Relationships: []
      }
      restaurants_backup_excel: {
        Row: {
          backup_at: string | null
          google_place_id: string | null
          google_status: string | null
          id: string | null
          is_active: boolean | null
          updated_at: string | null
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          backup_at?: string | null
          google_place_id?: string | null
          google_status?: string | null
          id?: string | null
          is_active?: boolean | null
          updated_at?: string | null
          website_url?: string | null
        }
        Update: {
          backup_at?: string | null
          google_place_id?: string | null
          google_status?: string | null
          id?: string | null
          is_active?: boolean | null
          updated_at?: string | null
          website_url?: string | null
        }
        Relationships: []
      }
      restaurants_backup_fase4: {
        Row: {
          ambience_tags: string[] | null
          id: string | null
          meal_types: string[] | null
          price_level: number | null
        }
        ComputedFields: never
        Insert: {
          ambience_tags?: string[] | null
          id?: string | null
          meal_types?: string[] | null
          price_level?: number | null
        }
        Update: {
          ambience_tags?: string[] | null
          id?: string | null
          meal_types?: string[] | null
          price_level?: number | null
        }
        Relationships: []
      }
      restaurants_backup_featured: {
        Row: {
          backup_at: string | null
          featured_until: string | null
          id: string | null
          is_featured: boolean | null
          is_top_listing: boolean | null
          name: string | null
          top_until: string | null
        }
        ComputedFields: never
        Insert: {
          backup_at?: string | null
          featured_until?: string | null
          id?: string | null
          is_featured?: boolean | null
          is_top_listing?: boolean | null
          name?: string | null
          top_until?: string | null
        }
        Update: {
          backup_at?: string | null
          featured_until?: string | null
          id?: string | null
          is_featured?: boolean | null
          is_top_listing?: boolean | null
          name?: string | null
          top_until?: string | null
        }
        Relationships: []
      }
      restaurants_backup_openingstijden: {
        Row: {
          id: string | null
          opening_hours: Json | null
        }
        ComputedFields: never
        Insert: {
          id?: string | null
          opening_hours?: Json | null
        }
        Update: {
          id?: string | null
          opening_hours?: Json | null
        }
        Relationships: []
      }
      restaurants_backup_urlherstel: {
        Row: {
          backup_at: string | null
          google_place_id: string | null
          google_status: string | null
          id: string | null
          is_active: boolean | null
          updated_at: string | null
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          backup_at?: string | null
          google_place_id?: string | null
          google_status?: string | null
          id?: string | null
          is_active?: boolean | null
          updated_at?: string | null
          website_url?: string | null
        }
        Update: {
          backup_at?: string | null
          google_place_id?: string | null
          google_status?: string | null
          id?: string | null
          is_active?: boolean | null
          updated_at?: string | null
          website_url?: string | null
        }
        Relationships: []
      }
      restaurants_buitenland_backup_20261023: {
        Row: {
          backup_op: string | null
          id: string | null
          is_active: boolean | null
          name: string | null
        }
        ComputedFields: never
        Insert: {
          backup_op?: string | null
          id?: string | null
          is_active?: boolean | null
          name?: string | null
        }
        Update: {
          backup_op?: string | null
          id?: string | null
          is_active?: boolean | null
          name?: string | null
        }
        Relationships: []
      }
      restaurants_geo_backup_20261023: {
        Row: {
          backup_op: string | null
          geo_lat: number | null
          geo_lng: number | null
          id: string | null
        }
        ComputedFields: never
        Insert: {
          backup_op?: string | null
          geo_lat?: number | null
          geo_lng?: number | null
          id?: string | null
        }
        Update: {
          backup_op?: string | null
          geo_lat?: number | null
          geo_lng?: number | null
          id?: string | null
        }
        Relationships: []
      }
      restaurants_terrace_backup_20260725: {
        Row: {
          has_terrace: boolean | null
          id: string | null
          meal_types: string[] | null
          tag_source: string | null
        }
        ComputedFields: never
        Insert: {
          has_terrace?: boolean | null
          id?: string | null
          meal_types?: string[] | null
          tag_source?: string | null
        }
        Update: {
          has_terrace?: boolean | null
          id?: string | null
          meal_types?: string[] | null
          tag_source?: string | null
        }
        Relationships: []
      }
      restaurants_verborgen: {
        Row: {
          hidden_at: string | null
          id: string
          reden: string | null
          was_active: boolean | null
        }
        ComputedFields: never
        Insert: {
          hidden_at?: string | null
          id: string
          reden?: string | null
          was_active?: boolean | null
        }
        Update: {
          hidden_at?: string | null
          id?: string
          reden?: string | null
          was_active?: boolean | null
        }
        Relationships: []
      }
      restaurants_website_backup_20261023: {
        Row: {
          backup_op: string | null
          id: string | null
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          backup_op?: string | null
          id?: string | null
          website_url?: string | null
        }
        Update: {
          backup_op?: string | null
          id?: string | null
          website_url?: string | null
        }
        Relationships: []
      }
      review_reports: {
        Row: {
          by_restaurant: boolean
          created_at: string
          decided_at: string | null
          decided_by: string | null
          id: string
          note: string | null
          reason: string
          reporter_email: string | null
          reporter_id: string | null
          review_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          by_restaurant?: boolean
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          note?: string | null
          reason: string
          reporter_email?: string | null
          reporter_id?: string | null
          review_id: string
          status?: string
        }
        Update: {
          by_restaurant?: boolean
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          note?: string | null
          reason?: string
          reporter_email?: string | null
          reporter_id?: string | null
          review_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "review_reports_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "reviews"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          about_restaurant: boolean
          atmosphere_rating: number | null
          body: string | null
          created_at: string
          dishes_eaten: string[] | null
          id: string
          is_verified: boolean | null
          owner_response: string | null
          owner_response_at: string | null
          photos: string[] | null
          rating: number
          removed_reason: string | null
          restaurant_id: string
          service_rating: number | null
          status: Database["public"]["Enums"]["review_status"]
          suggested_tags: string[] | null
          tag_votes: Json | null
          title: string | null
          updated_at: string
          user_id: string
          value_rating: number | null
        }
        ComputedFields: never
        Insert: {
          about_restaurant?: boolean
          atmosphere_rating?: number | null
          body?: string | null
          created_at?: string
          dishes_eaten?: string[] | null
          id?: string
          is_verified?: boolean | null
          owner_response?: string | null
          owner_response_at?: string | null
          photos?: string[] | null
          rating: number
          removed_reason?: string | null
          restaurant_id: string
          service_rating?: number | null
          status?: Database["public"]["Enums"]["review_status"]
          suggested_tags?: string[] | null
          tag_votes?: Json | null
          title?: string | null
          updated_at?: string
          user_id: string
          value_rating?: number | null
        }
        Update: {
          about_restaurant?: boolean
          atmosphere_rating?: number | null
          body?: string | null
          created_at?: string
          dishes_eaten?: string[] | null
          id?: string
          is_verified?: boolean | null
          owner_response?: string | null
          owner_response_at?: string | null
          photos?: string[] | null
          rating?: number
          removed_reason?: string | null
          restaurant_id?: string
          service_rating?: number | null
          status?: Database["public"]["Enums"]["review_status"]
          suggested_tags?: string[] | null
          tag_votes?: Json | null
          title?: string | null
          updated_at?: string
          user_id?: string
          value_rating?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "reviews_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "reviews_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      scrape_queue: {
        Row: {
          added_dishes: number | null
          attempts: number
          created_at: string
          error: string | null
          finished_at: string | null
          id: string
          restaurant_id: string
          restaurant_name: string
          source: string | null
          started_at: string | null
          status: string
          updated_at: string
          website_url: string
        }
        ComputedFields: never
        Insert: {
          added_dishes?: number | null
          attempts?: number
          created_at?: string
          error?: string | null
          finished_at?: string | null
          id?: string
          restaurant_id: string
          restaurant_name: string
          source?: string | null
          started_at?: string | null
          status?: string
          updated_at?: string
          website_url: string
        }
        Update: {
          added_dishes?: number | null
          attempts?: number
          created_at?: string
          error?: string | null
          finished_at?: string | null
          id?: string
          restaurant_id?: string
          restaurant_name?: string
          source?: string | null
          started_at?: string | null
          status?: string
          updated_at?: string
          website_url?: string
        }
        Relationships: [
          {
            foreignKeyName: "scrape_queue_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "scrape_queue_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      search_logs: {
        Row: {
          city: string | null
          clicked_at: string | null
          clicked_restaurant_id: string | null
          created_at: string
          filters: NonNullable<Json>
          id: number
          query: string
          query_norm: string
          results_count: number | null
          session_id: string | null
          source: string
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          clicked_at?: string | null
          clicked_restaurant_id?: string | null
          created_at?: string
          filters?: NonNullable<Json>
          id?: never
          query: string
          query_norm: string
          results_count?: number | null
          session_id?: string | null
          source?: string
        }
        Update: {
          city?: string | null
          clicked_at?: string | null
          clicked_restaurant_id?: string | null
          created_at?: string
          filters?: NonNullable<Json>
          id?: never
          query?: string
          query_norm?: string
          results_count?: number | null
          session_id?: string | null
          source?: string
        }
        Relationships: []
      }
      search_synonyms: {
        Row: {
          created_at: string | null
          target: string
          term: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          target: string
          term: string
        }
        Update: {
          created_at?: string | null
          target?: string
          term?: string
        }
        Relationships: []
      }
      seo_landing_pages: {
        Row: {
          ambience: string | null
          canonical_url: string | null
          city_id: string | null
          created_at: string
          created_by: string | null
          cuisine: string | null
          dish_id: string | null
          extended_description: string | null
          faq_content: Json | null
          h1_title: string
          id: string
          intro_text: string | null
          is_active: boolean | null
          is_auto_generated: boolean | null
          keywords: string[] | null
          meta_description: string
          meta_title: string
          page_kind: string
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ambience?: string | null
          canonical_url?: string | null
          city_id?: string | null
          created_at?: string
          created_by?: string | null
          cuisine?: string | null
          dish_id?: string | null
          extended_description?: string | null
          faq_content?: Json | null
          h1_title: string
          id?: string
          intro_text?: string | null
          is_active?: boolean | null
          is_auto_generated?: boolean | null
          keywords?: string[] | null
          meta_description: string
          meta_title: string
          page_kind?: string
          slug: string
          updated_at?: string
        }
        Update: {
          ambience?: string | null
          canonical_url?: string | null
          city_id?: string | null
          created_at?: string
          created_by?: string | null
          cuisine?: string | null
          dish_id?: string | null
          extended_description?: string | null
          faq_content?: Json | null
          h1_title?: string
          id?: string
          intro_text?: string | null
          is_active?: boolean | null
          is_auto_generated?: boolean | null
          keywords?: string[] | null
          meta_description?: string
          meta_title?: string
          page_kind?: string
          slug?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "seo_landing_pages_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seo_landing_pages_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "seo_page_kandidaten"
            referencedColumns: ["city_id"]
          },
          {
            foreignKeyName: "seo_landing_pages_dish_id_fkey"
            columns: ["dish_id"]
            isOneToOne: false
            referencedRelation: "dishes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seo_landing_pages_dish_id_fkey"
            columns: ["dish_id"]
            isOneToOne: false
            referencedRelation: "seo_page_kandidaten"
            referencedColumns: ["dish_id"]
          },
        ]
      }
      seo_slug_blocklist: {
        Row: {
          reden: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          reden?: string
          slug: string
        }
        Update: {
          reden?: string
          slug?: string
        }
        Relationships: []
      }
      shared_list_restaurants: {
        Row: {
          added_by: string | null
          created_at: string
          id: string
          list_id: string
          restaurant_id: string
        }
        ComputedFields: never
        Insert: {
          added_by?: string | null
          created_at?: string
          id?: string
          list_id: string
          restaurant_id: string
        }
        Update: {
          added_by?: string | null
          created_at?: string
          id?: string
          list_id?: string
          restaurant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "shared_list_restaurants_list_id_fkey"
            columns: ["list_id"]
            isOneToOne: false
            referencedRelation: "shared_lists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shared_list_restaurants_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "shared_list_restaurants_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      shared_list_votes: {
        Row: {
          created_at: string
          id: string
          list_id: string
          restaurant_id: string
          voter_id: string | null
          voter_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          list_id: string
          restaurant_id: string
          voter_id?: string | null
          voter_name: string
        }
        Update: {
          created_at?: string
          id?: string
          list_id?: string
          restaurant_id?: string
          voter_id?: string | null
          voter_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "shared_list_votes_list_id_fkey"
            columns: ["list_id"]
            isOneToOne: false
            referencedRelation: "shared_lists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shared_list_votes_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "shared_list_votes_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      shared_lists: {
        Row: {
          created_at: string
          created_by: string | null
          expires_at: string
          id: string
          share_code: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          share_code?: string
          title?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          share_code?: string
          title?: string
        }
        Relationships: []
      }
      sponsored_products: {
        Row: {
          base_price: number
          city_id: string
          created_at: string
          default_duration_days: number
          dish_id: string
          id: string
          is_active: boolean
          max_duration_days: number
          max_slots: number
          min_duration_days: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          base_price?: number
          city_id: string
          created_at?: string
          default_duration_days?: number
          dish_id: string
          id?: string
          is_active?: boolean
          max_duration_days?: number
          max_slots?: number
          min_duration_days?: number
          updated_at?: string
        }
        Update: {
          base_price?: number
          city_id?: string
          created_at?: string
          default_duration_days?: number
          dish_id?: string
          id?: string
          is_active?: boolean
          max_duration_days?: number
          max_slots?: number
          min_duration_days?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sponsored_products_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sponsored_products_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "seo_page_kandidaten"
            referencedColumns: ["city_id"]
          },
          {
            foreignKeyName: "sponsored_products_dish_id_fkey"
            columns: ["dish_id"]
            isOneToOne: false
            referencedRelation: "dishes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sponsored_products_dish_id_fkey"
            columns: ["dish_id"]
            isOneToOne: false
            referencedRelation: "seo_page_kandidaten"
            referencedColumns: ["dish_id"]
          },
        ]
      }
      sponsored_purchases: {
        Row: {
          created_at: string
          duration_days: number
          expires_at: string
          id: string
          is_active: boolean
          price_paid: number
          product_id: string
          purchased_by: string
          restaurant_id: string
          review_request_sent_at: string | null
          starts_at: string
          stripe_payment_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_days?: number
          expires_at: string
          id?: string
          is_active?: boolean
          price_paid: number
          product_id: string
          purchased_by: string
          restaurant_id: string
          review_request_sent_at?: string | null
          starts_at?: string
          stripe_payment_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          duration_days?: number
          expires_at?: string
          id?: string
          is_active?: boolean
          price_paid?: number
          product_id?: string
          purchased_by?: string
          restaurant_id?: string
          review_request_sent_at?: string | null
          starts_at?: string
          stripe_payment_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sponsored_purchases_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "sponsored_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sponsored_purchases_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "sponsored_purchases_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      spotlight_bookings: {
        Row: {
          amount_cents: number
          body: string
          city_id: string
          created_at: string
          headline: string
          id: string
          reserved_until: string | null
          restaurant_id: string
          status: string
          stripe_session_id: string | null
          updated_at: string
          user_id: string | null
          week_start: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number
          body: string
          city_id: string
          created_at?: string
          headline: string
          id?: string
          reserved_until?: string | null
          restaurant_id: string
          status?: string
          stripe_session_id?: string | null
          updated_at?: string
          user_id?: string | null
          week_start: string
        }
        Update: {
          amount_cents?: number
          body?: string
          city_id?: string
          created_at?: string
          headline?: string
          id?: string
          reserved_until?: string | null
          restaurant_id?: string
          status?: string
          stripe_session_id?: string | null
          updated_at?: string
          user_id?: string | null
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "spotlight_bookings_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "spotlight_bookings_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "seo_page_kandidaten"
            referencedColumns: ["city_id"]
          },
          {
            foreignKeyName: "spotlight_bookings_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "spotlight_bookings_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      stage_opening_hours: {
        Row: {
          opening_hours: Json | null
          restaurant_id: string | null
        }
        ComputedFields: never
        Insert: {
          opening_hours?: Json | null
          restaurant_id?: string | null
        }
        Update: {
          opening_hours?: Json | null
          restaurant_id?: string | null
        }
        Relationships: []
      }
      stripe_customers: {
        Row: {
          created_at: string
          stripe_customer_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          stripe_customer_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          stripe_customer_id?: string
          user_id?: string
        }
        Relationships: []
      }
      stripe_processed_events: {
        Row: {
          event_id: string
          event_type: string | null
          received_at: string
        }
        ComputedFields: never
        Insert: {
          event_id: string
          event_type?: string | null
          received_at?: string
        }
        Update: {
          event_id?: string
          event_type?: string | null
          received_at?: string
        }
        Relationships: []
      }
      support_conversations: {
        Row: {
          created_at: string
          escalated: boolean
          escalated_at: string | null
          id: string
          resolved_at: string | null
          session_id: string | null
          title: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          escalated?: boolean
          escalated_at?: string | null
          id?: string
          resolved_at?: string | null
          session_id?: string | null
          title?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          escalated?: boolean
          escalated_at?: string | null
          id?: string
          resolved_at?: string | null
          session_id?: string | null
          title?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      support_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          needs_human: boolean
          role: string
        }
        ComputedFields: never
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          needs_human?: boolean
          role: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          needs_human?: boolean
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "support_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      tag_confirmations: {
        Row: {
          created_at: string
          id: string
          is_confirmed: boolean
          restaurant_id: string
          tag: string
          tag_type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_confirmed?: boolean
          restaurant_id: string
          tag: string
          tag_type?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_confirmed?: boolean
          restaurant_id?: string
          tag?: string
          tag_type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tag_confirmations_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "tag_confirmations_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      test_visit_requests: {
        Row: {
          admin_note: string | null
          created_at: string
          decided_at: string | null
          feedback: string | null
          id: string
          owner_note: string | null
          restaurant_id: string
          status: string
          updated_at: string
          user_id: string | null
          visited_on: string | null
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          created_at?: string
          decided_at?: string | null
          feedback?: string | null
          id?: string
          owner_note?: string | null
          restaurant_id: string
          status?: string
          updated_at?: string
          user_id?: string | null
          visited_on?: string | null
        }
        Update: {
          admin_note?: string | null
          created_at?: string
          decided_at?: string | null
          feedback?: string | null
          id?: string
          owner_note?: string | null
          restaurant_id?: string
          status?: string
          updated_at?: string
          user_id?: string | null
          visited_on?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "test_visit_requests_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "test_visit_requests_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      uitgelicht_dishes: {
        Row: {
          created_at: string
          dish_slug: string
          enabled: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dish_slug: string
          enabled?: boolean
          updated_at?: string
        }
        Update: {
          created_at?: string
          dish_slug?: string
          enabled?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      user_badges: {
        Row: {
          badge_level: number | null
          badge_type: string
          created_at: string
          earned_at: string | null
          id: string
          progress: number | null
          target: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          badge_level?: number | null
          badge_type: string
          created_at?: string
          earned_at?: string | null
          id?: string
          progress?: number | null
          target: number
          updated_at?: string
          user_id: string
        }
        Update: {
          badge_level?: number | null
          badge_type?: string
          created_at?: string
          earned_at?: string | null
          id?: string
          progress?: number | null
          target?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_badges_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_badges_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_claim_limits: {
        Row: {
          active_unverified_claims: number
          blocked_reason: string | null
          blocked_until: string | null
          created_at: string
          id: string
          is_blocked: boolean
          last_claim_at: string | null
          total_claims_attempted: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active_unverified_claims?: number
          blocked_reason?: string | null
          blocked_until?: string | null
          created_at?: string
          id?: string
          is_blocked?: boolean
          last_claim_at?: string | null
          total_claims_attempted?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          active_unverified_claims?: number
          blocked_reason?: string | null
          blocked_until?: string | null
          created_at?: string
          id?: string
          is_blocked?: boolean
          last_claim_at?: string | null
          total_claims_attempted?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_list_items: {
        Row: {
          added_at: string
          id: string
          list_id: string
          note: string | null
          restaurant_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          id?: string
          list_id: string
          note?: string | null
          restaurant_id: string
          sort_order?: number
        }
        Update: {
          added_at?: string
          id?: string
          list_id?: string
          note?: string | null
          restaurant_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "user_list_items_list_id_fkey"
            columns: ["list_id"]
            isOneToOne: false
            referencedRelation: "user_lists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_list_items_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "user_list_items_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      user_lists: {
        Row: {
          color: string | null
          created_at: string
          description: string | null
          emoji: string | null
          id: string
          is_public: boolean
          name: string
          sort_order: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          created_at?: string
          description?: string | null
          emoji?: string | null
          id?: string
          is_public?: boolean
          name: string
          sort_order?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          color?: string | null
          created_at?: string
          description?: string | null
          emoji?: string | null
          id?: string
          is_public?: boolean
          name?: string
          sort_order?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_perks: {
        Row: {
          created_at: string
          discount_percent: number | null
          id: string
          is_redeemed: boolean | null
          perk_code: string | null
          perk_type: string
          redeemed_at: string | null
          user_id: string
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          discount_percent?: number | null
          id?: string
          is_redeemed?: boolean | null
          perk_code?: string | null
          perk_type: string
          redeemed_at?: string | null
          user_id: string
          valid_until?: string | null
        }
        Update: {
          created_at?: string
          discount_percent?: number | null
          id?: string
          is_redeemed?: boolean | null
          perk_code?: string | null
          perk_type?: string
          redeemed_at?: string | null
          user_id?: string
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_perks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_perks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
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
      user_stats: {
        Row: {
          cities_visited: string[] | null
          created_at: string
          cuisines_tried: string[] | null
          favorite_cuisine: string | null
          favorite_price_level: number | null
          first_review_date: string | null
          id: string
          last_activity_date: string | null
          streak_days: number | null
          total_restaurants_visited: number | null
          total_reviews_written: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cities_visited?: string[] | null
          created_at?: string
          cuisines_tried?: string[] | null
          favorite_cuisine?: string | null
          favorite_price_level?: number | null
          first_review_date?: string | null
          id?: string
          last_activity_date?: string | null
          streak_days?: number | null
          total_restaurants_visited?: number | null
          total_reviews_written?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          cities_visited?: string[] | null
          created_at?: string
          cuisines_tried?: string[] | null
          favorite_cuisine?: string | null
          favorite_price_level?: number | null
          first_review_date?: string | null
          id?: string
          last_activity_date?: string | null
          streak_days?: number | null
          total_restaurants_visited?: number | null
          total_reviews_written?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_stats_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_stats_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_tag_preferences: {
        Row: {
          created_at: string
          id: string
          tag: string
          tag_type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          tag: string
          tag_type: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          tag?: string
          tag_type?: string
          user_id?: string
        }
        Relationships: []
      }
      verification_credits: {
        Row: {
          amount: number
          claim_id: string
          created_at: string
          id: string
          is_redeemed: boolean
          redeemed_at: string | null
          redeemed_on_checkout: string | null
          restaurant_id: string
          stripe_payment_intent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          claim_id: string
          created_at?: string
          id?: string
          is_redeemed?: boolean
          redeemed_at?: string | null
          redeemed_on_checkout?: string | null
          restaurant_id: string
          stripe_payment_intent?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          claim_id?: string
          created_at?: string
          id?: string
          is_redeemed?: boolean
          redeemed_at?: string | null
          redeemed_on_checkout?: string | null
          restaurant_id?: string
          stripe_payment_intent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "verification_credits_claim_id_fkey"
            columns: ["claim_id"]
            isOneToOne: false
            referencedRelation: "restaurant_claims"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "verification_credits_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "verification_credits_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      website_check_results: {
        Row: {
          actie: string | null
          actie_reden: string | null
          created_at: string
          eind_domein: string | null
          gecheckt: string | null
          http_status: string | null
          naam_gevonden: string | null
          oordeel: string | null
          opgelost_op: string | null
          reden: string | null
          restaurant_id: string
          titel: string | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          actie?: string | null
          actie_reden?: string | null
          created_at?: string
          eind_domein?: string | null
          gecheckt?: string | null
          http_status?: string | null
          naam_gevonden?: string | null
          oordeel?: string | null
          opgelost_op?: string | null
          reden?: string | null
          restaurant_id: string
          titel?: string | null
          website?: string | null
        }
        Update: {
          actie?: string | null
          actie_reden?: string | null
          created_at?: string
          eind_domein?: string | null
          gecheckt?: string | null
          http_status?: string | null
          naam_gevonden?: string | null
          oordeel?: string | null
          opgelost_op?: string | null
          reden?: string | null
          restaurant_id?: string
          titel?: string | null
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "website_check_results_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "website_check_results_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      yearly_wrapped: {
        Row: {
          cities_list: string[] | null
          cuisines_list: string[] | null
          foodie_personality: string | null
          generated_at: string
          id: string
          top_cuisine: string | null
          top_dish: string | null
          top_restaurant_id: string | null
          total_cuisines: number | null
          total_photos: number | null
          total_restaurants: number | null
          total_reviews: number | null
          user_id: string
          year: number
        }
        ComputedFields: never
        Insert: {
          cities_list?: string[] | null
          cuisines_list?: string[] | null
          foodie_personality?: string | null
          generated_at?: string
          id?: string
          top_cuisine?: string | null
          top_dish?: string | null
          top_restaurant_id?: string | null
          total_cuisines?: number | null
          total_photos?: number | null
          total_restaurants?: number | null
          total_reviews?: number | null
          user_id: string
          year: number
        }
        Update: {
          cities_list?: string[] | null
          cuisines_list?: string[] | null
          foodie_personality?: string | null
          generated_at?: string
          id?: string
          top_cuisine?: string | null
          top_dish?: string | null
          top_restaurant_id?: string | null
          total_cuisines?: number | null
          total_photos?: number | null
          total_restaurants?: number | null
          total_reviews?: number | null
          user_id?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "yearly_wrapped_top_restaurant_id_fkey"
            columns: ["top_restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "yearly_wrapped_top_restaurant_id_fkey"
            columns: ["top_restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "yearly_wrapped_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "yearly_wrapped_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      featured_subscriptions_public: {
        Row: {
          consecutive_months: number | null
          created_at: string | null
          expires_at: string | null
          extra_ambiances: string[] | null
          id: string | null
          included_ambiance: string | null
          monthly_price: number | null
          restaurant_id: string | null
          slot_id: string | null
          starts_at: string | null
          status:
            | Database["public"]["Enums"]["featured_subscription_status"]
            | null
          total_clicks: number | null
          total_views: number | null
        }
        ComputedFields: never
        Insert: {
          consecutive_months?: number | null
          created_at?: string | null
          expires_at?: string | null
          extra_ambiances?: string[] | null
          id?: string | null
          included_ambiance?: string | null
          monthly_price?: number | null
          restaurant_id?: string | null
          slot_id?: string | null
          starts_at?: string | null
          status?:
            | Database["public"]["Enums"]["featured_subscription_status"]
            | null
          total_clicks?: number | null
          total_views?: number | null
        }
        Update: {
          consecutive_months?: number | null
          created_at?: string | null
          expires_at?: string | null
          extra_ambiances?: string[] | null
          id?: string | null
          included_ambiance?: string | null
          monthly_price?: number | null
          restaurant_id?: string | null
          slot_id?: string | null
          starts_at?: string | null
          status?:
            | Database["public"]["Enums"]["featured_subscription_status"]
            | null
          total_clicks?: number | null
          total_views?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "featured_subscriptions_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "featured_subscriptions_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "featured_subscriptions_slot_id_fkey"
            columns: ["slot_id"]
            isOneToOne: false
            referencedRelation: "featured_slots"
            referencedColumns: ["id"]
          },
        ]
      }
      outreach_targets: {
        Row: {
          address: string | null
          afgemeld_op: string | null
          claim_status: string | null
          contact_status: string | null
          email: string | null
          email_bron: string | null
          email_kwaliteit: string | null
          facebook: string | null
          goedgekeurde_gerechten: number | null
          hidden_at: string | null
          instagram: string | null
          is_active: boolean | null
          kvk: string | null
          laatst_gemaild_op: string | null
          mail_golf: number | null
          mail_status: string | null
          menu_minimum: number | null
          name: string | null
          phone: string | null
          rechtsvorm: string | null
          restaurant_id: string | null
          segment: string | null
          slug: string | null
          stad: string | null
          telefoon_site: string | null
          verborgen_reden: string | null
          website_url: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      public_profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string | null
          helpful_votes: number | null
          id: string | null
          name: string | null
          reviewer_level: string | null
          total_reviews: number | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string | null
          helpful_votes?: number | null
          id?: string | null
          name?: string | null
          reviewer_level?: string | null
          total_reviews?: number | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string | null
          helpful_votes?: number | null
          id?: string | null
          name?: string | null
          reviewer_level?: string | null
          total_reviews?: number | null
        }
        Relationships: []
      }
      restaurant_dish_scores: {
        Row: {
          dish_id: string | null
          dish_name: string | null
          restaurant_id: string | null
          review_count: number | null
          simple_rating: number | null
          weighted_rating: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "restaurant_dishes_dish_id_fkey"
            columns: ["dish_id"]
            isOneToOne: false
            referencedRelation: "dishes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "restaurant_dishes_dish_id_fkey"
            columns: ["dish_id"]
            isOneToOne: false
            referencedRelation: "seo_page_kandidaten"
            referencedColumns: ["dish_id"]
          },
          {
            foreignKeyName: "restaurant_dishes_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "restaurant_dishes_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_tag_scores: {
        Row: {
          confidence_score: number | null
          confirmations: number | null
          disputes: number | null
          restaurant_id: string | null
          tag: string | null
          tag_type: string | null
          total_votes: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "tag_confirmations_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "tag_confirmations_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      seo_page_kandidaten: {
        Row: {
          city_id: string | null
          dish_id: string | null
          gerecht: string | null
          gerecht_naam: string | null
          n: number | null
          stad_naam: string | null
          stad_slug: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      sponsored_purchases_public: {
        Row: {
          created_at: string | null
          expires_at: string | null
          id: string | null
          is_active: boolean | null
          product_id: string | null
          restaurant_id: string | null
          starts_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          expires_at?: string | null
          id?: string | null
          is_active?: boolean | null
          product_id?: string | null
          restaurant_id?: string | null
          starts_at?: string | null
        }
        Update: {
          created_at?: string | null
          expires_at?: string | null
          id?: string | null
          is_active?: boolean | null
          product_id?: string | null
          restaurant_id?: string | null
          starts_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sponsored_purchases_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "sponsored_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sponsored_purchases_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["restaurant_id"]
          },
          {
            foreignKeyName: "sponsored_purchases_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      accept_team_invites: { Args: Record<PropertyKey, never>; Returns: number }
      admin_apply_restaurant_categorization: {
        Args: { _data: Json }
        Returns: number
      }
      admin_claim_followup: {
        Args: Record<PropertyKey, never>
        Returns: {
          claim_loopt: boolean
          claim_status: string
          eerste_mail_op: string
          email: string
          gereageerd_op: string
          golf_mails: number
          herinneringen: number
          laatst_gemaild_op: string
          mail_status: string
          name: string
          opvolg_status: string
          reactie_categorie: string
          restaurant_id: string
          segment: string
          slug: string
          stad: string
          views_30d: number
          views_sinds_mail: number
          views_totaal: number
          volgende_herinnering_op: string
        }[]
      }
      admin_digest: {
        Args: Record<PropertyKey, never>
        Returns: {
          key: string
          label: string
          new_24h: number
          oldest_at: string
          open_count: number
          section: string
        }[]
      }
      admin_hidden_for_menu_count: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      admin_queue_snapshot: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_remove_restaurant_on_request: {
        Args: { p_request_id: string; p_restaurant_id?: string }
        Returns: string
      }
      admin_set_restaurant_owner_pro: {
        Args: { p_enabled: boolean; p_restaurant_id: string }
        Returns: string
      }
      admin_set_restaurants_hidden: {
        Args: { p_hidden: boolean; p_ids: string[]; p_reden?: string }
        Returns: number
      }
      ambience_labels: { Args: { p_ambience: string }; Returns: string[] }
      apply_dish_synonym_cleanup: { Args: { p_rows: Json }; Returns: number }
      apply_pending_edit: {
        Args: { p_decision: string; p_id: string; p_note?: string }
        Returns: undefined
      }
      audit_and_fix_dish_classifications: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      auto_enrich_dish_dietary_labels: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      calculate_featured_market_price: {
        Args: { p_city_id: string; p_cuisine: string }
        Returns: Json
      }
      calculate_reviewer_level: {
        Args: { helpful_count: number; review_count: number }
        Returns: string
      }
      calculate_sponsored_price: {
        Args: { p_city_id: string; p_dish_id: string; p_duration_days?: number }
        Returns: number
      }
      can_create_claim: { Args: { _user_id: string }; Returns: boolean }
      can_manage_reservation_integration: {
        Args: { p_restaurant_id: string }
        Returns: boolean
      }
      check_and_log_rate_limit: {
        Args: {
          p_function: string
          p_identifier: string
          p_max: number
          p_window_seconds: number
        }
        Returns: Json
      }
      city_dish_overview: {
        Args: { p_city_id: string; p_limit?: number }
        Returns: {
          canon: string
          dish_id: string
          dish_name: string
          dish_slug: string
          restaurant_count: number
        }[]
      }
      city_landing_pages: {
        Args: { p_city: string }
        Returns: {
          page_kind: string
          page_slug: string
          restaurant_count: number
          subject: string
        }[]
      }
      city_spotlight: {
        Args: { p_city: string }
        Returns: {
          body: string
          headline: string
          restaurant_id: string
        }[]
      }
      city_tested_restaurants: {
        Args: { p_city: string }
        Returns: {
          collection_slug: string
          collection_title: string
          reason: string
          restaurant_id: string
          tested_at: string
        }[]
      }
      city_toppleks: {
        Args: { p_city: string }
        Returns: {
          page_kind: string
          page_slug: string
          restaurant_count: number
          restaurant_id: string
          subject: string
        }[]
      }
      claim_bundle_collection_place: {
        Args: { p_page_slug: string; p_restaurant: string }
        Returns: string
      }
      claimable_restaurant: {
        Args: { p_slug: string }
        Returns: {
          id: string
          is_active: boolean
          menu_count: number
          menu_minimum: number
          name: string
          slug: string
        }[]
      }
      clean_reservation_config: { Args: { p_config: Json }; Returns: Json }
      cleanup_discovery_duplicates: { Args: { p_rules?: Json }; Returns: Json }
      cleanup_rate_limit_log: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      clear_expired_verification_codes: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      clear_signature_dish: {
        Args: { _restaurant_id: string }
        Returns: undefined
      }
      collectie_daily: {
        Args: Record<PropertyKey, never>
        Returns: {
          action: string
          bid_id: string
          price_cents: number
          restaurant_id: string
          slot_id: string
          stripe_subscription_id: string
          user_id: string
        }[]
      }
      collectie_page_status: {
        Args: { p_page_slug: string; p_restaurant: string }
        Returns: Json
      }
      collectie_settle: {
        Args: Record<PropertyKey, never>
        Returns: {
          action: string
          bid_id: string
          price_cents: number
          restaurant_id: string
          slot_id: string
          stripe_subscription_id: string
          user_id: string
        }[]
      }
      collection_bundle_allowance: {
        Args: { p_restaurant: string }
        Returns: {
          allowed: number
          used: number
        }[]
      }
      collection_candidates: {
        Args: { p_collection: string; p_restaurant?: string }
        Returns: {
          active_owner: boolean
          city_id: string
          dish_name: string
          dish_price: number
          dish_priced: boolean
          eligible: boolean
          has_photo: boolean
          hours_known: boolean
          kind: string
          matching_dishes: number
          matching_mains: number
          priced_dishes: number
          restaurant_id: string
          restaurant_reviews: number
          review_avg: number
          review_count: number
          score: number
        }[]
      }
      collection_cities: {
        Args: { p_slug: string }
        Returns: {
          city_name: string
          city_slug: string
          restaurants: number
        }[]
      }
      collection_founding_price: {
        Args: { p_page_slug: string }
        Returns: number
      }
      collection_list: {
        Args: { p_city_slug?: string; p_limit?: number; p_slug: string }
        Returns: {
          address: string
          ambience_tags: string[]
          city_name: string
          city_slug: string
          cuisines: string[]
          dish_name: string
          dish_price: number
          images: string[]
          is_pick: boolean
          name: string
          pick_reason: string
          price_level: number
          restaurant_id: string
          review_avg: number
          review_count: number
          slug: string
          total: number
        }[]
      }
      collection_page: {
        Args: { p_page_slug: string }
        Returns: {
          city_id: string
          city_name: string
          collection_id: string
          collection_slug: string
          is_national: boolean
          title: string
        }[]
      }
      collection_page_eligible: {
        Args: { p_page_slug: string }
        Returns: boolean
      }
      collection_page_member: {
        Args: { p_page_slug: string; p_restaurant: string }
        Returns: boolean
      }
      collection_page_slug: {
        Args: { p_city_slug: string; p_collection_slug: string }
        Returns: string
      }
      collection_paid_placements: {
        Args: { p_city_slug?: string; p_collection_slug: string }
        Returns: {
          address: string
          city_name: string
          dish_name: string
          dish_price: number
          images: string[]
          name: string
          restaurant_id: string
          review_avg: number
          review_count: number
          slug: string
        }[]
      }
      collection_place_offers: {
        Args: { p_restaurant: string }
        Returns: {
          can_buy: boolean
          city_name: string
          collection_slug: string
          for_sale: boolean
          founding_price_cents: number
          holds_place: boolean
          is_national: boolean
          list_price_cents: number
          page_slug: string
          places_left: number
          title: string
        }[]
      }
      collection_review_minimum: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      collection_review_part: {
        Args: { p_avg: number; p_n: number }
        Returns: number
      }
      collection_reviews_enforced: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      confirm_reservation_integration: {
        Args: { p_provider: string; p_restaurant_id: string }
        Returns: {
          config: NonNullable<Json>
          created_at: string
          enabled: boolean
          external_restaurant_id: string
          id: string
          last_error_at: string | null
          last_error_code: string | null
          last_synced_at: string | null
          method: string
          provider: string
          restaurant_id: string
          status: string
          updated_at: string
          verified_at: string | null
          verified_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "restaurant_integrations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      core_landing_dish_slugs: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      create_biweekly_newsletter_draft: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      deduplicate_dishes: { Args: Record<PropertyKey, never>; Returns: Json }
      deduplicate_restaurant_dishes: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      delete_restaurant_event: {
        Args: { p_event_id: string }
        Returns: undefined
      }
      disconnect_reservation_integration: {
        Args: { p_provider: string; p_restaurant_id: string }
        Returns: boolean
      }
      dl_norm: { Args: { t: string }; Returns: string }
      ensure_core_landing_pages: {
        Args: { p_min_restaurants?: number }
        Returns: number
      }
      food_match_create: {
        Args: { p_city_id: string; p_host_name: string }
        Returns: string
      }
      food_match_get: { Args: { p_code: string }; Returns: Json }
      food_match_submit: {
        Args: {
          p_ambiences: string[]
          p_code: string
          p_dishes: string[]
          p_name: string
          p_token: string
        }
        Returns: undefined
      }
      founding_partner_live: { Args: { p_status: string }; Returns: boolean }
      founding_partners_for_page: {
        Args: { p_page_slug: string }
        Returns: {
          restaurant_id: string
        }[]
      }
      founding_places_left: { Args: { p_page_slug: string }; Returns: number }
      generate_amsterdam_grid: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      generate_city_grid: {
        Args: {
          _center_lat: number
          _center_lng: number
          _city_id: string
          _city_name: string
          _cols: number
          _radius_meters?: number
          _rows: number
          _spacing_km?: number
        }
        Returns: number
      }
      get_available_slots: { Args: { p_product_id: string }; Returns: number }
      get_empty_restaurant_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      get_featured_active_count: {
        Args: { p_slot_id: string }
        Returns: number
      }
      get_guest_cohorts: {
        Args: { p_restaurant_id: string; p_weeks?: number }
        Returns: {
          new_visitors: number
          returning_visitors: number
          week_start: string
        }[]
      }
      get_owner_attribution: {
        Args: { p_days?: number; p_restaurant_id: string }
        Returns: {
          channel: string
          clicks: number
          conversions: number
          views: number
        }[]
      }
      get_owner_funnel: {
        Args: { p_days?: number; p_restaurant_id: string }
        Returns: {
          clicks: number
          conversions: number
          views: number
        }[]
      }
      get_owner_funnel_anomalies: {
        Args: { p_restaurant_id: string }
        Returns: {
          current_value: number
          delta_pct: number
          metric: string
          previous_value: number
          severity: string
        }[]
      }
      get_owner_historical_benchmark: {
        Args: { p_days?: number; p_restaurant_id: string }
        Returns: {
          current_clicks: number
          current_conversions: number
          current_views: number
          previous_clicks: number
          previous_conversions: number
          previous_views: number
        }[]
      }
      get_search_term_heatmap: {
        Args: { p_days?: number; p_limit?: number; p_restaurant_id: string }
        Returns: {
          hits: number
          search_term: string
        }[]
      }
      get_trending_dishes: {
        Args: { dish_limit?: number }
        Returns: {
          id: string
          name: string
          restaurant_count: number
          search_count: number
          seasonal_tags: string[]
          slug: string
        }[]
      }
      get_user_role: {
        Args: { _user_id: string }
        Returns: Database["public"]["Enums"]["app_role"]
      }
      get_waitlist_position: {
        Args: { p_restaurant_id: string; p_slot_id: string }
        Returns: number
      }
      grant_simulation_credits: {
        Args: {
          p_quantity: number
          p_restaurant: string
          p_session: string
          p_user: string
        }
        Returns: boolean
      }
      guard_email_confirmed: { Args: { _uid: string }; Returns: boolean }
      guard_is_restricted: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      guard_is_restricted_mod: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      has_owner_access: {
        Args: { _restaurant_id: string; _user_id: string }
        Returns: boolean
      }
      has_restaurant_access: {
        Args: {
          _min_role?: Database["public"]["Enums"]["manager_role"]
          _restaurant_id: string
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
      hidden_for_menu: { Args: { p_restaurant_id: string }; Returns: boolean }
      homepage_cities: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          name: string
          pages: number
          slug: string
        }[]
      }
      is_in_cooling_off: {
        Args: { p_restaurant_id: string; p_slot_id: string }
        Returns: boolean
      }
      is_moderator_or_admin: { Args: { _user_id: string }; Returns: boolean }
      is_owner_pro: { Args: { _user_id: string }; Returns: boolean }
      is_primary_owner: {
        Args: { _restaurant_id: string; _user_id: string }
        Returns: boolean
      }
      is_restaurant_insider: {
        Args: { _restaurant_id: string; _user_id: string }
        Returns: boolean
      }
      is_team_member: {
        Args: { _restaurant_id: string; _user_id: string }
        Returns: boolean
      }
      is_verified_owner: {
        Args: { _restaurant_id: string; _user_id: string }
        Returns: boolean
      }
      landing_page_restaurant_count: {
        Args: { p_page_slug: string }
        Returns: number
      }
      log_search: {
        Args: {
          p_city?: string
          p_filters?: Json
          p_query: string
          p_results_count?: number
          p_session_id?: string
          p_source?: string
        }
        Returns: number
      }
      log_search_click: {
        Args: {
          p_log_id: number
          p_restaurant_id: string
          p_session_id: string
        }
        Returns: undefined
      }
      menu_dish_count: { Args: { p_restaurant_id: string }; Returns: number }
      moderate_review: {
        Args: { p_reason?: string; p_remove: boolean; p_review_id: string }
        Returns: Json
      }
      my_test_visits: {
        Args: { p_restaurant: string }
        Returns: {
          created_at: string
          decided_at: string
          feedback: string
          id: string
          status: string
          visited_on: string
        }[]
      }
      national_uitgelicht: {
        Args: { p_limit?: number }
        Returns: {
          city_id: string
          city_name: string
          page_slug: string
          restaurant_id: string
        }[]
      }
      nearest_city: {
        Args: { p_lat: number; p_lng: number }
        Returns: {
          id: string
          name: string
          slug: string
        }[]
      }
      newsletter_city_editions: {
        Args: { p_city: string }
        Returns: {
          edition_date: string
          places_left: number
          price_cents: number
          readers: number
        }[]
      }
      newsletter_city_price_cents: { Args: { p_city: string }; Returns: number }
      newsletter_city_readers: { Args: { p_city: string }; Returns: number }
      newsletter_city_taken: {
        Args: { p_city: string; p_date: string }
        Returns: number
      }
      opening_hours_known: { Args: { p_hours: Json }; Returns: boolean }
      outreach_unsubscribe: { Args: { p_token: string }; Returns: string }
      overture_scrape_queue: {
        Args: { p_limit?: number }
        Returns: {
          id: string
          name: string
          website_url: string
        }[]
      }
      owner_analytics_allowed: {
        Args: { p_restaurant_id: string }
        Returns: boolean
      }
      owner_collection_status: {
        Args: { p_restaurant: string }
        Returns: {
          city_name: string
          city_slug: string
          collection_slug: string
          dish_name: string
          dish_price: number
          dish_priced: boolean
          eligible: boolean
          has_photo: boolean
          hours_known: boolean
          in_list: number
          kind: string
          matching_dishes: number
          matching_mains: number
          position: number
          priced_dishes: number
          review_avg: number
          review_count: number
          review_minimum: number
          reviews_enforced: boolean
          title: string
        }[]
      }
      owner_daily_metrics: {
        Args: { p_days?: number; p_restaurant_id: string }
        Returns: {
          dag: string
          metric: string
          n: number
        }[]
      }
      owner_dish_daily: {
        Args: { p_days?: number; p_restaurant_id: string }
        Returns: {
          dag: string
          dish_id: string
          impressions: number
          views: number
        }[]
      }
      owner_event_stats: {
        Args: { p_from?: string; p_restaurant_id: string; p_to?: string }
        Returns: {
          event_id: string
          metric: string
          totaal: number
        }[]
      }
      owner_founding_stats: {
        Args: { p_from?: string; p_restaurant_id: string; p_to?: string }
        Returns: {
          metric: string
          page_slug: string
          totaal: number
        }[]
      }
      owner_lost_to_competitor: {
        Args: { p_days?: number; p_restaurant_id: string }
        Returns: {
          clicks: number
          name: string
          rating: number
          target_restaurant_id: string
        }[]
      }
      owner_missed_demand: {
        Args: { p_days?: number; p_limit?: number; p_restaurant_id: string }
        Returns: {
          query: string
          searches: number
        }[]
      }
      owner_paid_stats: {
        Args: { p_from?: string; p_restaurant_id: string; p_to?: string }
        Returns: {
          metric: string
          page_slug: string
          surface: string
          totaal: number
        }[]
      }
      owner_position_history: {
        Args: { p_days?: number; p_restaurant_id: string }
        Returns: {
          dag: string
          page_slug: string
          position: number
          total: number
        }[]
      }
      owner_price_benchmark: {
        Args: { p_restaurant_id: string }
        Returns: {
          city_avg: number
          dish: string
          my_price: number
          restaurants: number
        }[]
      }
      owner_pro_analytics_allowed: {
        Args: { p_restaurant_id: string }
        Returns: boolean
      }
      owner_search_hours: {
        Args: { p_days?: number; p_restaurant_id: string }
        Returns: {
          hour: number
          searches: number
          weekday: number
        }[]
      }
      owner_simulation_quota: { Args: { p_restaurant: string }; Returns: Json }
      owner_stats_between: {
        Args: { p_from: string; p_restaurant_id: string; p_to: string }
        Returns: {
          conversions: number
          impressions: number
          views: number
        }[]
      }
      owner_term_funnel: {
        Args: { p_days?: number; p_restaurant_id: string }
        Returns: {
          conversions: number
          impressions: number
          reservations: number
          term: string
          views: number
        }[]
      }
      page_paid_placements: {
        Args: { p_page_slug: string }
        Returns: {
          is_founding: boolean
          kind: string
          restaurant_id: string
        }[]
      }
      page_restaurant_ids: {
        Args: { p_page_slug: string }
        Returns: {
          restaurant_id: string
        }[]
      }
      page_subject: {
        Args: { p_page_slug: string }
        Returns: {
          city_id: string
          city_name: string
          page_kind: string
          subject: string
        }[]
      }
      parse_search_query: {
        Args: { p_query: string }
        Returns: {
          city_id: string
          city_name: string
          term: string
        }[]
      }
      place_collectie_bid: {
        Args: {
          p_amount_cents: number
          p_page_slug: string
          p_restaurant: string
        }
        Returns: string
      }
      place_promo_bid: {
        Args: {
          p_amount_cents: number
          p_city: string
          p_dish: string
          p_product: string
          p_restaurant: string
        }
        Returns: string
      }
      place_topplek_bid: {
        Args: {
          p_amount_cents: number
          p_page_slug: string
          p_restaurant: string
        }
        Returns: string
      }
      place_uitgelicht_bid: {
        Args: {
          p_amount_cents: number
          p_page_slug: string
          p_restaurant: string
        }
        Returns: string
      }
      pp_bids: {
        Args: { p_kind: string; p_page_slug: string }
        Returns: {
          amount_cents: number
          clearing_cents: number | null
          created_at: string
          id: string
          market_id: string
          page_slug: string | null
          pay_by: string | null
          restaurant_id: string
          status: string
          updated_at: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "promo_bids"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      pp_daily: {
        Args: { p_kind: string }
        Returns: {
          action: string
          bid_id: string
          price_cents: number
          restaurant_id: string
          slot_id: string
          stripe_subscription_id: string
          user_id: string
        }[]
      }
      pp_hold: {
        Args: {
          p_founding: boolean
          p_kind: string
          p_page_slug: string
          p_restaurant: string
          p_user: string
        }
        Returns: Json
      }
      pp_list_price: {
        Args: { p_kind: string; p_page_slug: string }
        Returns: number
      }
      pp_market_id: {
        Args: { p_kind: string; p_page_slug: string }
        Returns: string
      }
      pp_on_page: {
        Args: { p_kind: string; p_page_slug: string; p_restaurant: string }
        Returns: boolean
      }
      pp_order_founding: {
        Args: { p_created: string; p_is_founding: boolean; p_package: string }
        Returns: boolean
      }
      pp_order_protected: {
        Args: {
          p_created: string
          p_is_founding: boolean
          p_kind: string
          p_package: string
          p_period_end: string
          p_plan: string
        }
        Returns: boolean
      }
      pp_packages: { Args: { p_kind: string }; Returns: string[] }
      pp_page_eligible: {
        Args: { p_kind: string; p_page_slug: string }
        Returns: boolean
      }
      pp_page_status: {
        Args: { p_kind: string; p_page_slug: string; p_restaurant: string }
        Returns: Json
      }
      pp_place_bid: {
        Args: {
          p_amount_cents: number
          p_kind: string
          p_page_slug: string
          p_restaurant: string
        }
        Returns: string
      }
      pp_protected: {
        Args: {
          p_created: string
          p_kind: string
          p_period_end: string
          p_plan: string
        }
        Returns: boolean
      }
      pp_reserve: {
        Args: { p_kind: string; p_page_slug: string; p_restaurant: string }
        Returns: Json
      }
      pp_settle: {
        Args: { p_kind: string }
        Returns: {
          action: string
          bid_id: string
          price_cents: number
          restaurant_id: string
          slot_id: string
          stripe_subscription_id: string
          user_id: string
        }[]
      }
      pp_slots: { Args: { p_kind: string }; Returns: number }
      pp_taken: {
        Args: { p_kind: string; p_page_slug: string }
        Returns: number
      }
      pp_taken_by_others: {
        Args: { p_kind: string; p_page_slug: string; p_restaurant: string }
        Returns: number
      }
      prepare_account_deletion: {
        Args: { _user_id: string }
        Returns: undefined
      }
      promo_action_mail: {
        Args: { p_bid: string; p_product: string; p_slot: string }
        Returns: {
          email: string
          label: string
          restaurant_name: string
        }[]
      }
      promo_auction_reminders: {
        Args: Record<PropertyKey, never>
        Returns: {
          auction_date: string
          email: string
          highest_bid_cents: number
          label: string
          my_cents: number
          open_bids: number
          product: string
          restaurant_name: string
          role: string
          user_id: string
        }[]
      }
      promo_base_cents: { Args: { p_product: string }; Returns: number }
      promo_can_manage: { Args: { p_restaurant: string }; Returns: boolean }
      promo_daily: {
        Args: Record<PropertyKey, never>
        Returns: {
          action: string
          bid_id: string
          price_cents: number
          restaurant_id: string
          slot_id: string
          stripe_subscription_id: string
          user_id: string
        }[]
      }
      promo_demand: {
        Args: { p_city: string; p_dish: string }
        Returns: {
          searches_per_month: number
          suppliers: number
        }[]
      }
      promo_dish_on_menu: {
        Args: { p_dish: string; p_restaurant: string }
        Returns: boolean
      }
      promo_fill_free_slots: {
        Args: { p_market: string }
        Returns: {
          bid_id: string
          clearing_cents: number
          restaurant_id: string
          user_id: string
        }[]
      }
      promo_item_label: {
        Args: {
          p_city: string
          p_dish: string
          p_page_slug: string
          p_product: string
        }
        Returns: string
      }
      promo_list_price: {
        Args: { p_city: string; p_dish: string; p_product: string }
        Returns: number
      }
      promo_market_id: {
        Args: { p_city: string; p_dish: string; p_product: string }
        Returns: string
      }
      promo_market_status: {
        Args: {
          p_city: string
          p_dish: string
          p_product: string
          p_restaurant: string
        }
        Returns: Json
      }
      promo_quarter_end: { Args: { d: string }; Returns: string }
      promo_reserve_slot: {
        Args: {
          p_city: string
          p_dish: string
          p_product: string
          p_restaurant: string
          p_user: string
        }
        Returns: Json
      }
      promo_settle: {
        Args: Record<PropertyKey, never>
        Returns: {
          action: string
          bid_id: string
          price_cents: number
          restaurant_id: string
          slot_id: string
          stripe_subscription_id: string
          user_id: string
        }[]
      }
      promo_taken: { Args: { p_market: string }; Returns: number }
      public_launch_date: { Args: Record<PropertyKey, never>; Returns: string }
      public_package_links: {
        Args: Record<PropertyKey, never>
        Returns: {
          key: string
          url: string
        }[]
      }
      public_reservation_options: {
        Args: { p_restaurant_id: string }
        Returns: {
          external_restaurant_id: string
          lang: string
          method: string
          provider: string
          timezone: string
        }[]
      }
      publish_restaurant_menu: {
        Args: { p_restaurant_id: string }
        Returns: undefined
      }
      purge_expired_checkout_holds: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      purge_old_integration_events: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      refresh_collection_entries: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      refresh_landing_pages: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      register_push_token: {
        Args: { p_platform: string; p_token: string }
        Returns: undefined
      }
      release_bundle_event: { Args: { p_event: string }; Returns: boolean }
      report_review: {
        Args: {
          p_email?: string
          p_note?: string
          p_reason: string
          p_review_id: string
        }
        Returns: undefined
      }
      request_restaurant_optout: {
        Args: {
          p_email: string
          p_naam: string
          p_restaurant_naam: string
          p_restaurant_slug: string
          p_soort: string
          p_toelichting: string
          p_website: string
        }
        Returns: string
      }
      request_test_visit: {
        Args: { p_note?: string; p_restaurant: string }
        Returns: string
      }
      rescan_discovery_duplicates: { Args: { p_rules?: Json }; Returns: Json }
      reservation_stats_summary: {
        Args: { p_days?: number; p_restaurant_id: string }
        Returns: {
          context: string
          metric: string
          n: number
        }[]
      }
      restaurant_event_visible: {
        Args: {
          p_end_date: string
          p_event_date: string
          p_is_active: boolean
          p_recurrence: string
          p_status: string
        }
        Returns: boolean
      }
      restaurant_has_cuisine: {
        Args: { p_cuisine: string; p_cuisines: string[]; p_restaurant: string }
        Returns: boolean
      }
      restaurant_listing_signals: {
        Args: { p_ids: string[] }
        Returns: {
          food_dishes: number
          menu_updated_at: string
          owner_dishes: number
          priced_dishes: number
          restaurant_id: string
        }[]
      }
      restaurant_menu_terms: {
        Args: { p_restaurant_id: string }
        Returns: {
          term: string
        }[]
      }
      restaurant_paid_badges: {
        Args: { p_restaurant: string }
        Returns: {
          city_name: string
          is_founding: boolean
          kind: string
          page_slug: string
          subject: string
        }[]
      }
      restaurant_paid_tag: {
        Args: { p_category: string; p_restaurant: string; p_value: string }
        Returns: boolean
      }
      restaurant_positions: {
        Args: { p_slug: string }
        Returns: {
          dish_name: string
          page_slug: string
          position: number
          total: number
        }[]
      }
      restaurant_stats_summary: {
        Args: { p_days?: number; p_restaurant_id: string }
        Returns: {
          context: string
          metric: string
          totaal: number
        }[]
      }
      review_queue: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          review_id: string
        }[]
      }
      routing_sponsors: {
        Args: { p_city: string; p_dish_ids: string[] }
        Returns: {
          dish_id: string
          restaurant_id: string
        }[]
      }
      run_owner_simulation: {
        Args: {
          p_dish?: string
          p_kind: string
          p_price_level?: number
          p_restaurant: string
          p_tag?: string
        }
        Returns: Json
      }
      save_reservation_integration: {
        Args: {
          p_config?: Json
          p_external_id: string
          p_method?: string
          p_provider: string
          p_restaurant_id: string
        }
        Returns: {
          config: NonNullable<Json>
          created_at: string
          enabled: boolean
          external_restaurant_id: string
          id: string
          last_error_at: string | null
          last_error_code: string | null
          last_synced_at: string | null
          method: string
          provider: string
          restaurant_id: string
          status: string
          updated_at: string
          verified_at: string | null
          verified_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "restaurant_integrations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      save_restaurant_event: {
        Args: {
          p_date: string
          p_description: string
          p_end_time: string
          p_event_id: string
          p_event_type: string
          p_image_url: string
          p_offer: string
          p_price: number
          p_recurrence: string
          p_restaurant_id: string
          p_start_time: string
          p_title: string
          p_until: string
          p_weekdays: number[]
        }
        Returns: string
      }
      save_restaurant_parking: {
        Args: {
          p_garage_address: string
          p_garage_name: string
          p_notes: string
          p_own_parking: boolean
          p_restaurant_id: string
          p_street_parking: boolean
        }
        Returns: undefined
      }
      search_dishes_by_term: {
        Args: { search_term: string }
        Returns: {
          canonical_slug: string | null
          course: string | null
          created_at: string
          cuisine_tags: string[] | null
          dish_group: string | null
          id: string
          is_active: boolean
          is_gluten_free: boolean
          is_halal: boolean
          is_vegan: boolean
          is_vegetarian: boolean
          name: string
          name_en: string | null
          search_count: number
          seasonal_tags: string[] | null
          slug: string
          synonyms: string[] | null
          updated_at: string
          vertaling_nl: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "dishes"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      search_log_report: {
        Args: { p_days?: number; p_only_zero?: boolean }
        Returns: {
          gem_resultaten: number
          klikken: number
          laatst: string
          sessies: number
          steden: string
          zoekopdrachten: number
          zoekterm: string
          zonder_resultaat: number
        }[]
      }
      search_paid_placements: {
        Args: { p_city: string; p_cuisine?: string; p_dish_ids?: string[] }
        Returns: {
          kind: string
          page_slug: string
          restaurant_id: string
        }[]
      }
      search_restaurants: {
        Args: { p_city_id?: string; p_limit?: number; p_term: string }
        Returns: {
          approved_dish_count: number
          did_you_mean: string
          match_score: number
          match_type: string
          matched_dishes: string[]
          resolved_term: string
          restaurant_id: string
        }[]
      }
      search_suggest: {
        Args: { p_city_id?: string; p_limit?: number; p_query: string }
        Returns: {
          canon: string
          display_name: string
          match_type: string
          restaurant_count: number
        }[]
      }
      set_free_restaurant_tag: {
        Args: { p_category: string; p_restaurant_id: string; p_value: string }
        Returns: string[]
      }
      set_reservation_integration_enabled: {
        Args: {
          p_enabled: boolean
          p_provider: string
          p_restaurant_id: string
        }
        Returns: {
          config: NonNullable<Json>
          created_at: string
          enabled: boolean
          external_restaurant_id: string
          id: string
          last_error_at: string | null
          last_error_code: string | null
          last_synced_at: string | null
          method: string
          provider: string
          restaurant_id: string
          status: string
          updated_at: string
          verified_at: string | null
          verified_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "restaurant_integrations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_restaurant_contact: {
        Args: {
          p_phone: string
          p_restaurant_id: string
          p_website_url: string
        }
        Returns: Json
      }
      set_restaurant_event_active: {
        Args: { p_active: boolean; p_event_id: string }
        Returns: undefined
      }
      set_restaurant_opening_hours: {
        Args: { p_hours: Json; p_restaurant_id: string }
        Returns: Json
      }
      set_signature_dish: {
        Args: { _rd_id: string; _restaurant_id: string }
        Returns: undefined
      }
      show_limit: { Args: Record<PropertyKey, never>; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
      signature_dish_limit: {
        Args: { _restaurant_id: string }
        Returns: number
      }
      simulation_ctr: { Args: { p_position: number }; Returns: number }
      simulation_filter_has: {
        Args: { p_filter: Json; p_value: string }
        Returns: boolean
      }
      simulation_free_limit: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      simulation_search_visits: {
        Args: { p_city: string }
        Returns: {
          dag: string
          filters: Json
          query_norm: string
          visitor: string
        }[]
      }
      snapshot_restaurant_positions: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      spotlight_first_bookable_week: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      spotlight_price_cents: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      spotlight_reserve: {
        Args: {
          p_body: string
          p_headline: string
          p_restaurant: string
          p_user: string
          p_weeks: string[]
        }
        Returns: string[]
      }
      spotlight_slots: { Args: Record<PropertyKey, never>; Returns: number }
      spotlight_taken: {
        Args: { p_city: string; p_week: string }
        Returns: number
      }
      spotlight_week_start: { Args: { p_day: string }; Returns: string }
      spotlight_weeks: {
        Args: { p_city: string; p_restaurant?: string }
        Returns: {
          mine: boolean
          places_left: number
          week_start: string
        }[]
      }
      suspect_synonym_dishes: {
        Args: { p_after: string; p_limit?: number }
        Returns: {
          blocked: string[]
          candidates: string[]
          id: string
          name: string
          synonyms: string[]
        }[]
      }
      sync_owner_pro_restaurants: {
        Args: { _user_id: string }
        Returns: undefined
      }
      topplek_daily: {
        Args: Record<PropertyKey, never>
        Returns: {
          action: string
          bid_id: string
          price_cents: number
          restaurant_id: string
          slot_id: string
          stripe_subscription_id: string
          user_id: string
        }[]
      }
      topplek_page_status: {
        Args: { p_page_slug: string; p_restaurant: string }
        Returns: Json
      }
      topplek_places_left: { Args: { p_page_slug: string }; Returns: number }
      topplek_settle: {
        Args: Record<PropertyKey, never>
        Returns: {
          action: string
          bid_id: string
          price_cents: number
          restaurant_id: string
          slot_id: string
          stripe_subscription_id: string
          user_id: string
        }[]
      }
      track_event_metrics: { Args: { p_items: Json }; Returns: number }
      track_founding_metrics: { Args: { p_items: Json }; Returns: number }
      track_paid_metrics: { Args: { p_items: Json }; Returns: number }
      track_reservation_funnel: { Args: { p_items: Json }; Returns: number }
      track_restaurant_metrics: { Args: { p_items: Json }; Returns: number }
      uitgelicht_daily: {
        Args: Record<PropertyKey, never>
        Returns: {
          action: string
          bid_id: string
          price_cents: number
          restaurant_id: string
          slot_id: string
          stripe_subscription_id: string
          user_id: string
        }[]
      }
      uitgelicht_list_price: { Args: { p_page_slug: string }; Returns: number }
      uitgelicht_min_restaurants: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      uitgelicht_on_page: {
        Args: { p_page_slug: string; p_restaurant: string }
        Returns: boolean
      }
      uitgelicht_page: {
        Args: { p_page_slug: string }
        Returns: {
          city_id: string
          dish_id: string
        }[]
      }
      uitgelicht_page_eligible: {
        Args: { p_page_slug: string }
        Returns: boolean
      }
      uitgelicht_page_offers: {
        Args: { p_slug: string }
        Returns: {
          dish_name: string
          list_price_cents: number
          page_kind: string
          page_slug: string
          places_left: number
          position: number
          searches_per_month: number
          topplek_left: number
          topplek_price_cents: number
          total: number
        }[]
      }
      uitgelicht_page_status: {
        Args: { p_page_slug: string; p_restaurant: string }
        Returns: Json
      }
      uitgelicht_protected: {
        Args: { p_created: string; p_period_end: string; p_plan: string }
        Returns: boolean
      }
      uitgelicht_reserve: {
        Args: { p_page_slug: string; p_restaurant: string }
        Returns: Json
      }
      uitgelicht_settle: {
        Args: Record<PropertyKey, never>
        Returns: {
          action: string
          bid_id: string
          price_cents: number
          restaurant_id: string
          slot_id: string
          stripe_subscription_id: string
          user_id: string
        }[]
      }
      uitgelicht_taken: { Args: { p_page_slug: string }; Returns: number }
      uitgelicht_window_end: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      unsubscribe_newsletter: { Args: { p_id: string }; Returns: boolean }
      unsubscribe_restaurant_contact: {
        Args: { p_token: string }
        Returns: string
      }
      update_user_badges: { Args: { p_user_id: string }; Returns: undefined }
      verify_cron_secret: { Args: { p_secret: string }; Returns: boolean }
      visibility_menu_minimum: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      withdraw_promo_bid: { Args: { p_bid: string }; Returns: undefined }
    }
    Enums: {
      app_role: "user" | "owner" | "admin" | "moderator"
      dish_source:
        | "cuisine_rules"
        | "website_hints"
        | "user_review"
        | "admin"
        | "owner"
      dish_status:
        | "suggested"
        | "approved_by_admin"
        | "verified_by_owner"
        | "rejected"
      featured_subscription_status:
        | "active"
        | "pending_payment"
        | "cooling_off"
        | "expired"
        | "cancelled"
      manager_role: "viewer" | "editor" | "finance" | "primary_owner"
      price_level: "1" | "2" | "3" | "4"
      restaurant_claim_status:
        | "unclaimed"
        | "claimed_unverified"
        | "verified_owner"
        | "disputed"
        | "locked"
      review_status: "published" | "pending" | "flagged"
      verification_method:
        | "micro_payment"
        | "dns_txt"
        | "html_file"
        | "google_business"
        | "domain_email"
        | "manual_proof"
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
      app_role: ["user", "owner", "admin", "moderator"],
      dish_source: [
        "cuisine_rules",
        "website_hints",
        "user_review",
        "admin",
        "owner",
      ],
      dish_status: [
        "suggested",
        "approved_by_admin",
        "verified_by_owner",
        "rejected",
      ],
      featured_subscription_status: [
        "active",
        "pending_payment",
        "cooling_off",
        "expired",
        "cancelled",
      ],
      manager_role: ["viewer", "editor", "finance", "primary_owner"],
      price_level: ["1", "2", "3", "4"],
      restaurant_claim_status: [
        "unclaimed",
        "claimed_unverified",
        "verified_owner",
        "disputed",
        "locked",
      ],
      review_status: ["published", "pending", "flagged"],
      verification_method: [
        "micro_payment",
        "dns_txt",
        "html_file",
        "google_business",
        "domain_email",
        "manual_proof",
      ],
    },
  },
} as const
