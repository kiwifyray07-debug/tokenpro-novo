-- Ensure no duplicate conversations exist for the same buyer/product/owner
WITH ranked AS (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY buyer_user_id, product_id, owner_id
      ORDER BY created_at ASC
    ) AS rn
  FROM public.chat_conversations
)
DELETE FROM public.chat_conversations c
USING ranked r
WHERE c.id = r.id
  AND r.rn > 1;

-- Replace the partial unique index with a full unique index so ON CONFLICT inference works
DROP INDEX IF EXISTS public.unique_conversation_per_buyer_product_owner;

CREATE UNIQUE INDEX IF NOT EXISTS unique_conversation_per_buyer_product_owner
  ON public.chat_conversations (buyer_user_id, product_id, owner_id);
