import {
  Flame,
  Search,
  Zap,
  ShieldCheck,
  Headphones,
  ArrowRight,
  ChevronRight,
  Sparkles,
  CheckCircle2,
  MessageSquare,
  ExternalLink,
} from 'lucide-react';
import ProductCard from '@/components/ProductCard';
import { useProducts, ProductDB } from '@/hooks/useProducts';
import { useCategories } from '@/hooks/useCategories';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useMemo, useState } from 'react';
import CategoryFilter from '@/components/CategoryFilter';
import PixLogo from '@/components/icons/PixLogo';

const mapProductToCard = (product: ProductDB) => ({
  id: product.id,
  name: product.name,
  description: product.description || '',
  price: Number(product.price),
  originalPrice: product.original_price ? Number(product.original_price) : undefined,
  discountPercent: product.discount_percent || undefined,
  image: product.image_url || '/placeholder.svg',
  category: product.category,
  badge: product.badge || undefined,
  stock: product.stock,
  sold: product.sold,
  instantDelivery: product.instant_delivery || false,
  isSoldOut: product.is_sold_out || false,
});

const TRUST_ITEMS = [
  {
    icon: Zap,
    title: 'Entrega na Hora',
    desc: 'Envio automático no chat assim que o PIX aprova',
  },
  {
    icon: ShieldCheck,
    title: 'Garantia Total',
    desc: 'Contas verificadas com reposição garantida',
  },
  {
    icon: CheckCircle2,
    title: 'Pix Instantâneo',
    desc: 'Aprovação em segundos 24 horas por dia',
  },
  {
    icon: Headphones,
    title: 'Suporte Humano',
    desc: 'Atendimento rápido pelo chat e Discord',
  },
];

const FAQ_ITEMS = [
  {
    q: 'Como funciona a entrega após pagar no PIX?',
    a: 'Assim que o pagamento via PIX é aprovado (em poucos segundos), nosso sistema libera automaticamente os dados de acesso no chat do seu pedido em "Minhas Compras".',
  },
  {
    q: 'É seguro comprar na Token Pro?',
    a: 'Sim! Todo pagamento é processado via PIX com verificação direta no Mercado Pago, e seu pedido fica registrado com chat privado e garantia dentro da sua conta.',
  },
  {
    q: 'E se eu precisar de ajuda ou tiver algum problema?',
    a: 'Você pode falar direto conosco pelo chat dentro do seu pedido ou abrir um ticket na nossa comunidade oficial no Discord — respondemos rapidamente.',
  },
];

const Index = () => {
  const { data: products, isLoading, error } = useProducts();
  const { data: categories = [] } = useCategories();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const searchTerm = searchParams.get('q') || '';
  const [selectedCategory, setSelectedCategory] = useState('todos');

  // Product count per category slug
  const productCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of products || []) {
      const key = (p.category || '').toLowerCase();
      counts[key] = (counts[key] || 0) + 1;
    }
    return counts;
  }, [products]);

  // Spotlight product for Hero right card (first active non-sold-out product, or first product)
  const spotlightProduct = useMemo(() => {
    if (!products || products.length === 0) return null;
    return products.find((p) => !p.is_sold_out) || products[0];
  }, [products]);

  // Filtered products based on search term and category
  const filteredProducts = useMemo(() => {
    if (!products) return [];

    let result = products;

    if (selectedCategory !== 'todos') {
      result = result.filter(
        (product) => product.category.toLowerCase() === selectedCategory.toLowerCase()
      );
    }

    if (searchTerm.trim()) {
      const normalizedSearch = searchTerm.toLowerCase().trim();
      result = result.filter(
        (product) =>
          product.name.toLowerCase().includes(normalizedSearch) ||
          product.description?.toLowerCase().includes(normalizedSearch)
      );
    }

    return result;
  }, [products, searchTerm, selectedCategory]);

  // Grouped sections when viewing "Todos" without a search query (only shown if >= 2 categories have products)
  const groupedCategorySections = useMemo(() => {
    if (selectedCategory !== 'todos' || searchTerm.trim() || !products) return [];

    const sections = categories
      .map((cat) => ({
        category: cat,
        items: products.filter(
          (p) => p.category.toLowerCase() === cat.slug.toLowerCase()
        ),
      }))
      .filter((s) => s.items.length > 0);

    return sections.length >= 2 ? sections : [];
  }, [categories, products, selectedCategory, searchTerm]);

  const activeCategoryObj = useMemo(
    () =>
      categories.find(
        (c) => c.slug.toLowerCase() === selectedCategory.toLowerCase()
      ),
    [categories, selectedCategory]
  );

  const formatPrice = (price: number) =>
    price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  const scrollToCatalog = () => {
    document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <main className="min-h-screen">
      {/* HERO SECTION (Hidden while typing a search so results appear immediately) */}
      {!searchTerm && (
        <section className="relative overflow-hidden border-b border-white/[0.06]">
          {/* Architectural Grid + Radial Emerald Atmosphere */}
          <div className="pointer-events-none absolute inset-0 vault-grid-bg [mask-image:radial-gradient(ellipse_75%_65%_at_50%_20%,#000_40%,transparent_100%)]" />
          <div className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 h-[340px] w-[720px] rounded-full bg-primary/15 blur-[120px]" />

          <div className="container relative z-10 px-4 pt-8 pb-10 md:pt-12 md:pb-14">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
              {/* Left: Editorial Display Copy & CTAs */}
              <div className="lg:col-span-7 space-y-5">
                <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 border border-primary/25 px-3.5 py-1.5 text-xs font-medium text-emerald-300">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-primary" />
                  </span>
                  <span>Loja Online 24/7 • Entrega Automática via PIX</span>
                </div>

                <h1 className="font-display text-3xl sm:text-4xl lg:text-[3.1rem] font-bold tracking-tight leading-[1.08] text-white">
                  Assinaturas e Contas{' '}
                  <span className="text-gradient">Premium em Segundos.</span>
                </h1>

                <p className="text-muted-foreground text-sm sm:text-base max-w-xl leading-relaxed">
                  Streamings, ferramentas de IA, softwares e planos exclusivos com preço justo,
                  aprovação instantânea no PIX e entrega direta no chat da sua conta.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Button
                    type="button"
                    size="lg"
                    onClick={scrollToCatalog}
                    className="btn-glow rounded-xl h-11 px-6 font-semibold text-sm gap-2"
                  >
                    <span>Explorar Catálogo</span>
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    asChild
                    className="rounded-xl h-11 px-5 border-white/10 bg-white/[0.03] hover:bg-white/[0.08] hover:border-primary/35 text-sm font-medium"
                  >
                    <a
                      href="https://discord.gg/dcfdfnsD"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Headphones className="h-4 w-4 mr-2 text-emerald-400" />
                      Suporte no Discord
                    </a>
                  </Button>
                </div>
              </div>

              {/* Right: Dynamic Featured Spotlight Card */}
              <div className="lg:col-span-5">
                {spotlightProduct ? (
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => navigate(`/product/${spotlightProduct.id}`)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        navigate(`/product/${spotlightProduct.id}`);
                      }
                    }}
                    className="group relative cursor-pointer vault-card card-hover overflow-hidden p-3 sm:p-3.5"
                  >
                    <div className="flex items-center justify-between px-1 pb-2.5">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-display font-bold uppercase tracking-wider text-emerald-300">
                        <Sparkles className="h-3.5 w-3.5 text-primary" />
                        Destaque da Loja
                      </span>
                      {spotlightProduct.instant_delivery && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 border border-primary/30 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                          <Zap className="h-2.5 w-2.5 fill-emerald-300" />
                          Envio Imediato
                        </span>
                      )}
                    </div>

                    <div className="relative product-image rounded-xl overflow-hidden bg-black/50 border border-white/[0.08]">
                      <img
                        src={spotlightProduct.image_url || '/placeholder.svg'}
                        alt={spotlightProduct.name}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>

                    <div className="pt-3.5 px-1 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-display font-semibold text-sm sm:text-base truncate group-hover:text-emerald-300 transition-colors">
                          {spotlightProduct.name}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="font-display text-lg sm:text-xl font-bold text-primary">
                            {formatPrice(Number(spotlightProduct.price))}
                          </span>
                          <span className="text-[11px] text-muted-foreground">no PIX</span>
                        </div>
                      </div>

                      <div className="h-9 px-3.5 rounded-xl bg-primary text-primary-foreground font-semibold text-xs inline-flex items-center gap-1 shrink-0 group-hover:bg-emerald-400 transition-colors">
                        <span>Ver</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="vault-card p-6 space-y-4">
                    <div className="inline-flex items-center gap-2 text-primary text-xs font-display font-bold uppercase tracking-wider">
                      <Sparkles className="h-4 w-4" />
                      Experiência Token Pro
                    </div>
                    <h2 className="font-display text-xl font-bold">
                      Acesso instantâneo sem complicação
                    </h2>
                    <div className="space-y-2.5 text-sm text-muted-foreground">
                      <div className="flex items-center gap-2.5">
                        <span className="h-6 w-6 rounded-lg bg-primary/15 text-primary font-display font-bold text-xs flex items-center justify-center">
                          1
                        </span>
                        <span>Escolha sua assinatura ou plano</span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="h-6 w-6 rounded-lg bg-primary/15 text-primary font-display font-bold text-xs flex items-center justify-center">
                          2
                        </span>
                        <span>Pague com QR Code PIX em segundos</span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="h-6 w-6 rounded-lg bg-primary/15 text-primary font-display font-bold text-xs flex items-center justify-center">
                          3
                        </span>
                        <span>Receba automaticamente no chat da loja</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* 4-Pillar Trust Strip (Demon Keys inspired) */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-8 md:mt-10">
              {TRUST_ITEMS.map((item) => (
                <div
                  key={item.title}
                  className="rounded-xl bg-white/[0.025] border border-white/[0.07] px-3.5 py-3 flex items-center gap-3 hover:border-primary/25 transition-colors"
                >
                  <div className="h-9 w-9 rounded-lg bg-primary/12 border border-primary/20 flex items-center justify-center shrink-0">
                    <item.icon className="h-4 w-4 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-display text-xs sm:text-sm font-semibold text-foreground truncate">
                      {item.title}
                    </p>
                    <p className="text-[11px] text-muted-foreground line-clamp-1">
                      {item.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* CATALOG SECTION */}
      <section id="catalogo" className="container px-4 py-8 md:py-10 space-y-8">
        {/* Category Filter Bar */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-display font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Categorias
            </span>
            {selectedCategory !== 'todos' && (
              <button
                type="button"
                onClick={() => setSelectedCategory('todos')}
                className="text-xs text-primary hover:underline font-medium"
              >
                Limpar filtro
              </button>
            )}
          </div>
          <CategoryFilter
            selectedCategory={selectedCategory}
            onCategoryChange={setSelectedCategory}
            categories={categories}
            productCounts={productCounts}
            totalCount={products?.length}
          />
        </div>

        {/* Main Section Header */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            {searchTerm ? (
              <>
                <div className="h-8 w-8 rounded-lg bg-primary/15 border border-primary/25 flex items-center justify-center">
                  <Search className="h-4 w-4 text-primary" />
                </div>
                <div>
                  <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight">
                    Resultados para "{searchTerm}"
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {filteredProducts.length}{' '}
                    {filteredProducts.length === 1 ? 'produto encontrado' : 'produtos encontrados'}
                  </p>
                </div>
              </>
            ) : activeCategoryObj ? (
              <>
                <div className="h-9 w-9 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-lg">
                  {activeCategoryObj.icon}
                </div>
                <div>
                  <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight">
                    {activeCategoryObj.name}
                  </h2>
                  {activeCategoryObj.description && (
                    <p className="text-xs text-muted-foreground">
                      {activeCategoryObj.description}
                    </p>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="h-8 w-8 rounded-lg bg-amber-500/15 border border-amber-500/25 flex items-center justify-center">
                  <Flame className="h-4 w-4 text-amber-400" />
                </div>
                <div>
                  <h2 className="font-display text-lg sm:text-xl font-bold uppercase tracking-wide">
                    Top Mais Procurados
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Ofertas selecionadas com liberação automática
                  </p>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Loading State */}
        {isLoading && (
          <div className="product-grid">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="vault-card p-3 space-y-3">
                <Skeleton className="aspect-video rounded-xl" />
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-6 w-1/2" />
                <Skeleton className="h-9 w-full rounded-xl" />
              </div>
            ))}
          </div>
        )}

        {/* Error State */}
        {error && (
          <div className="vault-card py-12 text-center">
            <p className="text-muted-foreground">Erro ao carregar produtos</p>
          </div>
        )}

        {/* Empty State */}
        {!isLoading && filteredProducts.length === 0 && (
          <div className="vault-card py-16 px-4 text-center space-y-3">
            <p className="font-display text-base font-semibold text-foreground">
              {searchTerm
                ? `Nenhum produto encontrado para "${searchTerm}"`
                : selectedCategory !== 'todos'
                ? 'Nenhum produto nesta categoria ainda'
                : 'Nenhum produto disponível no momento'}
            </p>
            {(searchTerm || selectedCategory !== 'todos') && (
              <Button
                variant="outline"
                size="sm"
                className="rounded-xl border-white/10"
                onClick={() => {
                  setSelectedCategory('todos');
                  if (searchTerm) navigate('/');
                }}
              >
                Ver todos os produtos
              </Button>
            )}
          </div>
        )}

        {/* Main Products Grid */}
        {!isLoading && filteredProducts.length > 0 && (
          <div className="product-grid">
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} product={mapProductToCard(product)} />
            ))}
          </div>
        )}

        {/* Grouped Category Rails (automatically appear when products span 2+ categories on "Todos") */}
        {!isLoading && groupedCategorySections.length > 0 && (
          <div className="space-y-12 pt-6 border-t border-white/[0.06]">
            {groupedCategorySections.map(({ category, items }) => (
              <div key={category.id} className="space-y-5">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2.5">
                    <span className="h-9 w-9 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-lg">
                      {category.icon}
                    </span>
                    <div>
                      <h3 className="font-display text-lg font-bold tracking-tight flex items-center gap-2">
                        <span>{category.name}</span>
                        <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-white/[0.05] text-muted-foreground">
                          {items.length}
                        </span>
                      </h3>
                      {category.description && (
                        <p className="text-xs text-muted-foreground">{category.description}</p>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory(category.slug);
                      scrollToCatalog();
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-emerald-300 transition-colors"
                  >
                    <span>Ver todos</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="product-grid">
                  {items.slice(0, 4).map((product) => (
                    <ProductCard key={product.id} product={mapProductToCard(product)} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* HOW IT WORKS + FAQ + COMMUNITY BANNER (shown on main browsing view) */}
      {!searchTerm && (
        <section className="container px-4 py-8 space-y-10">
          {/* How It Works 3-step band */}
          <div className="vault-card p-6 sm:p-8 relative overflow-hidden">
            <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-primary/10 blur-[80px]" />
            <div className="relative z-10 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <div>
                  <span className="text-[11px] font-display font-bold uppercase tracking-[0.16em] text-primary">
                    Simples e Instantâneo
                  </span>
                  <h2 className="font-display text-xl sm:text-2xl font-bold mt-1">
                    Como funciona na Token Pro
                  </h2>
                </div>
                <div className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                  <PixLogo size={16} />
                  <span>Liberação automática 24h</span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  {
                    step: '01',
                    title: 'Escolha seu produto',
                    desc: 'Selecione o plano ou assinatura desejada e clique em Comprar.',
                  },
                  {
                    step: '02',
                    title: 'Pague via PIX',
                    desc: 'Escaneie o QR Code ou use o Pix Copia e Cola com confirmação na hora.',
                  },
                  {
                    step: '03',
                    title: 'Receba no chat',
                    desc: 'Seus dados de acesso chegam automaticamente no chat do seu pedido.',
                  },
                ].map((item) => (
                  <div
                    key={item.step}
                    className="rounded-xl bg-white/[0.025] border border-white/[0.06] p-4 space-y-2"
                  >
                    <span className="font-display text-2xl font-bold text-primary/80">
                      {item.step}
                    </span>
                    <h3 className="font-display text-sm sm:text-base font-semibold text-foreground">
                      {item.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* FAQ + Discord Split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 vault-card p-6">
              <span className="text-[11px] font-display font-bold uppercase tracking-[0.16em] text-primary">
                Dúvidas Frequentes
              </span>
              <h3 className="font-display text-lg sm:text-xl font-bold mt-1 mb-4">
                Perguntas mais comuns
              </h3>
              <Accordion type="single" collapsible className="w-full">
                {FAQ_ITEMS.map((item, idx) => (
                  <AccordionItem
                    key={idx}
                    value={`faq-${idx}`}
                    className="border-white/[0.07]"
                  >
                    <AccordionTrigger className="text-left text-sm font-semibold hover:text-primary hover:no-underline py-3.5">
                      {item.q}
                    </AccordionTrigger>
                    <AccordionContent className="text-xs sm:text-sm text-muted-foreground leading-relaxed pb-4">
                      {item.a}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </div>

            <div className="lg:col-span-5 relative overflow-hidden rounded-2xl border border-primary/30 bg-gradient-to-br from-emerald-950/80 via-[#0c1611] to-[#080d0b] p-6 sm:p-7 space-y-4">
              <div className="pointer-events-none absolute -bottom-16 -right-16 h-48 w-48 rounded-full bg-primary/25 blur-[70px]" />
              <div className="relative z-10 space-y-4">
                <div className="h-11 w-11 rounded-xl bg-primary/20 border border-primary/35 flex items-center justify-center">
                  <MessageSquare className="h-5 w-5 text-emerald-300" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="font-display text-xl font-bold text-white">
                    Precisa de ajuda ou quer um produto específico?
                  </h3>
                  <p className="text-xs sm:text-sm text-emerald-100/75 leading-relaxed">
                    Entre na nossa comunidade oficial no Discord para suporte rápido, avisos de reposição e promoções exclusivas.
                  </p>
                </div>
                <Button
                  asChild
                  className="btn-glow rounded-xl font-semibold text-sm w-full sm:w-auto"
                >
                  <a
                    href="https://discord.gg/dcfdfnsD"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <span>Acessar Discord Oficial</span>
                    <ExternalLink className="h-4 w-4 ml-2" />
                  </a>
                </Button>
              </div>
            </div>
          </div>
        </section>
      )}
    </main>
  );
};

export default Index;
