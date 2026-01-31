-- Drop the existing foreign key constraint and recreate with ON DELETE CASCADE
ALTER TABLE public.chat_conversations 
DROP CONSTRAINT IF EXISTS chat_conversations_purchase_id_fkey;

ALTER TABLE public.chat_conversations 
ADD CONSTRAINT chat_conversations_purchase_id_fkey 
FOREIGN KEY (purchase_id) 
REFERENCES public.purchases(id) 
ON DELETE CASCADE;