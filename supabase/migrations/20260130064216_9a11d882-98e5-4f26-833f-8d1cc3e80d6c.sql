-- Add offer_name column to purchases table to track which offer was purchased
ALTER TABLE public.purchases 
ADD COLUMN offer_name TEXT DEFAULT NULL;