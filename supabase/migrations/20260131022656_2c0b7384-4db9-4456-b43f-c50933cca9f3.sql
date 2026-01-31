-- =====================================================
-- CORREÇÃO DE SEGURANÇA: Remover exposição de user_id nas reviews públicas
-- =====================================================

-- 1. Remover política que expõe user_id diretamente
DROP POLICY IF EXISTS "Everyone can view approved reviews" ON public.reviews;

-- 2. Criar uma VIEW segura que não expõe user_id
-- Esta view será usada para consultas públicas de reviews
CREATE OR REPLACE VIEW public.reviews_public
WITH (security_invoker = on)
AS
SELECT 
  r.id,
  r.product_id,
  r.rating,
  r.comment,
  r.created_at,
  r.owner_id,
  r.status
  -- user_id é OMITIDO intencionalmente para proteger a identidade dos compradores
FROM public.reviews r
WHERE r.status = 'approved';

-- 3. Permitir SELECT público na view (sem expor user_id)
-- A view automaticamente herda as permissões da tabela base quando security_invoker = on
-- Mas precisamos garantir acesso anônimo à view

-- 4. Garantir que a tabela base bloqueia acesso direto para leitura pública
-- As políticas existentes já limitam:
-- - "Users can view own reviews" - USING (auth.uid() = user_id)  
-- - "Owners can view their store reviews" - USING (auth.uid() = owner_id)
-- Estas são suficientes para proteger a tabela base

-- 5. Criar política para permitir leitura anônima APENAS da view
-- Nota: Views com security_invoker acessam a tabela base com as permissões do chamador
-- Para permitir acesso anônimo à view, precisamos de uma abordagem diferente

-- Vamos criar uma função RPC segura que retorna reviews sem user_id
CREATE OR REPLACE FUNCTION public.get_public_reviews(p_product_id uuid)
RETURNS TABLE(
  id uuid,
  product_id uuid,
  rating integer,
  comment text,
  created_at timestamp with time zone,
  user_full_name text,
  user_avatar_url text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT 
    r.id,
    r.product_id,
    r.rating,
    r.comment,
    r.created_at,
    p.full_name as user_full_name,
    p.avatar_url as user_avatar_url
  FROM public.reviews r
  LEFT JOIN public.profiles p ON r.user_id = p.user_id
  WHERE r.product_id = p_product_id
    AND r.status = 'approved'
  ORDER BY r.created_at DESC;
$$;

-- Dar permissão para chamar a função
GRANT EXECUTE ON FUNCTION public.get_public_reviews(uuid) TO anon, authenticated;

-- =====================================================
-- MELHORIA: Tornar políticas de profiles mais restritivas
-- =====================================================

-- A política atual "Admins can view all profiles" já está correta
-- A política "Authenticated users can view own profile" também está correta
-- Não há necessidade de alteração - as políticas já são restritivas

-- =====================================================
-- MELHORIA: Adicionar índice para melhorar performance de validação de cupons
-- (ajuda a mitigar timing attacks ao tornar queries mais consistentes)
-- =====================================================

CREATE INDEX IF NOT EXISTS idx_coupons_code_active 
ON public.coupons (code, is_active) 
WHERE is_active = true;