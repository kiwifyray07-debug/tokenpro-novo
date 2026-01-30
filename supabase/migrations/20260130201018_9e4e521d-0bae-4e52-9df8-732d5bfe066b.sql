-- Add unique constraint to prevent duplicate conversations
-- First, delete duplicate conversations keeping only the oldest one
WITH duplicates AS (
  SELECT id, 
         ROW_NUMBER() OVER (PARTITION BY buyer_user_id, product_id, owner_id ORDER BY created_at ASC) as rn
  FROM chat_conversations
  WHERE product_id IS NOT NULL
)
DELETE FROM chat_messages 
WHERE conversation_id IN (SELECT id FROM duplicates WHERE rn > 1);

WITH duplicates AS (
  SELECT id, 
         ROW_NUMBER() OVER (PARTITION BY buyer_user_id, product_id, owner_id ORDER BY created_at ASC) as rn
  FROM chat_conversations
  WHERE product_id IS NOT NULL
)
DELETE FROM chat_conversations 
WHERE id IN (SELECT id FROM duplicates WHERE rn > 1);

-- Create unique constraint to prevent future duplicates
CREATE UNIQUE INDEX IF NOT EXISTS unique_conversation_per_buyer_product_owner 
ON chat_conversations (buyer_user_id, product_id, owner_id) 
WHERE product_id IS NOT NULL;