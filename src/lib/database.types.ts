
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "care_logs": {
                  Row: {
                    "fish_id": string | null,"id": string,"kind": string,"logged_at": string,"note": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "fish_id"?: string | null,"id"?: string,"kind": string,"logged_at"?: string,"note"?: string | null,"user_id"?: string
                  }
                  Update: {
                    "fish_id"?: string | null,"id"?: string,"kind"?: string,"logged_at"?: string,"note"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "care_logs_fish_id_fkey"
      columns: ["fish_id"]
isOneToOne: false
      referencedRelation: "fish"
      referencedColumns: ["id"]
    }
                  ]
                },"fish": {
                  Row: {
                    "birth_date": string | null,"carries": (string)[],"color": string | null,"created_at": string,"double_tail": boolean,"fin_length": string | null,"id": string,"name": string,"notes": string | null,"pattern": string | null,"sex": string,"source": string | null,"spawn_id": string | null,"status": string,"tail_type": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "birth_date"?: string | null,"carries"?: (string)[],"color"?: string | null,"created_at"?: string,"double_tail"?: boolean,"fin_length"?: string | null,"id"?: string,"name": string,"notes"?: string | null,"pattern"?: string | null,"sex"?: string,"source"?: string | null,"spawn_id"?: string | null,"status"?: string,"tail_type"?: string | null,"user_id"?: string
                  }
                  Update: {
                    "birth_date"?: string | null,"carries"?: (string)[],"color"?: string | null,"created_at"?: string,"double_tail"?: boolean,"fin_length"?: string | null,"id"?: string,"name"?: string,"notes"?: string | null,"pattern"?: string | null,"sex"?: string,"source"?: string | null,"spawn_id"?: string | null,"status"?: string,"tail_type"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "fish_spawn_fk"
      columns: ["spawn_id"]
isOneToOne: false
      referencedRelation: "spawns"
      referencedColumns: ["id"]
    }
                  ]
                },"fish_shares": {
                  Row: {
                    "created_at": string,"fish_id": string,"token": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"fish_id": string,"token": string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"fish_id"?: string,"token"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "fish_shares_fish_id_fkey"
      columns: ["fish_id"]
isOneToOne: true
      referencedRelation: "fish"
      referencedColumns: ["id"]
    }
                  ]
                },"photos": {
                  Row: {
                    "ai_model": string | null,"ai_tags": Json | null,"created_at": string,"fish_id": string,"id": string,"reviewed": boolean,"storage_path": string,"taken_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_model"?: string | null,"ai_tags"?: Json | null,"created_at"?: string,"fish_id": string,"id"?: string,"reviewed"?: boolean,"storage_path": string,"taken_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "ai_model"?: string | null,"ai_tags"?: Json | null,"created_at"?: string,"fish_id"?: string,"id"?: string,"reviewed"?: boolean,"storage_path"?: string,"taken_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "photos_fish_id_fkey"
      columns: ["fish_id"]
isOneToOne: false
      referencedRelation: "fish"
      referencedColumns: ["id"]
    }
                  ]
                },"push_subscriptions": {
                  Row: {
                    "auth": string,"created_at": string,"endpoint": string,"id": string,"p256dh": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auth": string,"created_at"?: string,"endpoint": string,"id"?: string,"p256dh": string,"user_id"?: string
                  }
                  Update: {
                    "auth"?: string,"created_at"?: string,"endpoint"?: string,"id"?: string,"p256dh"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"reminders": {
                  Row: {
                    "done_at": string | null,"due_at": string,"id": string,"sent_at": string | null,"spawn_id": string | null,"title": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "done_at"?: string | null,"due_at": string,"id"?: string,"sent_at"?: string | null,"spawn_id"?: string | null,"title": string,"user_id"?: string
                  }
                  Update: {
                    "done_at"?: string | null,"due_at"?: string,"id"?: string,"sent_at"?: string | null,"spawn_id"?: string | null,"title"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reminders_spawn_id_fkey"
      columns: ["spawn_id"]
isOneToOne: false
      referencedRelation: "spawns"
      referencedColumns: ["id"]
    }
                  ]
                },"spawns": {
                  Row: {
                    "conditioning_on": string | null,"created_at": string,"dam_id": string,"free_swimming_on": string | null,"fry_count": number | null,"growing_out_on": string | null,"hatched_on": string | null,"id": string,"male_removed_on": string | null,"notes": string | null,"sire_id": string,"spawned_on": string | null,"status": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "conditioning_on"?: string | null,"created_at"?: string,"dam_id": string,"free_swimming_on"?: string | null,"fry_count"?: number | null,"growing_out_on"?: string | null,"hatched_on"?: string | null,"id"?: string,"male_removed_on"?: string | null,"notes"?: string | null,"sire_id": string,"spawned_on"?: string | null,"status"?: string,"user_id"?: string
                  }
                  Update: {
                    "conditioning_on"?: string | null,"created_at"?: string,"dam_id"?: string,"free_swimming_on"?: string | null,"fry_count"?: number | null,"growing_out_on"?: string | null,"hatched_on"?: string | null,"id"?: string,"male_removed_on"?: string | null,"notes"?: string | null,"sire_id"?: string,"spawned_on"?: string | null,"status"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "spawns_dam_id_fkey"
      columns: ["dam_id"]
isOneToOne: false
      referencedRelation: "fish"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "spawns_sire_id_fkey"
      columns: ["sire_id"]
isOneToOne: false
      referencedRelation: "fish"
      referencedColumns: ["id"]
    }
                  ]
                },"tanks": {
                  Row: {
                    "created_at": string,"fish_id": string | null,"id": string,"layout": NonNullable<Json>,"name": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"fish_id"?: string | null,"id"?: string,"layout": NonNullable<Json>,"name": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"fish_id"?: string | null,"id"?: string,"layout"?: NonNullable<Json>,"name"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tanks_fish_id_fkey"
      columns: ["fish_id"]
isOneToOne: false
      referencedRelation: "fish"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "is_shared_photo":
{ Args: { "object_name": string }; Returns: boolean
                           },
"shared_fish":
{ Args: { "share_token": string }; Returns: Json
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

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
