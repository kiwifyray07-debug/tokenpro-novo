-- =====================================================
-- CORREÇÃO: Ajustar view stores_public para usar security_invoker
-- =====================================================

-- 1. Dropar view existente e recriar com security_invoker=on
DROP VIEW IF EXISTS public.stores_public;

CREATE VIEW public.stores_public
WITH (security_invoker = on)
AS
SELECT 
  id,
  name,
  slug,
  description,
  logo_url,
  created_at,
  updated_at
FROM public.stores;

-- 2. Ajustar política da tabela stores para não expor owner_id publicamente
-- A política "Anyone can view stores" já existe, mas precisamos garantir
-- que o owner_id não seja acessível diretamente via tabela
-- A solução é usar a view stores_public para acesso público

-- 3. Criar função segura para buscar dados de uma loja por slug (para uso no frontend)
CREATE OR REPLACE FUNCTION public.get_store_by_slug(p_slug text)
RETURNS TABLE(
  id uuid,
  name text,
  slug text,
  description text,
  logo_url text,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT 
    s.id,
    s.name,
    s.slug,
    s.description,
    s.logo_url,
    s.created_at,
    s.updated_at
  FROM public.stores s
  WHERE s.slug = p_slug;
$$;

-- Dar permissão para chamar a função
GRANT EXECUTE ON FUNCTION public.get_store_by_slug(text) TO anon, authenticated;