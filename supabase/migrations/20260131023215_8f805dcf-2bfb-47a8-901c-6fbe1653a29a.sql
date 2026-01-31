-- =====================================================
-- CORREÇÃO FINAL DE SEGURANÇA: Negar acesso anônimo explicitamente
-- =====================================================

-- 1. PROFILES: Adicionar política que nega acesso anônimo
CREATE POLICY "Deny anonymous access to profiles" 
ON public.profiles 
FOR SELECT 
TO anon
USING (false);

-- 2. REVIEWS: Adicionar política que nega acesso anônimo à tabela base
-- (acesso público deve ser feito via edge function get-reviews)
CREATE POLICY "Deny anonymous access to reviews" 
ON public.reviews 
FOR SELECT 
TO anon
USING (false);

-- 3. CHAT_MESSAGES: Adicionar validação extra para defesa em profundidade
-- A política existente já verifica participação via subquery
-- Vamos manter assim pois funciona corretamente

-- 4. PRODUCT_ACCOUNTS: Adicionar política para permitir que compradores vejam
-- apenas as contas que foram entregues a eles
CREATE POLICY "Buyers can view their delivered accounts" 
ON public.product_accounts 
FOR SELECT 
TO authenticated
USING (delivered_to_user_id = auth.uid());