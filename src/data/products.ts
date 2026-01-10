import { Product, Review } from '@/types/product';

export const products: Product[] = [
  {
    id: '1',
    name: 'CRÉDITOS INFINITOS LOVABLE 2026 - MÉTODO + FERRAMENTAS',
    description: 'Método secreto para créditos Lovable infinitos com entrega rápida',
    fullDescription: 'O processo que corta os custos do Lovable. Sem cartão, sem mensalidade e sem enrolação. Em uma videoaula rápida de 10 minutos + FERRAMENTAS, você aprende o passo a passo pra usar o Lovable sem depender de créditos pagos — e ainda entra em um Grupo VIP gratuito pra suporte, dicas e atualizações.',
    price: 27,
    originalPrice: 197,
    discountPercent: 86,
    image: '/placeholder.svg',
    category: 'Ferramentas',
    badge: '❤️',
    badgeColor: 'destructive',
    stock: 1,
    sold: 40,
    instantDelivery: true,
    features: [
      'Quer usar o Lovable sem depender de créditos pagos',
      'Prefere um método simples, sem complicação',
      'Quer criar projetos sem gastar dinheiro com mensalidade',
      'Valoriza conteúdo direto e rápido de aplicar'
    ]
  },
  {
    id: '2',
    name: 'MEGA COMBO - TODOS OS PRODUTOS DA LOJA!!',
    description: 'Mais de R$20 mil em ferramentas e materiais premium',
    price: 147,
    originalPrice: 1535,
    discountPercent: 90,
    image: '/placeholder.svg',
    category: 'Combos',
    badge: '🔥',
    badgeColor: 'warning',
    stock: 5,
    sold: 120,
    instantDelivery: true
  },
  {
    id: '3',
    name: 'PROMOTE IA PRO - VITALÍCIO',
    description: 'Seu agente inteligente para WhatsApp',
    price: 69.90,
    originalPrice: 127,
    discountPercent: 44,
    image: '/placeholder.svg',
    category: 'IA',
    badge: '🤖',
    badgeColor: 'accent',
    stock: 10,
    sold: 85
  },
  {
    id: '4',
    name: 'ADS PARO - MENSAL',
    description: 'Ferramenta funcionando 100%',
    price: 24.90,
    originalPrice: 37,
    discountPercent: 32,
    image: '/placeholder.svg',
    category: 'Ads',
    badge: '🎯',
    badgeColor: 'primary',
    stock: 20,
    sold: 65
  },
  {
    id: '5',
    name: 'GEMINI PRO + NANO BANANA + VEO3 (PRIVADO) + BÔNUS',
    description: 'Combo de ferramentas Google premium',
    price: 19.90,
    originalPrice: 49,
    discountPercent: 59,
    image: '/placeholder.svg',
    category: 'IA',
    badge: '🍌',
    badgeColor: 'warning',
    stock: 15,
    sold: 50
  },
  {
    id: '6',
    name: 'CRÉDITOS LOVABLE - DIRETO NA SUA CONTA',
    description: '1.000 créditos Lovable - Ofertão de Ano Novo',
    price: 19.90,
    image: '/placeholder.svg',
    category: 'Créditos',
    badge: '🎁',
    badgeColor: 'primary',
    stock: 50,
    sold: 200
  },
  {
    id: '7',
    name: 'CAPCUT PRO ANUAL - INDIVIDUAL',
    description: 'Acesso completo ao CapCut Pro por 1 ano',
    price: 87,
    originalPrice: 127,
    discountPercent: 31,
    image: '/placeholder.svg',
    category: 'Apps',
    badge: '🔥',
    badgeColor: 'warning',
    stock: 30,
    sold: 75
  },
  {
    id: '8',
    name: 'CHAT GPT-5 PLUS (MENSAL) - NO SEU E-MAIL',
    description: 'Acesso ao ChatGPT-5 Plus mensal',
    price: 49.90,
    image: '/placeholder.svg',
    category: 'IA',
    badge: '💬',
    badgeColor: 'accent',
    stock: 25,
    sold: 90
  },
  {
    id: '9',
    name: 'CANVA PRO - INDIVIDUAL',
    description: 'Acesso vitalício direto no e-mail',
    price: 12.90,
    image: '/placeholder.svg',
    category: 'Design',
    badge: '❤️',
    badgeColor: 'destructive',
    stock: 100,
    sold: 350
  },
  {
    id: '10',
    name: 'PERPLEXITY PRO - INDIVIDUAL',
    description: 'GPT5, Gemini 3 Pro, Claude 4 e mais',
    price: 29.90,
    image: '/placeholder.svg',
    category: 'IA',
    badge: '✨',
    badgeColor: 'accent',
    stock: 40,
    sold: 60
  }
];

export const reviews: Review[] = [
  {
    id: '1',
    productId: '1',
    userName: 'Usuário',
    rating: 5,
    comment: 'Deu certo aqui recomendo!! Suporte top',
    date: '7 Jan 2026 23:01',
    helpful: 0
  },
  {
    id: '2',
    productId: '1',
    userName: 'Usuário',
    rating: 5,
    comment: 'Slc entregou o ouro funcionou na hora',
    date: '3 Jan 2026 15:18',
    helpful: 0
  }
];
