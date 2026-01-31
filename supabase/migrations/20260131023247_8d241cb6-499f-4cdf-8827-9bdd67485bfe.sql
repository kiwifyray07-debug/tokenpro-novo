-- =====================================================
-- CORREÇÃO DE SEGURANÇA: Multi-tenant profiles e stores
-- =====================================================

-- 1. PROFILES: Remover política que permite admins verem TODOS os perfis
-- Em sistema multi-tenant, admin só deve ver perfis de quem comprou da sua loja
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;

-- 2. PROFILES: Criar política que permite admins verem apenas perfis de compradores da sua loja
CREATE POLICY "Owners can view their store buyers profiles" 
ON public.profiles 
FOR SELECT 
TO authenticated
USING (
  -- Usuário pode ver seu próprio perfil
  auth.uid() = user_id
  OR
  -- OU é dono de uma loja e o perfil é de alguém que comprou dessa loja
  (
    has_role(auth.uid(), 'admin') 
    AND EXISTS (
      SELECT 1 FROM public.purchases p 
      WHERE p.user_id = profiles.user_id 
      AND p.owner_id = auth.uid()
    )
  )
);

-- Remover política antiga para evitar conflito
DROP POLICY IF EXISTS "Authenticated users can view own profile" ON public.profiles;

-- 3. STORES: Criar view pública que não expõe owner_id
CREATE OR REPLACE VIEW public.stores_public
WITH (security_invoker = off)
AS
SELECT 
  id,
  name,
  slug,
  description,
  logo_url,
  created_at,
  updated_at
  -- owner_id é OMITIDO para proteger identidade do dono
FROM public.stores;

-- 4. Dar permissão para acessar a view
GRANT SELECT ON public.stores_public TO anon, authenticated;