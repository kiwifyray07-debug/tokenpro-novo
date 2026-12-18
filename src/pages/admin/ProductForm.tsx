import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Upload, X, Plus, Trash2, Star, ChevronLeft, ChevronRight, Images, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useProduct, useCreateProduct, useUpdateProduct, uploadProductImage, ProductInput, ProductOffer } from '@/hooks/useProducts';
import { useAuth } from '@/hooks/useAuth';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import CouponsSection from '@/components/admin/CouponsSection';
import AccountsStockSection from '@/components/admin/AccountsStockSection';
import { ImageCropModal } from '@/components/ImageCropModal';
import { PRODUCT_CATEGORIES } from '@/constants/categories';
import { useAdminCategories } from '@/hooks/useCategories';
import ConfirmDeleteDialog from '@/components/ConfirmDeleteDialog';
import { handleFormattedPaste } from '@/lib/formatPaste';

const ProductForm = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEditing = !!id && id !== 'new';
  
  const { isAdmin, isLoading: authLoading, user } = useAuth();
  const { data: existingProduct, isLoading: productLoading } = useProduct(id || '');
  const { data: adminCategories = [] } = useAdminCategories();
  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();

  const [formData, setFormData] = useState<ProductInput>({
    name: '',
    description: '',
    price: 0,
    original_price: undefined,
    discount_percent: undefined,
    image_url: '',
    gallery_images: [],
    carousel_autoplay: false,
    carousel_interval_seconds: 5,
    video_url: '',
    category: 'outros',
    stock: 0,
    instant_delivery: false,
    is_active: true,
    is_sold_out: false,
    has_multiple_offers: false,
    offers: [],
  });
  
  // Track if product data was loaded from DB (to prevent race conditions with stock callback)
  const [isProductLoaded, setIsProductLoaded] = useState(false);
  
  interface GalleryItem {
    id: string;
    url: string;
    file?: File;
  }
  const [galleryItems, setGalleryItems] = useState<GalleryItem[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [rawImageSrc, setRawImageSrc] = useState<string>('');
  
  // Price display values (formatted)
  const [priceDisplay, setPriceDisplay] = useState('');
  const [originalPriceDisplay, setOriginalPriceDisplay] = useState('');
  
  // Offers state
  const [offers, setOffers] = useState<ProductOffer[]>([]);
  const [offerPriceDisplays, setOfferPriceDisplays] = useState<string[]>([]);
  const [offerOriginalPriceDisplays, setOfferOriginalPriceDisplays] = useState<string[]>([]);
  const [offerToDeleteIndex, setOfferToDeleteIndex] = useState<number | null>(null);

  useEffect(() => {
    // Only redirect if auth has finished loading AND user is definitively not authorized
    if (authLoading) return;
    
    if (!user) {
      navigate('/login', { replace: true });
    } else if (!isAdmin) {
      navigate('/', { replace: true });
    }
  }, [isAdmin, authLoading, user, navigate]);

  const initializedProductIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (isEditing && existingProduct) {
      // Only hydrate the form ONCE per product — never overwrite in-progress edits
      if (initializedProductIdRef.current === existingProduct.id) return;
      initializedProductIdRef.current = existingProduct.id;

      const initialGallery =
        existingProduct.gallery_images && existingProduct.gallery_images.length > 0
          ? existingProduct.gallery_images
          : existingProduct.image_url
            ? [existingProduct.image_url]
            : [];

      setFormData({
        name: existingProduct.name,
        description: existingProduct.full_description || existingProduct.description || '',
        price: existingProduct.price,
        original_price: existingProduct.original_price || undefined,
        discount_percent: existingProduct.discount_percent || undefined,
        image_url: existingProduct.image_url || initialGallery[0] || '',
        gallery_images: initialGallery,
        carousel_autoplay: existingProduct.carousel_autoplay ?? false,
        carousel_interval_seconds: existingProduct.carousel_interval_seconds ?? 5,
        video_url: existingProduct.video_url || '',
        category: existingProduct.category,
        stock: existingProduct.stock,
        instant_delivery: existingProduct.instant_delivery || false,
        is_active: existingProduct.is_active ?? true,
        is_sold_out: existingProduct.is_sold_out ?? false,
        has_multiple_offers: existingProduct.has_multiple_offers || false,
        offers: existingProduct.offers || [],
        auto_chat_message: existingProduct.auto_chat_message || '',
      });
      
      // Mark product as loaded to enable stock change callbacks
      setIsProductLoaded(true);
      
      // Format prices for display
      setPriceDisplay(formatPriceInput(existingProduct.price));
      if (existingProduct.original_price) {
        setOriginalPriceDisplay(formatPriceInput(existingProduct.original_price));
      }
      
      setGalleryItems(
        initialGallery.map((url, idx) => ({
          id: `existing-${idx}-${url.slice(-12)}`,
          url,
        }))
      );
      
      // Set offers
      const existingOffers = existingProduct.offers || [];
      setOffers(existingOffers);
      setOfferPriceDisplays(existingOffers.map(o => formatPriceInput(o.price)));
      setOfferOriginalPriceDisplays(
        existingOffers.map(o => (o.original_price && o.original_price > 0 ? formatPriceInput(o.original_price) : ''))
      );
    }
  }, [isEditing, existingProduct]);

  // Format number to Brazilian currency display (without R$)
  const formatPriceInput = (value: number): string => {
    return value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  // Parse formatted price string to number
  const parsePriceInput = (value: string): number => {
    // Remove dots (thousands separator) and replace comma with dot
    const cleaned = value.replace(/\./g, '').replace(',', '.');
    const parsed = parseFloat(cleaned);
    return isNaN(parsed) ? 0 : parsed;
  };

  // Handle price input change with formatting
  const handlePriceChange = (value: string, field: 'price' | 'original_price') => {
    // Allow only numbers, comma and dots
    const cleaned = value.replace(/[^\d,]/g, '');
    
    if (field === 'price') {
      setPriceDisplay(cleaned);
      setFormData(prev => ({ ...prev, price: parsePriceInput(cleaned) }));
    } else {
      setOriginalPriceDisplay(cleaned);
      setFormData(prev => ({ 
        ...prev, 
        original_price: cleaned ? parsePriceInput(cleaned) : undefined 
      }));
    }
  };

  // Format on blur
  const handlePriceBlur = (field: 'price' | 'original_price') => {
    if (field === 'price' && formData.price > 0) {
      setPriceDisplay(formatPriceInput(formData.price));
    } else if (field === 'original_price' && formData.original_price) {
      setOriginalPriceDisplay(formatPriceInput(formData.original_price));
    }
  };

  // Add new offer
  const addOffer = () => {
    setOffers((prev) => [...prev, { name: '', price: 0, original_price: undefined, discount_percent: undefined, stock: 0 }]);
    setOfferPriceDisplays((prev) => [...prev, '']);
    setOfferOriginalPriceDisplays((prev) => [...prev, '']);
  };

  // Remove offer (confirm first)
  const confirmRemoveOffer = () => {
    if (offerToDeleteIndex === null) return;
    setOffers((prev) => prev.filter((_, i) => i !== offerToDeleteIndex));
    setOfferPriceDisplays((prev) => prev.filter((_, i) => i !== offerToDeleteIndex));
    setOfferOriginalPriceDisplays((prev) => prev.filter((_, i) => i !== offerToDeleteIndex));
    setOfferToDeleteIndex(null);
  };

  // Update offer
  const updateOffer = (index: number, field: keyof ProductOffer, value: string | number | boolean | undefined) => {
    setOffers((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value } as ProductOffer;
      return next;
    });
  };

  // Handle offer price change
  const handleOfferPriceChange = (index: number, value: string) => {
    const cleaned = value.replace(/[^\d,]/g, '');
    const newDisplays = [...offerPriceDisplays];
    newDisplays[index] = cleaned;
    setOfferPriceDisplays(newDisplays);
    const parsedPrice = parsePriceInput(cleaned);
    setOffers((prev) => {
      const next = [...prev];
      const current = next[index];
      const orig = current?.original_price;
      const autoDiscount =
        orig && orig > parsedPrice && parsedPrice > 0
          ? Math.round(((orig - parsedPrice) / orig) * 100)
          : current?.discount_percent;
      next[index] = { ...current, price: parsedPrice, discount_percent: autoDiscount };
      return next;
    });
  };

  // Format offer price on blur
  const handleOfferPriceBlur = (index: number) => {
    if (offers[index]?.price > 0) {
      const newDisplays = [...offerPriceDisplays];
      newDisplays[index] = formatPriceInput(offers[index].price);
      setOfferPriceDisplays(newDisplays);
    }
  };

  // Handle offer original price change
  const handleOfferOriginalPriceChange = (index: number, value: string) => {
    const cleaned = value.replace(/[^\d,]/g, '');
    const newDisplays = [...offerOriginalPriceDisplays];
    newDisplays[index] = cleaned;
    setOfferOriginalPriceDisplays(newDisplays);
    const parsedOriginal = cleaned ? parsePriceInput(cleaned) : undefined;
    setOffers((prev) => {
      const next = [...prev];
      const current = next[index];
      const price = current?.price ?? 0;
      const autoDiscount =
        parsedOriginal && parsedOriginal > price && price > 0
          ? Math.round(((parsedOriginal - price) / parsedOriginal) * 100)
          : undefined;
      next[index] = {
        ...current,
        original_price: parsedOriginal,
        discount_percent: autoDiscount,
      };
      return next;
    });
  };

  // Format offer original price on blur
  const handleOfferOriginalPriceBlur = (index: number) => {
    const orig = offers[index]?.original_price;
    if (orig && orig > 0) {
      const newDisplays = [...offerOriginalPriceDisplays];
      newDisplays[index] = formatPriceInput(orig);
      setOfferOriginalPriceDisplays(newDisplays);
    }
  };

  if (authLoading || (isEditing && productLoading)) {
    return (
      <div className="container py-16 text-center">
        <div className="animate-pulse text-muted-foreground">Carregando...</div>
      </div>
    );
  }

  if (!isAdmin) {
    return null;
  }

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setRawImageSrc(reader.result as string);
        setCropModalOpen(true);
      };
      reader.readAsDataURL(file);
    }
    // Reset input so same file can be selected again
    e.target.value = '';
  };

  const handleCropComplete = (croppedBlob: Blob) => {
    const file = new File([croppedBlob], `cropped-image-${Date.now()}.jpg`, { type: 'image/jpeg' });
    const previewUrl = URL.createObjectURL(croppedBlob);
    setGalleryItems((prev) => [
      ...prev,
      {
        id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        url: previewUrl,
        file,
      },
    ]);
  };

  const removeGalleryImage = (index: number) => {
    setGalleryItems((prev) => {
      const target = prev[index];
      if (target?.file && target.url.startsWith('blob:')) {
        URL.revokeObjectURL(target.url);
      }
      return prev.filter((_, i) => i !== index);
    });
  };

  const setAsFirstImage = (index: number) => {
    if (index <= 0) return;
    setGalleryItems((prev) => {
      const next = [...prev];
      const [selected] = next.splice(index, 1);
      next.unshift(selected);
      return next;
    });
    toast.success('Foto definida como capa (1ª foto)');
  };

  const moveGalleryImage = (index: number, direction: -1 | 1) => {
    setGalleryItems((prev) => {
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= prev.length) return prev;
      const next = [...prev];
      const temp = next[index];
      next[index] = next[targetIndex];
      next[targetIndex] = temp;
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.name.trim()) {
      toast.error('Nome do produto é obrigatório');
      return;
    }

    // Validate based on offer type
    if (formData.has_multiple_offers) {
      if (offers.length === 0) {
        toast.error('Adicione pelo menos uma oferta');
        return;
      }
      const invalidOffer = offers.find(o => !o.name.trim() || o.price <= 0);
      if (invalidOffer) {
        toast.error('Todas as ofertas devem ter nome e preço válido');
        return;
      }
    } else {
      if (formData.price <= 0) {
        toast.error('Preço deve ser maior que zero');
        return;
      }
    }

    setIsUploading(true);
    
    try {
      const uploadedGalleryUrls: string[] = [];
      for (const item of galleryItems) {
        if (item.file) {
          const uploadedUrl = await uploadProductImage(item.file);
          uploadedGalleryUrls.push(uploadedUrl);
        } else if (item.url) {
          uploadedGalleryUrls.push(item.url);
        }
      }
      const imageUrl = uploadedGalleryUrls[0] || null;

      // Fonte da verdade do "estoque automático": contagem real de contas disponíveis.
      // Isso garante que a vitrine reflita o estoque mesmo que o estado local ainda não tenha atualizado.
      let syncedStock = formData.stock;
      let syncedOffers = offers;

      if (isEditing && id) {
        if (formData.has_multiple_offers) {
          const counts = await Promise.all(
            offers.map(async (offer) => {
              const offerName = offer.name?.trim();
              if (!offerName) return 0;

              const { count, error } = await supabase
                .from('product_accounts')
                .select('id', { count: 'exact', head: true })
                .eq('product_id', id)
                .eq('status', 'available')
                .eq('offer_name', offerName);

              if (error) throw error;
              return count ?? 0;
            })
          );

          syncedOffers = offers.map((offer, idx) => ({
            ...offer,
            stock: counts[idx] ?? 0,
          }));
          syncedStock = counts.reduce((acc, n) => acc + (n ?? 0), 0);

          // Atualiza UI local (útil caso o update falhe e o usuário continue na tela)
          setOffers(syncedOffers);
        } else {
          const { count, error } = await supabase
            .from('product_accounts')
            .select('id', { count: 'exact', head: true })
            .eq('product_id', id)
            .eq('status', 'available')
            .is('offer_name', null);

          if (error) throw error;
          syncedStock = count ?? 0;
          setFormData((prev) => ({ ...prev, stock: syncedStock }));
        }
      }

      // If multiple offers, sync base price, original_price, and discount_percent from the cheapest offer
      // so the storefront cards show the crossed-out price and discount badge too!
      let basePrice = formData.price;
      let baseOriginalPrice: number | null = formData.original_price || null;
      let baseDiscountPercent: number | null = formData.discount_percent || null;

      if (formData.has_multiple_offers && syncedOffers.length > 0) {
        const cheapestOffer = syncedOffers.reduce((min, o) => (o.price < min.price ? o : min), syncedOffers[0]);
        basePrice = cheapestOffer.price;
        baseOriginalPrice =
          cheapestOffer.original_price && cheapestOffer.original_price > cheapestOffer.price
            ? cheapestOffer.original_price
            : null;
        if (cheapestOffer.discount_percent && cheapestOffer.discount_percent > 0) {
          baseDiscountPercent = cheapestOffer.discount_percent;
        } else if (baseOriginalPrice && basePrice > 0) {
          baseDiscountPercent = Math.round(((baseOriginalPrice - basePrice) / baseOriginalPrice) * 100);
        } else {
          baseDiscountPercent = null;
        }
      } else if (baseOriginalPrice && baseOriginalPrice > basePrice && basePrice > 0 && !baseDiscountPercent) {
        baseDiscountPercent = Math.round(((baseOriginalPrice - basePrice) / baseOriginalPrice) * 100);
      }

      const productData = {
        ...formData,
        image_url: imageUrl,
        gallery_images: uploadedGalleryUrls,
        carousel_autoplay: Boolean(formData.carousel_autoplay),
        carousel_interval_seconds: Math.min(60, Math.max(1, Number(formData.carousel_interval_seconds) || 5)),
        full_description: formData.description,
        has_multiple_offers: formData.has_multiple_offers,
        stock: syncedStock,
        offers: formData.has_multiple_offers ? syncedOffers : [],
        auto_chat_message: formData.auto_chat_message || null,
        price: basePrice,
        original_price: baseOriginalPrice as any,
        discount_percent: baseDiscountPercent as any,
      };

      if (isEditing && id) {
        await updateProduct.mutateAsync({ id, ...productData });
      } else {
        await createProduct.mutateAsync(productData);
      }

      navigate('/admin/products');
    } catch (error) {
      console.error('Error saving product:', error);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <main className="container py-8 animate-fade-in max-w-3xl">
      <div className="flex items-center gap-4 mb-8">
        <Button type="button" variant="ghost" size="icon" onClick={() => navigate('/admin/products')}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold">
            {isEditing ? 'Editar Produto' : 'Novo Produto'}
          </h1>
          <p className="text-muted-foreground">
            {isEditing ? 'Atualize as informações do produto' : 'Adicione um novo produto à loja'}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Image Gallery / Carousel Upload */}
        <Card className="bg-card border-border">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Images className="h-5 w-5 text-primary" />
                  Fotos e Carrossel do Produto
                </CardTitle>
                <p className="text-sm text-muted-foreground mt-1">
                  Adicione uma ou mais fotos (1600×900 • 16:9). A 1ª foto é usada como capa na vitrine.
                </p>
              </div>
              {galleryItems.length > 0 && (
                <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-primary/15 text-primary border border-primary/30 shrink-0">
                  {galleryItems.length} {galleryItems.length === 1 ? 'foto' : 'fotos'}
                </span>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Gallery Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {galleryItems.map((item, idx) => (
                <div
                  key={item.id}
                  className={`group relative rounded-xl overflow-hidden border bg-secondary/40 transition-all ${
                    idx === 0
                      ? 'border-primary/70 ring-2 ring-primary/25'
                      : 'border-border hover:border-primary/40'
                  }`}
                >
                  <div className="relative aspect-video w-full overflow-hidden bg-black/40">
                    <img
                      src={item.url}
                      alt={`Foto ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />

                    {/* Position / Cover Badge */}
                    <div className="absolute top-2 left-2 flex items-center gap-1.5">
                      {idx === 0 ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-primary text-primary-foreground shadow">
                          <Star className="h-3 w-3 fill-current" />
                          1ª Foto (Capa)
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-black/75 text-white border border-white/15">
                          Foto #{idx + 1}
                        </span>
                      )}
                    </div>

                    {/* Remove Button */}
                    <Button
                      type="button"
                      variant="destructive"
                      size="icon"
                      className="absolute top-2 right-2 h-7 w-7 shadow"
                      onClick={() => removeGalleryImage(idx)}
                      title="Remover foto"
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>

                  {/* Controls Bar */}
                  <div className="flex items-center justify-between gap-2 px-2.5 py-2 bg-background/80 border-t border-border/60">
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        disabled={idx === 0}
                        onClick={() => moveGalleryImage(idx, -1)}
                        title="Mover para a esquerda"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        disabled={idx === galleryItems.length - 1}
                        onClick={() => moveGalleryImage(idx, 1)}
                        title="Mover para a direita"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>

                    {idx > 0 ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs px-2.5 gap-1"
                        onClick={() => setAsFirstImage(idx)}
                      >
                        <Star className="h-3 w-3" />
                        Definir como 1ª
                      </Button>
                    ) : (
                      <span className="text-[11px] text-primary font-medium pr-1">
                        Capa principal
                      </span>
                    )}
                  </div>
                </div>
              ))}

              {/* Add Photo Tile */}
              <label className="flex flex-col items-center justify-center aspect-video border-2 border-dashed border-border rounded-xl cursor-pointer hover:border-primary/60 hover:bg-primary/[0.03] transition-colors p-4 text-center">
                <div className="h-10 w-10 rounded-full bg-primary/10 border border-primary/25 flex items-center justify-center mb-2">
                  <Upload className="h-5 w-5 text-primary" />
                </div>
                <span className="text-sm font-medium">
                  {galleryItems.length === 0 ? 'Adicionar 1ª foto (Capa)' : 'Adicionar mais uma foto'}
                </span>
                <span className="text-xs text-muted-foreground mt-0.5">
                  1600 × 900 pixels (16:9)
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  className="hidden"
                />
              </label>
            </div>

            {/* Carousel Behavior Controls */}
            <div className="rounded-xl border border-border bg-secondary/40 p-4 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h4 className="text-sm font-semibold">Passar fotos automaticamente</h4>
                  <p className="text-xs text-muted-foreground">
                    {galleryItems.length > 1
                      ? 'Alterna automaticamente entre as fotos do carrossel na página do produto.'
                      : 'Adicione 2 ou mais fotos para ativar o carrossel na página do produto.'}
                  </p>
                </div>
                <Switch
                  checked={Boolean(formData.carousel_autoplay)}
                  onCheckedChange={(checked) =>
                    setFormData((prev) => ({ ...prev, carousel_autoplay: checked }))
                  }
                />
              </div>

              {formData.carousel_autoplay && (
                <div className="pt-3 border-t border-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <Label htmlFor="carousel_interval_seconds" className="text-sm font-medium">
                      Intervalo entre fotos (segundos)
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Tempo que cada imagem fica visível antes de avançar (1 a 60s)
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1">
                      {[3, 5, 8, 10].map((sec) => (
                        <Button
                          key={sec}
                          type="button"
                          size="sm"
                          variant={formData.carousel_interval_seconds === sec ? 'default' : 'outline'}
                          className="h-8 px-2.5 text-xs"
                          onClick={() =>
                            setFormData((prev) => ({ ...prev, carousel_interval_seconds: sec }))
                          }
                        >
                          {sec}s
                        </Button>
                      ))}
                    </div>
                    <Input
                      id="carousel_interval_seconds"
                      type="number"
                      min={1}
                      max={60}
                      value={formData.carousel_interval_seconds ?? 5}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10);
                        setFormData((prev) => ({
                          ...prev,
                          carousel_interval_seconds: isNaN(val) ? 5 : Math.min(60, Math.max(1, val)),
                        }));
                      }}
                      className="w-20 h-8 bg-background text-center"
                    />
                  </div>
                </div>
              )}
            </div>
            
            <ImageCropModal
              open={cropModalOpen}
              onClose={() => setCropModalOpen(false)}
              imageSrc={rawImageSrc}
              onCropComplete={handleCropComplete}
              aspectRatio={16 / 9}
              targetWidth={1600}
              targetHeight={900}
            />
          </CardContent>
        </Card>

        {/* Basic Info */}
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="text-lg">Informações do Produto</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="name">Nome do Produto *</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                placeholder="Ex: CRÉDITOS LOVABLE"
                className="bg-secondary mt-1"
                required
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <Label htmlFor="category">Categoria *</Label>
                <button
                  type="button"
                  onClick={() => navigate('/admin/categories')}
                  className="text-xs text-primary hover:underline font-medium"
                >
                  + Gerenciar categorias
                </button>
              </div>
              <Select
                value={formData.category}
                onValueChange={(value) => setFormData(prev => ({ ...prev, category: value }))}
              >
                <SelectTrigger className="bg-secondary mt-1">
                  <SelectValue placeholder="Selecione uma categoria" />
                </SelectTrigger>
                <SelectContent>
                  {(adminCategories.length > 0
                    ? adminCategories.map((c) => ({ id: c.slug, name: c.name, icon: c.icon }))
                    : PRODUCT_CATEGORIES
                  ).map((category) => (
                    <SelectItem key={category.id} value={category.id}>
                      <span className="flex items-center gap-2">
                        <span>{category.icon}</span>
                        <span>{category.name}</span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="description">Descrição</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                onPaste={(e) =>
                  handleFormattedPaste(e, formData.description || '', (next) =>
                    setFormData((prev) => ({ ...prev, description: next }))
                  )
                }
                placeholder="Descrição completa do produto com emojis, formatação, etc..."
                className="bg-secondary mt-1 min-h-[200px] whitespace-pre-wrap"
                rows={10}
              />
              <p className="text-xs text-muted-foreground mt-1">
                Dica: cole direto do Gemini/ChatGPT/Docs que a formatação (listas, negrito, parágrafos) é mantida. Use **texto** para negrito e • para listas.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* YouTube Video */}
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="text-lg">Vídeo do YouTube</CardTitle>
            <p className="text-sm text-muted-foreground">Cole a URL do vídeo do YouTube para exibir na página do produto</p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="video_url">URL do Vídeo</Label>
              <Input
                id="video_url"
                value={formData.video_url || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, video_url: e.target.value }))}
                placeholder="https://www.youtube.com/watch?v=..."
                className="bg-secondary mt-1"
              />
            </div>
            
            {/* Video Preview */}
            {formData.video_url && (() => {
              const getYouTubeId = (url: string) => {
                const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
                const match = url.match(regExp);
                return (match && match[2].length === 11) ? match[2] : null;
              };
              const videoId = getYouTubeId(formData.video_url);
              
              if (videoId) {
                return (
                  <div className="relative w-full max-w-xl">
                    <div className="aspect-video rounded-lg overflow-hidden bg-secondary">
                      <iframe
                        src={`https://www.youtube.com/embed/${videoId}`}
                        title="Preview do vídeo"
                        className="w-full h-full"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    </div>
                  </div>
                );
              } else {
                return (
                  <p className="text-sm text-destructive">URL do YouTube inválida</p>
                );
              }
            })()}
          </CardContent>
        </Card>

        {/* Offer Type Selection */}
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="text-lg">Tipo de Oferta</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-semibold">Múltiplas Ofertas</h3>
                <p className="text-sm text-muted-foreground">
                  Ative para ter várias opções de preço (ex: diferentes pacotes)
                </p>
              </div>
              <Switch
                checked={formData.has_multiple_offers}
                onCheckedChange={(checked) => setFormData(prev => ({ ...prev, has_multiple_offers: checked }))}
              />
            </div>
          </CardContent>
        </Card>

        {/* Pricing - Single Offer */}
        {!formData.has_multiple_offers && (
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle className="text-lg">Preços e Estoque</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <Label htmlFor="price">Preço (R$) *</Label>
                  <Input
                    id="price"
                    type="text"
                    inputMode="decimal"
                    value={priceDisplay}
                    onChange={(e) => handlePriceChange(e.target.value, 'price')}
                    onBlur={() => handlePriceBlur('price')}
                    placeholder="0,00"
                    className="bg-secondary mt-1"
                    required
                  />
                </div>

                <div>
                  <Label htmlFor="original_price">Preço Original (R$)</Label>
                  <Input
                    id="original_price"
                    type="text"
                    inputMode="decimal"
                    value={originalPriceDisplay}
                    onChange={(e) => handlePriceChange(e.target.value, 'original_price')}
                    onBlur={() => handlePriceBlur('original_price')}
                    placeholder="0,00"
                    className="bg-secondary mt-1"
                  />
                </div>

                <div>
                  <Label htmlFor="discount_percent">Desconto (%)</Label>
                  <Input
                    id="discount_percent"
                    type="number"
                    min="0"
                    max="100"
                    value={formData.discount_percent || ''}
                    onChange={(e) => setFormData(prev => ({ 
                      ...prev, 
                      discount_percent: e.target.value ? parseInt(e.target.value) : undefined 
                    }))}
                    placeholder="Ex: 90"
                    className="bg-secondary mt-1"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="stock">Estoque (automático)</Label>
                  <Input
                    id="stock"
                    type="number"
                    min="0"
                    value={formData.stock}
                    readOnly
                    className="bg-secondary mt-1 opacity-60 cursor-not-allowed"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Sincronizado com o estoque de contas
                  </p>
                </div>

                <div className="flex items-center gap-3 pt-6">
                  <Switch
                    id="instant_delivery"
                    checked={formData.instant_delivery}
                    onCheckedChange={(checked) => setFormData(prev => ({ ...prev, instant_delivery: checked }))}
                  />
                  <Label htmlFor="instant_delivery">Entrega Automática</Label>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Accounts Stock Section - Single Offer */}
        {!formData.has_multiple_offers && isEditing && id && (
          <AccountsStockSection 
            productId={id} 
            offerName={null} 
            onStockChange={(count) => {
              // Only process stock changes after product data has been loaded from DB
              // This prevents race conditions where initial state values are used
              if (!isProductLoaded) return;
              
              setFormData(prev => {
                // Only auto-activate sold out if stock DROPS to 0 (not if it was already zero)
                const shouldAutoActivate = count === 0 && prev.stock > 0;
                const nextSoldOut = shouldAutoActivate ? true : prev.is_sold_out;
                if (prev.stock === count && prev.is_sold_out === nextSoldOut) {
                  return prev;
                }
                return { 
                  ...prev, 
                  stock: count,
                  // Only activate automatically, never deactivate
                  is_sold_out: nextSoldOut
                };
              });
            }}
          />
        )}

        {/* Multiple Offers */}
        {formData.has_multiple_offers && (
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle className="text-lg">Ofertas</CardTitle>
              <p className="text-sm text-muted-foreground">
                Adicione as diferentes opções de compra
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              {offers.map((offer, index) => (
                <div key={index} className="p-4 bg-secondary/50 rounded-lg space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold">Oferta {index + 1}</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:text-destructive"
                      onClick={() => setOfferToDeleteIndex(index)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <Label>Nome da Oferta *</Label>
                      <Input
                        value={offer.name}
                        onChange={(e) => updateOffer(index, 'name', e.target.value)}
                        placeholder="Ex: 100 Créditos"
                        className="bg-background mt-1"
                      />
                    </div>
                    <div>
                      <Label>Estoque (automático)</Label>
                      <Input
                        type="number"
                        min="0"
                        value={offer.stock}
                        readOnly
                        className="bg-background mt-1 opacity-60 cursor-not-allowed"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <Label>Preço (R$) *</Label>
                      <Input
                        type="text"
                        inputMode="decimal"
                        value={offerPriceDisplays[index] || ''}
                        onChange={(e) => handleOfferPriceChange(index, e.target.value)}
                        onBlur={() => handleOfferPriceBlur(index)}
                        placeholder="0,00"
                        className="bg-background mt-1"
                      />
                    </div>
                    <div>
                      <Label>Preço Original (R$)</Label>
                      <Input
                        type="text"
                        inputMode="decimal"
                        value={offerOriginalPriceDisplays[index] || ''}
                        onChange={(e) => handleOfferOriginalPriceChange(index, e.target.value)}
                        onBlur={() => handleOfferOriginalPriceBlur(index)}
                        placeholder="Ex: 20,00"
                        className="bg-background mt-1"
                      />
                    </div>
                    <div>
                      <Label>Desconto (%)</Label>
                      <Input
                        type="number"
                        min="0"
                        max="100"
                        value={offer.discount_percent || ''}
                        onChange={(e) =>
                          updateOffer(
                            index,
                            'discount_percent',
                            e.target.value ? Math.min(100, Math.max(0, parseInt(e.target.value, 10))) : undefined
                          )
                        }
                        placeholder="Ex: 75"
                        className="bg-background mt-1"
                      />
                    </div>
                  </div>

                  {/* Custom description toggle per offer */}
                  <div className="rounded-lg border border-border/70 bg-background/50 p-3 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-primary shrink-0" />
                        <div>
                          <p className="text-xs font-semibold">Descrição diferente para esta oferta</p>
                          <p className="text-[11px] text-muted-foreground">
                            Quando o cliente escolher esta opção, a descrição abaixo substitui a descrição padrão do produto.
                          </p>
                        </div>
                      </div>
                      <Switch
                        checked={Boolean(offer.use_custom_description)}
                        onCheckedChange={(checked) =>
                          updateOffer(index, 'use_custom_description', checked)
                        }
                      />
                    </div>

                    {offer.use_custom_description && (
                      <Textarea
                        value={offer.description || ''}
                        onChange={(e) => updateOffer(index, 'description', e.target.value)}
                        onPaste={(e) =>
                          handleFormattedPaste(e, offer.description || '', (next) =>
                            updateOffer(index, 'description', next)
                          )
                        }
                        placeholder={`Descreva os detalhes específicos de "${offer.name || `Oferta ${index + 1}`}" (ex: duração, garantia, recursos incluídos)...`}
                        className="bg-background min-h-[110px] text-sm whitespace-pre-wrap"
                        rows={4}
                      />
                    )}
                  </div>

                  {/* Accounts Stock for this offer */}
                  {isEditing && id && (
                    <AccountsStockSection 
                      productId={id} 
                      offerName={offer.name}
                      onStockChange={(count) => {
                        // Only process stock changes after product data has been loaded from DB
                        if (!isProductLoaded) return;
                        
                        setOffers((prev) => {
                          if (!prev[index] || prev[index].stock === count) {
                            return prev;
                          }
                          const wasAllZero = prev.every((o) => (o.stock ?? 0) === 0);
                          const next = prev.map((o, i) => (i === index ? { ...o, stock: count } : o));
                          const allZero = next.every((o) => (o.stock ?? 0) === 0);

                          // Only auto-activate when ALL become zero, never auto-deactivate
                          if (allZero && !wasAllZero) {
                            setFormData((p) => (p.is_sold_out ? p : { ...p, is_sold_out: true }));
                          }
                          return next;
                        });
                      }}
                    />
                  )}
                </div>
              ))}

              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={addOffer}
              >
                <Plus className="h-4 w-4 mr-2" />
                Adicionar Oferta
              </Button>

              <div className="flex items-center gap-3 pt-2">
                <Switch
                  id="instant_delivery_multi"
                  checked={formData.instant_delivery}
                  onCheckedChange={(checked) => setFormData(prev => ({ ...prev, instant_delivery: checked }))}
                />
                <Label htmlFor="instant_delivery_multi">Entrega Automática</Label>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Coupons Section - Only show when editing */}
        {isEditing && id && (
          <CouponsSection productId={id} />
        )}

        {/* Status */}
        <Card className="bg-card border-border">
          <CardContent className="p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-semibold">Produto Ativo</h3>
                <p className="text-sm text-muted-foreground">
                  Produtos inativos não aparecem na loja
                </p>
              </div>
              <Switch
                checked={formData.is_active}
                onCheckedChange={(checked) => setFormData(prev => ({ ...prev, is_active: checked }))}
              />
            </div>
            
            <div className="border-t border-border pt-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-destructive">Estoque Esgotado</h3>
                  <p className="text-sm text-muted-foreground">
                    Quando ativo, o produto aparece com imagem embaçada e sem botões de compra
                  </p>
                </div>
                <Switch
                  checked={formData.is_sold_out}
                  onCheckedChange={(checked) => setFormData(prev => ({ ...prev, is_sold_out: checked }))}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Submit */}
        <div className="flex gap-4 justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate('/admin/products')}
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            className="btn-glow"
            disabled={isUploading || createProduct.isPending || updateProduct.isPending}
          >
            {isUploading ? 'Enviando...' : isEditing ? 'Salvar Alterações' : 'Criar Produto'}
          </Button>
        </div>
      </form>

      {/* Confirm delete offer dialog */}
      <ConfirmDeleteDialog
        open={offerToDeleteIndex !== null}
        onOpenChange={(open) => !open && setOfferToDeleteIndex(null)}
        onConfirm={confirmRemoveOffer}
        title="Excluir oferta?"
        description="Esta oferta e seu estoque de contas serão removidos."
        confirmText="Excluir"
      />
    </main>
  );
};

export default ProductForm;