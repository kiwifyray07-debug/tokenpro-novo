-- 1. Add purchase_id column to chat_conversations
ALTER TABLE public.chat_conversations 
ADD COLUMN purchase_id uuid REFERENCES public.purchases(id);

-- 2. Drop the old unique constraint index
DROP INDEX IF EXISTS unique_conversation_per_buyer_product_owner;

-- 3. Create new unique index based on purchase_id
CREATE UNIQUE INDEX unique_conversation_per_purchase 
ON public.chat_conversations (purchase_id) 
WHERE purchase_id IS NOT NULL;

-- 4. Try to associate existing conversations with their purchases (best effort)
UPDATE public.chat_conversations cc
SET purchase_id = (
  SELECT p.id 
  FROM public.purchases p 
  WHERE p.user_id = cc.buyer_user_id 
    AND p.product_id = cc.product_id 
    AND p.owner_id = cc.owner_id
    AND p.payment_status = 'approved'
  ORDER BY p.created_at DESC
  LIMIT 1
)
WHERE cc.purchase_id IS NULL;