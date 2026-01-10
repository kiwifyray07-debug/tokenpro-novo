-- Drop existing insert policy and recreate to include owner
DROP POLICY IF EXISTS "Users can send messages to their conversations" ON public.chat_messages;

CREATE POLICY "Users can send messages to their conversations"
ON public.chat_messages
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM chat_conversations c
    WHERE c.id = chat_messages.conversation_id
    AND (c.buyer_user_id = auth.uid() OR c.owner_id = auth.uid())
  )
);

-- Also update SELECT policy to include owner
DROP POLICY IF EXISTS "Users can view messages from their conversations" ON public.chat_messages;

CREATE POLICY "Users can view messages from their conversations"
ON public.chat_messages
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM chat_conversations c
    WHERE c.id = chat_messages.conversation_id
    AND (c.buyer_user_id = auth.uid() OR c.owner_id = auth.uid())
  )
);