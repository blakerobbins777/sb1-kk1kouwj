import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type Database = {
  public: {
    Tables: {
      user_usage: {
        Row: {
          user_id: string;
          free_prompts_remaining: number;
          total_prompts_used: number;
          is_staff_bypass: boolean;
          created_at: string;
        };
        Insert: Pick<Database['public']['Tables']['user_usage']['Row'], 'user_id'> &
          Partial<Omit<Database['public']['Tables']['user_usage']['Row'], 'user_id' | 'created_at'>>;
        Update: Partial<Pick<Database['public']['Tables']['user_usage']['Row'], 'free_prompts_remaining' | 'total_prompts_used' | 'is_staff_bypass'>>;
      };
      promo_codes: {
        Row: {
          code: string;
          type: 'bonus' | 'staff';
          is_active: boolean;
          created_at: string;
        };
        Insert: Omit<Database['public']['Tables']['promo_codes']['Row'], 'created_at'>;
        Update: Partial<Pick<Database['public']['Tables']['promo_codes']['Row'], 'is_active'>>;
      };
      redeemed_promo_codes: {
        Row: {
          id: string;
          user_id: string;
          code: string;
          redeemed_at: string;
        };
        Insert: Pick<Database['public']['Tables']['redeemed_promo_codes']['Row'], 'user_id' | 'code'>;
        Update: never;
      };
      prompts: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          original_prompt: string;
          engineered_prompt: string;
          mode: string;
          platform: string;
          is_starred: boolean;
          tags: string[];
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['prompts']['Row'], 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Database['public']['Tables']['prompts']['Insert']>;
      };
      prompt_history: {
        Row: {
          id: string;
          prompt_id: string;
          user_id: string;
          version: number;
          original_prompt: string;
          engineered_prompt: string;
          mode: string;
          platform: string;
          created_at: string;
        };
        Insert: Omit<Database['public']['Tables']['prompt_history']['Row'], 'id' | 'created_at'>;
        Update: never;
      };
    };
  };
};

export type Prompt = Database['public']['Tables']['prompts']['Row'];
export type PromptHistory = Database['public']['Tables']['prompt_history']['Row'];
export type UserUsage = Database['public']['Tables']['user_usage']['Row'];
export type PromoCode = Database['public']['Tables']['promo_codes']['Row'];
export type RedeemedPromoCode = Database['public']['Tables']['redeemed_promo_codes']['Row'];

export type PromoRedeemResult = 'success_bonus' | 'success_staff' | 'already_redeemed' | 'invalid';
