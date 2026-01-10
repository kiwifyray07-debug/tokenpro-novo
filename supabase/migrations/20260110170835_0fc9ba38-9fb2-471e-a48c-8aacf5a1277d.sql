-- =============================================
-- MULTI-TENANT SYSTEM
-- Each admin has their own store/space
-- =============================================

-- 1. Create stores table to hold each admin's store info
CREATE TABLE public.stores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL UNIQUE,
  name TEXT NOT NULL DEFAULT 'Minha Loja',
  slug TEXT NOT NULL UNIQUE,
  logo_url TEXT,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.stores ENABLE ROW LEVEL SECURITY;

-- Store policies
CREATE POLICY "Anyone can view stores"
ON public.stores FOR SELECT
USING (true);

CREATE POLICY "Owners can update their store"
ON public.stores FOR UPDATE
USING (auth.uid() = owner_id);

CREATE POLICY "Admins can create their store"
ON public.stores FOR INSERT
WITH CHECK (auth.uid() = owner_id AND has_role(auth.uid(), 'admin'));

-- 2. Add owner_id to products table
ALTER TABLE public.products ADD COLUMN owner_id UUID;

-- Set existing products to first admin (the original owner)
UPDATE public.products 
SET owner_id = (
  SELECT user_id FROM public.user_roles 
  WHERE role = 'admin' 
  ORDER BY created_at ASC 
  LIMIT 1
);

-- Make owner_id required for future products
ALTER TABLE public.products ALTER COLUMN owner_id SET NOT NULL;

-- 3. Add owner_id to purchases table
ALTER TABLE public.purchases ADD COLUMN owner_id UUID;

-- Set existing purchases based on product owner
UPDATE public.purchases p
SET owner_id = pr.owner_id
FROM public.products pr
WHERE p.product_id = pr.id;

-- For purchases without product_id, assign to first admin
UPDATE public.purchases
SET owner_id = (
  SELECT user_id FROM public.user_roles 
  WHERE role = 'admin' 
  ORDER BY created_at ASC 
  LIMIT 1
)
WHERE owner_id IS NULL;

-- Make owner_id required
ALTER TABLE public.purchases ALTER COLUMN owner_id SET NOT NULL;

-- 4. Add owner_id to coupons table
ALTER TABLE public.coupons ADD COLUMN owner_id UUID;

UPDATE public.coupons 
SET owner_id = (
  SELECT user_id FROM public.user_roles 
  WHERE role = 'admin' 
  ORDER BY created_at ASC 
  LIMIT 1
);

ALTER TABLE public.coupons ALTER COLUMN owner_id SET NOT NULL;

-- 5. Add owner_id to reviews table
ALTER TABLE public.reviews ADD COLUMN owner_id UUID;

UPDATE public.reviews r
SET owner_id = p.owner_id
FROM public.products p
WHERE r.product_id = p.id;

-- For orphan reviews
UPDATE public.reviews
SET owner_id = (
  SELECT user_id FROM public.user_roles 
  WHERE role = 'admin' 
  ORDER BY created_at ASC 
  LIMIT 1
)
WHERE owner_id IS NULL;

ALTER TABLE public.reviews ALTER COLUMN owner_id SET NOT NULL;

-- 6. Add owner_id to chat_conversations table
ALTER TABLE public.chat_conversations ADD COLUMN owner_id UUID;

UPDATE public.chat_conversations c
SET owner_id = p.owner_id
FROM public.products p
WHERE c.product_id = p.id;

-- For orphan conversations
UPDATE public.chat_conversations
SET owner_id = (
  SELECT user_id FROM public.user_roles 
  WHERE role = 'admin' 
  ORDER BY created_at ASC 
  LIMIT 1
)
WHERE owner_id IS NULL;

ALTER TABLE public.chat_conversations ALTER COLUMN owner_id SET NOT NULL;

-- =============================================
-- UPDATE RLS POLICIES
-- =============================================

-- Products: Drop old policies and create new ones
DROP POLICY IF EXISTS "Active products are viewable by everyone" ON public.products;
DROP POLICY IF EXISTS "Admins can view all products" ON public.products;
DROP POLICY IF EXISTS "Admins can insert products" ON public.products;
DROP POLICY IF EXISTS "Admins can update products" ON public.products;
DROP POLICY IF EXISTS "Admins can delete products" ON public.products;

CREATE POLICY "Anyone can view active products"
ON public.products FOR SELECT
USING (is_active = true);

CREATE POLICY "Owners can view all their products"
ON public.products FOR SELECT
USING (auth.uid() = owner_id);

CREATE POLICY "Owners can insert their products"
ON public.products FOR INSERT
WITH CHECK (auth.uid() = owner_id AND has_role(auth.uid(), 'admin'));

CREATE POLICY "Owners can update their products"
ON public.products FOR UPDATE
USING (auth.uid() = owner_id);

CREATE POLICY "Owners can delete their products"
ON public.products FOR DELETE
USING (auth.uid() = owner_id);

-- Purchases: Update policies
DROP POLICY IF EXISTS "Admins can view all purchases" ON public.purchases;
DROP POLICY IF EXISTS "Admins can update purchases" ON public.purchases;
DROP POLICY IF EXISTS "Admins can delete purchases" ON public.purchases;

CREATE POLICY "Owners can view their store purchases"
ON public.purchases FOR SELECT
USING (auth.uid() = owner_id);

CREATE POLICY "Owners can update their store purchases"
ON public.purchases FOR UPDATE
USING (auth.uid() = owner_id);

CREATE POLICY "Owners can delete their store purchases"
ON public.purchases FOR DELETE
USING (auth.uid() = owner_id);

-- Coupons: Update policies
DROP POLICY IF EXISTS "Admins can manage coupons" ON public.coupons;

CREATE POLICY "Owners can manage their coupons"
ON public.coupons FOR ALL
USING (auth.uid() = owner_id)
WITH CHECK (auth.uid() = owner_id);

-- Reviews: Update policies
DROP POLICY IF EXISTS "Admins can view all reviews" ON public.reviews;
DROP POLICY IF EXISTS "Admins can update reviews" ON public.reviews;
DROP POLICY IF EXISTS "Admins can delete reviews" ON public.reviews;

CREATE POLICY "Owners can view their store reviews"
ON public.reviews FOR SELECT
USING (auth.uid() = owner_id);

CREATE POLICY "Owners can update their store reviews"
ON public.reviews FOR UPDATE
USING (auth.uid() = owner_id);

CREATE POLICY "Owners can delete their store reviews"
ON public.reviews FOR DELETE
USING (auth.uid() = owner_id);

-- Chat conversations: Update policies
DROP POLICY IF EXISTS "Admins can view all conversations" ON public.chat_conversations;
DROP POLICY IF EXISTS "Admins can update conversations" ON public.chat_conversations;
DROP POLICY IF EXISTS "Admins can delete conversations" ON public.chat_conversations;

CREATE POLICY "Owners can view their store conversations"
ON public.chat_conversations FOR SELECT
USING (auth.uid() = owner_id);

CREATE POLICY "Owners can update their store conversations"
ON public.chat_conversations FOR UPDATE
USING (auth.uid() = owner_id);

CREATE POLICY "Owners can delete their store conversations"
ON public.chat_conversations FOR DELETE
USING (auth.uid() = owner_id);

-- Chat messages: Update policy to use owner from conversation
DROP POLICY IF EXISTS "Admins can delete messages" ON public.chat_messages;

CREATE POLICY "Owners can delete their store messages"
ON public.chat_messages FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM public.chat_conversations c
    WHERE c.id = chat_messages.conversation_id
    AND c.owner_id = auth.uid()
  )
);

-- =============================================
-- CREATE STORE FOR EXISTING ADMIN
-- =============================================

-- Create store for the first/existing admin
INSERT INTO public.stores (owner_id, name, slug)
SELECT 
  user_id,
  'Minha Loja',
  'loja-principal'
FROM public.user_roles
WHERE role = 'admin'
ORDER BY created_at ASC
LIMIT 1
ON CONFLICT (owner_id) DO NOTHING;

-- =============================================
-- FUNCTION TO CREATE STORE FOR NEW ADMINS
-- =============================================

CREATE OR REPLACE FUNCTION public.create_store_for_admin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.role = 'admin' THEN
    INSERT INTO public.stores (owner_id, name, slug)
    VALUES (
      NEW.user_id, 
      'Minha Loja',
      'loja-' || substr(NEW.user_id::text, 1, 8)
    )
    ON CONFLICT (owner_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

-- Trigger to auto-create store when someone becomes admin
CREATE TRIGGER on_admin_role_created
  AFTER INSERT ON public.user_roles
  FOR EACH ROW
  EXECUTE FUNCTION public.create_store_for_admin();

-- Add updated_at trigger for stores
CREATE TRIGGER update_stores_updated_at
  BEFORE UPDATE ON public.stores
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();