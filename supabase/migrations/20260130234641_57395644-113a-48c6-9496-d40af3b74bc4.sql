-- Tabela para armazenar contas individuais do estoque
CREATE TABLE public.product_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  offer_name TEXT, -- NULL = produto sem múltiplas ofertas
  content TEXT NOT NULL, -- Mensagem de entrega (dados da conta)
  position INTEGER NOT NULL DEFAULT 0, -- Ordem na fila
  status TEXT NOT NULL DEFAULT 'available', -- 'available' ou 'delivered'
  delivered_to_user_id UUID, -- Quem recebeu
  delivered_to_purchase_id UUID REFERENCES public.purchases(id) ON DELETE SET NULL,
  delivered_at TIMESTAMPTZ,
  owner_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Índices para performance
CREATE INDEX idx_product_accounts_product ON public.product_accounts(product_id);
CREATE INDEX idx_product_accounts_available ON public.product_accounts(product_id, offer_name, status, position);
CREATE INDEX idx_product_accounts_owner ON public.product_accounts(owner_id);

-- Enable RLS
ALTER TABLE public.product_accounts ENABLE ROW LEVEL SECURITY;

-- Apenas o dono pode gerenciar suas contas (SELECT, INSERT, UPDATE, DELETE)
CREATE POLICY "Owners can manage their accounts" ON public.product_accounts
  FOR ALL USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);