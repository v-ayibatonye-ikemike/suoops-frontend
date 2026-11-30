export type SourcingChannel = "1688" | "taobao" | "weidian";

export interface ProductPrice {
  display_amount: number | null;
  original_amount: number | null;
  promotion_amount: number | null;
}

export interface SourcingProduct {
  id: string;
  channel: SourcingChannel;
  title: { original: string; translated: string | null };
  price: ProductPrice;
}

export interface SourcingVariant {
  sku_id: string;
  price: ProductPrice;
  stock: number | null;
  min_order_quantity: number | null;
  attributes: { name: string; value: string }[];
}

export interface ProductDetail extends SourcingProduct {
  variants: SourcingVariant[];
}

export interface SearchResult {
  channel: SourcingChannel;
  page: number;
  page_size: number;
  total: number;
  items: SourcingProduct[];
  request_id: string | null;
}

export interface DetailResult {
  product: ProductDetail;
  request_id: string | null;
}

export interface SourcingStatus {
  available: boolean;
  message: string;
}
