import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useAuth } from './useAuth';
import forge from 'node-forge';

export type GatewayProvider = 'mercadopago' | 'efi';
export type GatewayEnvironment = 'production' | 'sandbox';

export interface MercadoPagoCredentials {
  access_token?: string;
  public_key?: string;
}

export interface EfiCredentials {
  client_id?: string;
  client_secret?: string;
  pix_key?: string;
  p12_filename?: string;
  p12_valid_to?: string;
  cert_pem?: string;
  key_pem?: string;
}

export interface PaymentGatewayDB {
  id: string;
  owner_id: string;
  provider: GatewayProvider;
  display_name: string;
  is_enabled: boolean;
  environment: GatewayEnvironment;
  credentials: Record<string, any>;
  created_at?: string;
  updated_at?: string;
}

export interface PaymentSettingsDB {
  id?: string;
  owner_id?: string;
  pix_enabled: boolean;
  pix_gateway: GatewayProvider;
  card_enabled: boolean;
  card_gateway: GatewayProvider;
}

export interface ParsedP12Result {
  certPem: string;
  keyPem: string;
  filename: string;
  validTo?: string;
}

/**
 * Extracts PEM certificate + private key directly from an Efí Bank .p12 / .pfx file in the browser
 * so Supabase Edge Functions can authenticate over Deno mTLS with zero CLI setup.
 */
export async function parseP12Certificate(
  file: File,
  password = ''
): Promise<ParsedP12Result> {
  const lower = file.name.toLowerCase();

  // Also support already-converted PEM bundle if user uploads .pem
  if (lower.endsWith('.pem')) {
    const text = await file.text();
    const certMatches = text.match(
      /-----BEGIN CERTIFICATE-----[\s\S]*?-----END CERTIFICATE-----/g
    );
    const keyMatch = text.match(
      /-----BEGIN (?:RSA |EC )?PRIVATE KEY-----[\s\S]*?-----END (?:RSA |EC )?PRIVATE KEY-----/
    );
    if (!certMatches?.length || !keyMatch) {
      throw new Error(
        'Arquivo .pem inválido: precisa conter tanto CERTIFICATE quanto PRIVATE KEY.'
      );
    }
    return {
      certPem: certMatches.join('\n'),
      keyPem: keyMatch[0],
      filename: file.name,
    };
  }

  const arrayBuffer = await file.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }

  let p12: forge.pkcs12.Pkcs12Pfx;
  try {
    const p12Asn1 = forge.asn1.fromDer(binary, false);
    p12 = forge.pkcs12.pkcs12FromAsn1(p12Asn1, false, password);
  } catch (err) {
    console.error('P12 parse error:', err);
    throw new Error(
      'Não foi possível ler o certificado .p12. Verifique se o arquivo é válido e se a senha (caso exista) está correta.'
    );
  }

  const certBags = p12.getBags({ bagType: forge.pki.oids.certBag })[
    forge.pki.oids.certBag
  ];
  const keyBags =
    p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag })[
      forge.pki.oids.pkcs8ShroudedKeyBag
    ] ||
    p12.getBags({ bagType: forge.pki.oids.keyBag })[forge.pki.oids.keyBag];

  if (!certBags || certBags.length === 0 || !certBags[0].cert) {
    throw new Error('Nenhum certificado encontrado dentro do arquivo .p12.');
  }

  let privateKey: forge.pki.PrivateKey | null = null;
  if (keyBags && keyBags.length > 0) {
    for (const bag of keyBags) {
      if (bag.key) {
        privateKey = bag.key;
        break;
      }
    }
  }

  if (!privateKey) {
    throw new Error('Nenhuma chave privada encontrada dentro do arquivo .p12.');
  }

  const certPem = certBags
    .filter((b) => b.cert)
    .map((b) => forge.pki.certificateToPem(b.cert!))
    .join('\n');
  const keyPem = forge.pki.privateKeyToPem(privateKey);

  const validToDate = certBags[0].cert?.validity?.notAfter;
  const validTo = validToDate ? validToDate.toLocaleDateString('pt-BR') : undefined;

  return {
    certPem,
    keyPem,
    filename: file.name,
    validTo,
  };
}

// Fetch admin's configured gateways
export const useAdminPaymentGateways = () => {
  const { user } = useAuth();

  return useQuery({
    queryKey: ['payment_gateways', 'admin', user?.id],
    queryFn: async (): Promise<PaymentGatewayDB[]> => {
      if (!user?.id) return [];

      const { data, error } = await (supabase as any)
        .from('payment_gateways')
        .select('*')
        .eq('owner_id', user.id)
        .order('provider', { ascending: true });

      if (error) throw error;
      return (data || []) as PaymentGatewayDB[];
    },
    enabled: !!user?.id,
  });
};

// Upsert a payment gateway configuration
export const useSavePaymentGateway = () => {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  return useMutation({
    mutationFn: async (input: {
      provider: GatewayProvider;
      display_name: string;
      is_enabled: boolean;
      environment: GatewayEnvironment;
      credentials: Record<string, any>;
    }) => {
      if (!user?.id) throw new Error('Usuário não autenticado');

      const { data, error } = await (supabase as any)
        .from('payment_gateways')
        .upsert(
          {
            owner_id: user.id,
            provider: input.provider,
            display_name: input.display_name,
            is_enabled: input.is_enabled,
            environment: input.environment,
            credentials: input.credentials,
          },
          { onConflict: 'owner_id,provider' }
        )
        .select()
        .single();

      if (error) throw error;
      return data as PaymentGatewayDB;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['payment_gateways'] });
      toast.success(`Configurações do ${variables.display_name} salvas!`);
    },
    onError: (err: Error) => {
      toast.error('Erro ao salvar gateway: ' + err.message);
    },
  });
};

// Fetch admin's payment method routing settings
export const useAdminPaymentSettings = () => {
  const { user } = useAuth();

  return useQuery({
    queryKey: ['payment_settings', 'admin', user?.id],
    queryFn: async (): Promise<PaymentSettingsDB> => {
      if (!user?.id) {
        return {
          pix_enabled: true,
          pix_gateway: 'mercadopago',
          card_enabled: false,
          card_gateway: 'mercadopago',
        };
      }

      const { data, error } = await (supabase as any)
        .from('payment_settings')
        .select('*')
        .eq('owner_id', user.id)
        .maybeSingle();

      if (error) throw error;
      return (
        (data as PaymentSettingsDB | null) || {
          pix_enabled: true,
          pix_gateway: 'mercadopago',
          card_enabled: false,
          card_gateway: 'mercadopago',
        }
      );
    },
    enabled: !!user?.id,
  });
};

// Save payment method toggles & gateway routing
export const useSavePaymentSettings = () => {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  return useMutation({
    mutationFn: async (settings: PaymentSettingsDB) => {
      if (!user?.id) throw new Error('Usuário não autenticado');

      const { data, error } = await (supabase as any)
        .from('payment_settings')
        .upsert(
          {
            owner_id: user.id,
            pix_enabled: settings.pix_enabled,
            pix_gateway: settings.pix_gateway,
            card_enabled: settings.card_enabled,
            card_gateway: settings.card_gateway,
          },
          { onConflict: 'owner_id' }
        )
        .select()
        .single();

      if (error) throw error;
      return data as PaymentSettingsDB;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payment_settings'] });
      toast.success('Formas de pagamento atualizadas!');
    },
    onError: (err: Error) => {
      toast.error('Erro ao salvar formas de pagamento: ' + err.message);
    },
  });
};

// Public safe hook for Cart checkout (no secrets exposed)
export const useStorePaymentMethods = (productId?: string) => {
  return useQuery({
    queryKey: ['payment_settings', 'public', productId || 'default'],
    queryFn: async (): Promise<PaymentSettingsDB> => {
      const { data, error } = await (supabase as any).rpc(
        'get_store_payment_methods',
        { p_product_id: productId || null }
      );

      if (error || !data || data.length === 0) {
        return {
          pix_enabled: true,
          pix_gateway: 'mercadopago',
          card_enabled: false,
          card_gateway: 'mercadopago',
        };
      }

      return data[0] as PaymentSettingsDB;
    },
  });
};
