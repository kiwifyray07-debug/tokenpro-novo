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
      chat_conversations: {
        Row: {
          admin_user_id: string | null
          buyer_user_id: string
          created_at: string
          id: string
          last_read_by_admin_at: string | null
          owner_id: string
          product_id: string | null
          purchase_id: string | null
          status: string
          updated_at: string
        }
        Insert: {
          admin_user_id?: string | null
          buyer_user_id: string
          created_at?: string
          id?: string
          last_read_by_admin_at?: string | null
          owner_id: string
          product_id?: string | null
          purchase_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          admin_user_id?: string | null
          buyer_user_id?: string
          created_at?: string
          id?: string
          last_read_by_admin_at?: string | null
          owner_id?: string
          product_id?: string | null
          purchase_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_conversations_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_conversations_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "purchases"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          is_auto_message: boolean | null
          sender_id: string
          sender_type: string
        }
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          is_auto_message?: boolean | null
          sender_id: string
          sender_type: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          is_auto_message?: boolean | null
          sender_id?: string
          sender_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "chat_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      coupons: {
        Row: {
          code: string
          created_at: string
          discount_type: string
          discount_value: number
          expires_at: string | null
          id: string
          is_active: boolean
          max_uses: number | null
          owner_id: string
          product_id: string | null
          updated_at: string
          uses_count: number
        }
        Insert: {
          code: string
          created_at?: string
          discount_type: string
          discount_value: number
          expires_at?: string | null
          id?: string
          is_active?: boolean
          max_uses?: number | null
          owner_id: string
          product_id?: string | null
          updated_at?: string
          uses_count?: number
        }
        Update: {
          code?: string
          created_at?: string
          discount_type?: string
          discount_value?: number
          expires_at?: string | null
          id?: string
          is_active?: boolean
          max_uses?: number | null
          owner_id?: string
          product_id?: string | null
          updated_at?: string
          uses_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "coupons_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_accounts: {
        Row: {
          content: string
          created_at: string
          delivered_at: string | null
          delivered_to_purchase_id: string | null
          delivered_to_user_id: string | null
          id: string
          offer_name: string | null
          owner_id: string
          position: number
          product_id: string
          status: string
        }
        Insert: {
          content: string
          created_at?: string
          delivered_at?: string | null
          delivered_to_purchase_id?: string | null
          delivered_to_user_id?: string | null
          id?: string
          offer_name?: string | null
          owner_id: string
          position?: number
          product_id: string
          status?: string
        }
        Update: {
          content?: string
          created_at?: string
          delivered_at?: string | null
          delivered_to_purchase_id?: string | null
          delivered_to_user_id?: string | null
          id?: string
          offer_name?: string | null
          owner_id?: string
          position?: number
          product_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_accounts_delivered_to_purchase_id_fkey"
            columns: ["delivered_to_purchase_id"]
            isOneToOne: false
            referencedRelation: "purchases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_accounts_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          auto_chat_message: string | null
          badge: string | null
          badge_color: string | null
          category: string
          created_at: string
          description: string | null
          discount_percent: number | null
          display_order: number | null
          features: string[] | null
          full_description: string | null
          has_multiple_offers: boolean | null
          id: string
          image_url: string | null
          instant_delivery: boolean | null
          is_active: boolean | null
          is_sold_out: boolean | null
          name: string
          offers: Json | null
          original_price: number | null
          owner_id: string
          price: number
          sold: number
          stock: number
          updated_at: string
          video_url: string | null
        }
        Insert: {
          auto_chat_message?: string | null
          badge?: string | null
          badge_color?: string | null
          category?: string
          created_at?: string
          description?: string | null
          discount_percent?: number | null
          display_order?: number | null
          features?: string[] | null
          full_description?: string | null
          has_multiple_offers?: boolean | null
          id?: string
          image_url?: string | null
          instant_delivery?: boolean | null
          is_active?: boolean | null
          is_sold_out?: boolean | null
          name: string
          offers?: Json | null
          original_price?: number | null
          owner_id: string
          price?: number
          sold?: number
          stock?: number
          updated_at?: string
          video_url?: string | null
        }
        Update: {
          auto_chat_message?: string | null
          badge?: string | null
          badge_color?: string | null
          category?: string
          created_at?: string
          description?: string | null
          discount_percent?: number | null
          display_order?: number | null
          features?: string[] | null
          full_description?: string | null
          has_multiple_offers?: boolean | null
          id?: string
          image_url?: string | null
          instant_delivery?: boolean | null
          is_active?: boolean | null
          is_sold_out?: boolean | null
          name?: string
          offers?: Json | null
          original_price?: number | null
          owner_id?: string
          price?: number
          sold?: number
          stock?: number
          updated_at?: string
          video_url?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      purchases: {
        Row: {
          created_at: string
          id: string
          offer_name: string | null
          owner_id: string
          payment_id: string | null
          payment_status: string
          product_id: string | null
          product_image: string | null
          product_name: string
          quantity: number
          total_price: number
          unit_price: number
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          offer_name?: string | null
          owner_id: string
          payment_id?: string | null
          payment_status?: string
          product_id?: string | null
          product_image?: string | null
          product_name: string
          quantity?: number
          total_price: number
          unit_price: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          offer_name?: string | null
          owner_id?: string
          payment_id?: string | null
          payment_status?: string
          product_id?: string | null
          product_image?: string | null
          product_name?: string
          quantity?: number
          total_price?: number
          unit_price?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchases_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          comment: string | null
          created_at: string
          id: string
          owner_id: string
          product_id: string
          rating: number
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          comment?: string | null
          created_at?: string
          id?: string
          owner_id: string
          product_id: string
          rating: number
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          id?: string
          owner_id?: string
          product_id?: string
          rating?: number
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      stores: {
        Row: {
          created_at: string
          description: string | null
          id: string
          logo_url: string | null
          name: string
          owner_id: string
          slug: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          logo_url?: string | null
          name?: string
          owner_id: string
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          logo_url?: string | null
          name?: string
          owner_id?: string
          slug?: string
          updated_at?: string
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
      reviews_public: {
        Row: {
          comment: string | null
          created_at: string | null
          id: string | null
          owner_id: string | null
          product_id: string | null
          rating: number | null
          status: string | null
        }
        Insert: {
          comment?: string | null
          created_at?: string | null
          id?: string | null
          owner_id?: string | null
          product_id?: string | null
          rating?: number | null
          status?: string | null
        }
        Update: {
          comment?: string | null
          created_at?: string | null
          id?: string | null
          owner_id?: string | null
          product_id?: string | null
          rating?: number | null
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      stores_public: {
        Row: {
          created_at: string | null
          description: string | null
          id: string | null
          logo_url: string | null
          name: string | null
          slug: string | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string | null
          logo_url?: string | null
          name?: string | null
          slug?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string | null
          logo_url?: string | null
          name?: string | null
          slug?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      get_buyer_info: {
        Args: { p_owner_id: string; p_user_id: string }
        Returns: {
          avatar_url: string
          full_name: string
          user_id: string
        }[]
      }
      get_product_reviews: {
        Args: { p_product_id: string }
        Returns: {
          comment: string
          created_at: string
          id: string
          product_id: string
          rating: number
          user_avatar_url: string
          user_full_name: string
        }[]
      }
      get_products_by_store_slug: {
        Args: { p_slug: string }
        Returns: {
          auto_chat_message: string | null
          badge: string | null
          badge_color: string | null
          category: string
          created_at: string
          description: string | null
          discount_percent: number | null
          display_order: number | null
          features: string[] | null
          full_description: string | null
          has_multiple_offers: boolean | null
          id: string
          image_url: string | null
          instant_delivery: boolean | null
          is_active: boolean | null
          is_sold_out: boolean | null
          name: string
          offers: Json | null
          original_price: number | null
          owner_id: string
          price: number
          sold: number
          stock: number
          updated_at: string
          video_url: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "products"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_public_reviews: {
        Args: { p_product_id: string }
        Returns: {
          comment: string
          created_at: string
          id: string
          product_id: string
          rating: number
          user_avatar_url: string
          user_full_name: string
        }[]
      }
      get_store_by_slug: {
        Args: { p_slug: string }
        Returns: {
          created_at: string
          description: string
          id: string
          logo_url: string
          name: string
          slug: string
          updated_at: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      validate_coupon: {
        Args: { p_code: string; p_product_ids: string[] }
        Returns: {
          code: string
          discount_type: string
          discount_value: number
          error_message: string
          id: string
          is_valid: boolean
          product_id: string
        }[]
      }
    }
    Enums: {
      app_role: "admin" | "customer"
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
      app_role: ["admin", "customer"],
    },
  },
} as const
