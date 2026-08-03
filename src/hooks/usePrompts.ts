import { useState, useEffect, useCallback } from 'react';
import { supabase, type Prompt, type PromptHistory } from '../utils/supabase';
import { useAuth } from '../contexts/AuthContext';

export function usePrompts() {
  const { user } = useAuth();
  const [prompts, setPrompts] = useState<Prompt[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchPrompts = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const { data, error } = await supabase
      .from('prompts')
      .select('*')
      .eq('user_id', user.id)
      .order('updated_at', { ascending: false });
    if (!error && data) setPrompts(data as Prompt[]);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    fetchPrompts();
  }, [fetchPrompts]);

  const savePrompt = async (payload: {
    title: string;
    original_prompt: string;
    engineered_prompt: string;
    mode: string;
    platform: string;
  }): Promise<{ data: Prompt | null; error: string | null }> => {
    if (!user) return { data: null, error: 'Not authenticated' };
    const { data, error } = await supabase
      .from('prompts')
      .insert({ ...payload, user_id: user.id })
      .select()
      .single();
    if (error) return { data: null, error: error.message };
    setPrompts((prev) => [data as Prompt, ...prev]);
    return { data: data as Prompt, error: null };
  };

  const updatePrompt = async (
    id: string,
    updates: Partial<Pick<Prompt, 'title' | 'original_prompt' | 'engineered_prompt' | 'mode' | 'platform' | 'is_starred' | 'tags'>>
  ): Promise<{ error: string | null }> => {
    if (!user) return { error: 'Not authenticated' };
    const { error } = await supabase
      .from('prompts')
      .update(updates)
      .eq('id', id)
      .eq('user_id', user.id);
    if (error) return { error: error.message };
    setPrompts((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...updates } : p))
    );
    return { error: null };
  };

  const deletePrompt = async (id: string): Promise<{ error: string | null }> => {
    if (!user) return { error: 'Not authenticated' };
    const { error } = await supabase
      .from('prompts')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id);
    if (error) return { error: error.message };
    setPrompts((prev) => prev.filter((p) => p.id !== id));
    return { error: null };
  };

  const toggleStar = async (id: string, current: boolean) => {
    return updatePrompt(id, { is_starred: !current });
  };

  const fetchHistory = async (promptId: string): Promise<PromptHistory[]> => {
    if (!user) return [];
    const { data } = await supabase
      .from('prompt_history')
      .select('*')
      .eq('prompt_id', promptId)
      .eq('user_id', user.id)
      .order('version', { ascending: false });
    return (data as PromptHistory[]) ?? [];
  };

  const addHistory = async (
    promptId: string,
    payload: Omit<PromptHistory, 'id' | 'prompt_id' | 'user_id' | 'created_at'>
  ): Promise<{ error: string | null }> => {
    if (!user) return { error: 'Not authenticated' };
    const { error } = await supabase.from('prompt_history').insert({
      ...payload,
      prompt_id: promptId,
      user_id: user.id,
    });
    return { error: error?.message ?? null };
  };

  return {
    prompts,
    loading,
    refetch: fetchPrompts,
    savePrompt,
    updatePrompt,
    deletePrompt,
    toggleStar,
    fetchHistory,
    addHistory,
  };
}
