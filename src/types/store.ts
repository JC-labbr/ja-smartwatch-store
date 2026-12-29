export interface ProductVariation {
  id: number;
  product_id: number;
  variation_name: string;
  sku: string | null;
  stock_quantity: number;
  min_stock_alert: number;
  extra_price: number | string;
}

export interface Product {
  id: number;
  name: string;
  slug: string;
  category: string;
  description: string | null;
  cost_price: number | string;
  sale_price: number | string;
  promo_price: number | string | null;
  supplier_name?: string | null;
  is_active: boolean;
  images: string[];
  variations: ProductVariation[];
}

export interface CartItem {
  product_id: number;
  product_name: string;
  variation_id: number;
  variation_name: string;
  unit_price: number;
  quantity: number;
  max_stock: number;
  image: string;
}