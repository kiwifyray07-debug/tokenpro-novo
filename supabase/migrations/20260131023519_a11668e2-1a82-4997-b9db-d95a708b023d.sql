-- =====================================================
-- Criar função para buscar produtos por slug da loja
-- Isso evita expor owner_id no frontend
-- =====================================================

CREATE OR REPLACE FUNCTION public.get_products_by_store_slug(p_slug text)
RETURNS SETOF public.products
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT p.*
  FROM public.products p
  JOIN public.stores s ON s.owner_id = p.owner_id
  WHERE s.slug = p_slug
    AND p.is_active = true
  ORDER BY p.display_order ASC;
$$;

-- Dar permissão para chamar a função
GRANT EXECUTE ON FUNCTION public.get_products_by_store_slug(text) TO anon, authenticated;