import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Upload, X, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useProduct, useCreateProduct, useUpdateProduct, uploadProductImage, ProductInput, ProductOffer } from '@/hooks/useProducts';
import { useAuth } from '@/hooks/useAuth';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import CouponsSection from '@/components/admin/CouponsSection';
import AccountsStockSection from '@/components/admin/AccountsStockSection';
import { ImageCropModal } from '@/components/ImageCropModal';
import { PRODUCT_CATEGORIES } from '@/constants/categories';
import { useAdminCategories } from '@/hooks/useCategories';
import ConfirmDeleteDialog from '@/components/ConfirmDeleteDialog';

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
  
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string>('');
  const [isUploading, setIsUploading] = useState(false);
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [rawImageSrc, setRawImageSrc] = useState<string>('');
  
  // Price display values (formatted)
  const [priceDisplay, setPriceDisplay] = useState('');
  const [originalPriceDisplay, setOriginalPriceDisplay] = useState('');
  
  // Offers state
  const [offers, setOffers] = useState<ProductOffer[]>([]);
  const [offerPriceDisplays, setOfferPriceDisplays] = useState<string[]>([]);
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

  useEffect(() => {
    if (isEditing && existingProduct) {
      setFormData({
        name: existingProduct.name,
        description: existingProduct.full_description || existingProduct.description || '',
        price: existingProduct.price,
        original_price: existingProduct.original_price || undefined,
        discount_percent: existingProduct.discount_percent || undefined,
        image_url: existingProduct.image_url || '',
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
      
      if (existingProduct.image_url) {
        setImagePreview(existingProduct.image_url);
      }
      
      // Set offers
      const existingOffers = existingProduct.offers || [];
      setOffers(existingOffers);
      setOfferPriceDisplays(existingOffers.map(o => formatPriceInput(o.price)));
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
    setOffers((prev) => [...prev, { name: '', price: 0, stock: 0 }]);
    setOfferPriceDisplays((prev) => [...prev, '']);
  };

  // Remove offer (confirm first)
  const confirmRemoveOffer = () => {
    if (offerToDeleteIndex === null) return;
    setOffers((prev) => prev.filter((_, i) => i !== offerToDeleteIndex));
    setOfferPriceDisplays((prev) => prev.filter((_, i) => i !== offerToDeleteIndex));
    setOfferToDeleteIndex(null);
  };

  // Update offer
  const updateOffer = (index: number, field: keyof ProductOffer, value: string | number) => {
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
    updateOffer(index, 'price', parsePriceInput(cleaned));
  };

  // Format offer price on blur
  const handleOfferPriceBlur = (index: number) => {
    if (offers[index].price > 0) {
      const newDisplays = [...offerPriceDisplays];
      newDisplays[index] = formatPriceInput(offers[index].price);
      setOfferPriceDisplays(newDisplays);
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
    const file = new File([croppedBlob], 'cropped-image.jpg', { type: 'image/jpeg' });
    setImageFile(file);
    const previewUrl = URL.createObjectURL(croppedBlob);
    setImagePreview(previewUrl);
  };

  const removeImage = () => {
    setImageFile(null);
    setImagePreview('');
    setFormData(prev => ({ ...prev, image_url: '' }));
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
      let imageUrl = formData.image_url;
      
      if (imageFile) {
        imageUrl = await uploadProductImage(imageFile);
      }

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

      const productData = {
        ...formData,
        image_url: imageUrl || null,
        full_description: formData.description,
        has_multiple_offers: formData.has_multiple_offers,
        stock: syncedStock,
        offers: formData.has_multiple_offers ? syncedOffers : [],
        auto_chat_message: formData.auto_chat_message || null,
        // If multiple offers, use the lowest price as the base price
        price: formData.has_multiple_offers && syncedOffers.length > 0 
          ? Math.min(...syncedOffers.map(o => o.price)) 
          : formData.price,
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
        {/* Image Upload */}
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="text-lg">Imagem do Produto</CardTitle>
            <p className="text-sm text-muted-foreground">Tamanho recomendado: 1600x900 pixels (16:9 retangular)</p>
          </CardHeader>
          <CardContent>
            {imagePreview ? (
              <div className="relative w-full max-w-xl">
                <img
                  src={imagePreview}
                  alt="Preview"
                  className="w-full product-image object-cover rounded-lg"
                />
                <Button
                  type="button"
                  variant="destructive"
                  size="icon"
                  className="absolute top-2 right-2"
                  onClick={removeImage}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center w-full max-w-xl product-image border-2 border-dashed border-border rounded-lg cursor-pointer hover:border-primary/50 transition-colors">
                <Upload className="h-8 w-8 text-muted-foreground mb-2" />
                <span className="text-sm text-muted-foreground">
                  Clique para fazer upload
                </span>
                <span className="text-xs text-muted-foreground mt-1">
                  1600 x 900 pixels (16:9)
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  className="hidden"
                />
              </label>
            )}
            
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
                placeholder="Descrição completa do produto com emojis, formatação, etc..."
                className="bg-secondary mt-1 min-h-[200px] whitespace-pre-wrap"
                rows={10}
              />
              <p className="text-xs text-muted-foreground mt-1">
                Dica: Use emojis 🎁 e quebras de linha para formatar sua descrição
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
                  
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="md:col-span-1">
                      <Label>Nome da Oferta *</Label>
                      <Input
                        value={offer.name}
                        onChange={(e) => updateOffer(index, 'name', e.target.value)}
                        placeholder="Ex: 100 Créditos"
                        className="bg-background mt-1"
                      />
                    </div>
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