export interface Product {
  id: string;
  name: string;
  description: string;
  fullDescription?: string;
  price: number;
  originalPrice?: number;
  discountPercent?: number;
  image: string;
  category: string;
  badge?: string;
  badgeColor?: 'primary' | 'accent' | 'warning' | 'destructive';
  stock: number;
  sold: number;
  instantDelivery?: boolean;
  features?: string[];
  isSoldOut?: boolean;
  offerName?: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface Review {
  id: string;
  productId: string;
  userName: string;
  rating: number;
  comment: string;
  date: string;
  helpful: number;
}
