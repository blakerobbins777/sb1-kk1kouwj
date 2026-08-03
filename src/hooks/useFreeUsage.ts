import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../utils/supabase';
import type { PromoRedeemResult } from '../utils/supabase';

const FREE_PROMPT_ALLOWANCE = 5;
const BONUS_PROMPTS = 10;
const ACTIVE_SUBSCRIPTION_STATUSES = ['active', 'trialing'];

export function useFreeUsage(userId: string | undefined) {
  const [freePrompts, setFreePrompts] = useState<number>(FREE_PROMPT_ALLOWANCE);
  const [totalUsed, setTotalUsed] = useState<number>(0);
  const [isStaffBypass, setIsStaffBypass] = useState<boolean>(false);
  const [isSubscribed, setIsSubscribed] = useState<boolean>(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) {
      setLoading(false);
      return;
    }

    const fetchUsage = async () => {
      setLoading(true);

      const [usageResult, subResult] = await Promise.all([
        supabase
          .from('user_usage')
          .select('free_prompts_remaining, total_prompts_used, is_staff_bypass')
          .eq('user_id', userId)
          .maybeSingle(),
        supabase
          .from('stripe_user_subscriptions')
          .select('subscription_status')
          .maybeSingle(),
      ]);

      if (!usageResult.error) {
        if (usageResult.data) {
          setFreePrompts(usageResult.data.free_prompts_remaining);
          setTotalUsed(usageResult.data.total_prompts_used);
          setIsStaffBypass(usageResult.data.is_staff_bypass);
        } else {
          const { error: insertError } = await supabase
            .from('user_usage')
            .insert({
              user_id: userId,
              free_prompts_remaining: FREE_PROMPT_ALLOWANCE,
              total_prompts_used: 0,
              is_staff_bypass: false,
            });
          if (!insertError) {
            setFreePrompts(FREE_PROMPT_ALLOWANCE);
            setTotalUsed(0);
            setIsStaffBypass(false);
          }
        }
      }

      if (!subResult.error && subResult.data) {
        setIsSubscribed(ACTIVE_SUBSCRIPTION_STATUSES.includes(subResult.data.subscription_status));
      }

      setLoading(false);
    };

    fetchUsage();
  }, [userId]);

  const useOnePrompt = useCallback(async (): Promise<boolean> => {
    if (!userId) return false;
    if (isSubscribed || isStaffBypass) return true;
    if (freePrompts <= 0) return false;

    const nextRemaining = Math.max(0, freePrompts - 1);
    const nextTotal = totalUsed + 1;

    setFreePrompts(nextRemaining);
    setTotalUsed(nextTotal);

    const { error } = await supabase
      .from('user_usage')
      .update({
        free_prompts_remaining: nextRemaining,
        total_prompts_used: nextTotal,
      })
      .eq('user_id', userId);

    if (error) {
      setFreePrompts(freePrompts);
      setTotalUsed(totalUsed);
      return false;
    }
    return true;
  }, [userId, freePrompts, totalUsed, isSubscribed, isStaffBypass]);

  const redeemPromoCode = useCallback(async (code: string): Promise<PromoRedeemResult> => {
    if (!userId) return 'invalid';

    const normalizedCode = code.trim().toUpperCase();

    const { data: promoData, error: promoError } = await supabase
      .from('promo_codes')
      .select('code, type')
      .eq('code', normalizedCode)
      .eq('is_active', true)
      .maybeSingle();

    if (promoError || !promoData) return 'invalid';

    const { data: existingRedemption } = await supabase
      .from('redeemed_promo_codes')
      .select('id')
      .eq('user_id', userId)
      .eq('code', normalizedCode)
      .maybeSingle();

    if (existingRedemption) return 'already_redeemed';

    const { error: insertError } = await supabase
      .from('redeemed_promo_codes')
      .insert({ user_id: userId, code: normalizedCode });

    if (insertError) return 'invalid';

    if (promoData.type === 'bonus') {
      const newRemaining = freePrompts + BONUS_PROMPTS;
      const { error: updateError } = await supabase
        .from('user_usage')
        .update({ free_prompts_remaining: newRemaining })
        .eq('user_id', userId);

      if (updateError) return 'invalid';
      setFreePrompts(newRemaining);
      return 'success_bonus';
    }

    if (promoData.type === 'staff') {
      const { error: updateError } = await supabase
        .from('user_usage')
        .update({ is_staff_bypass: true })
        .eq('user_id', userId);

      if (updateError) return 'invalid';
      setIsStaffBypass(true);
      return 'success_staff';
    }

    return 'invalid';
  }, [userId, freePrompts]);

  return { freePrompts, totalUsed, isStaffBypass, isSubscribed, loading, useOnePrompt, redeemPromoCode };
}
