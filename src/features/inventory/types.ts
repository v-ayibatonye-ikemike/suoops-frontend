import type { ItemOptionsFields } from "@/features/item-options/types";
/**
 * TypeScript types for Inventory API.
 * 
 * These types match the Pydantic schemas in the backend.
 */

// Product Category Types
export interface ProductCategory {
  id: number;
  name: string;
  description?: string | null;
  color?: string | null;
  is_active: boolean;
  pack_price?: number | null;
  product_count: number;
}

export interface ProductCategoryCreate {
  name: string;
  description?: string | null;
  color?: string | null;
  is_active?: boolean;
  pack_price?: number | null;
}

export interface ProductCategoryUpdate {
  name?: string;
  description?: string | null;
  color?: string | null;
  is_active?: boolean;
  pack_price?: number | null;
}

// Product Types
export type FulfilmentType = "physical" | "service" | "digital" | "stay";

/** Stay (shortlet/hotel unit) fields. Money is in naira; `stay_address`/`stay_directions` are private. */
export interface StayFields {
  weekend_price?: number | string | null;
  units_available?: number | null;
  min_nights?: number | null;
  max_nights?: number | null;
  max_guests?: number | null;
  check_in_time?: string | null;
  check_out_time?: string | null;
  cleaning_fee?: number | string | null;
  caution_fee?: number | string | null;
  house_rules?: string | null;
  stay_address?: string | null;
  stay_directions?: string | null;
}

export interface Product extends StayFields, ItemOptionsFields {
  id: number;
  sku: string;
  name: string;
  description?: string | null;
  barcode?: string | null;
  category_id?: number | null;
  category_name?: string | null;
  cost_price?: number | null;
  selling_price: number;
  quantity_in_stock: number;
  reorder_level: number;
  reorder_quantity: number;
  unit: string;
  is_active: boolean;
  track_stock: boolean;
  fulfilment_type: FulfilmentType;
  duration_minutes?: number | null;
  /** Services only: remind the customer to rebook this many weeks later (null = off). */
  rebook_after_weeks?: number | null;
  image_url?: string | null;
  storefront_featured?: boolean;
  storefront_discount_percent?: number;
  storefront_bundle_label?: string | null;
  is_low_stock: boolean;
  is_out_of_stock: boolean;
  stock_value?: number | null;
  profit_margin?: number | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface ProductCreate extends StayFields, ItemOptionsFields {
  sku: string;
  name: string;
  description?: string | null;
  barcode?: string | null;
  category_id?: number | null;
  cost_price?: number | null;
  selling_price: number;
  quantity_in_stock?: number;
  reorder_level?: number;
  reorder_quantity?: number;
  unit?: string;
  track_stock?: boolean;
  fulfilment_type?: FulfilmentType;
  duration_minutes?: number | null;
  /** Services only: remind the customer to rebook this many weeks later (null = off). */
  rebook_after_weeks?: number | null;
  image_url?: string | null;
}

export interface ProductUpdate extends StayFields, ItemOptionsFields {
  sku?: string;
  name?: string;
  description?: string | null;
  barcode?: string | null;
  category_id?: number | null;
  cost_price?: number | null;
  selling_price?: number;
  quantity_in_stock?: number;
  reorder_level?: number;
  reorder_quantity?: number;
  unit?: string;
  track_stock?: boolean;
  is_active?: boolean;
  fulfilment_type?: FulfilmentType;
  duration_minutes?: number | null;
  /** Services only: remind the customer to rebook this many weeks later (null = off). */
  rebook_after_weeks?: number | null;
  image_url?: string | null;
}

export interface ProductListResponse {
  products: Product[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

// Stock Movement Types
export type StockMovementType = 
  | "purchase" 
  | "sale" 
  | "adjustment" 
  | "return_in" 
  | "return_out" 
  | "transfer" 
  | "opening";

export interface StockMovement {
  id: number;
  product_id: number;
  product_name?: string | null;
  product_sku?: string | null;
  movement_type: StockMovementType;
  quantity: number;
  quantity_before: number;
  quantity_after: number;
  unit_cost?: number | null;
  total_cost?: number | null;
  reference_type?: string | null;
  reference_id?: string | null;
  reason?: string | null;
  notes?: string | null;
  created_at: string;
  created_by?: string | null;
}

export interface StockAdjustmentCreate {
  product_id: number;
  quantity: number;
  movement_type?: StockMovementType;
  reason?: string | null;
  notes?: string | null;
  unit_cost?: number | null;
}

export interface StockMovementListResponse {
  movements: StockMovement[];
  total: number;
  page: number;
  page_size: number;
}

// Supplier Types
export interface Supplier {
  id: number;
  name: string;
  contact_name?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  notes?: string | null;
  is_active: boolean;
  created_at?: string | null;
}

export interface SupplierCreate {
  name: string;
  contact_name?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  notes?: string | null;
}

export interface SupplierUpdate {
  name?: string;
  contact_name?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  notes?: string | null;
  is_active?: boolean;
}

// Analytics Types
export interface InventorySummary {
  total_products: number;
  active_products: number;
  low_stock_count: number;
  out_of_stock_count: number;
  total_stock_value: number;
  total_potential_revenue: number;
  categories_count: number;
}

export interface LowStockAlert {
  product_id: number;
  product_name: string;
  sku: string;
  current_stock: number;
  reorder_level: number;
  reorder_quantity: number;
  unit: string;
}

export interface PurchaseOrder {
  id: number;
  order_number: string;
  status: "draft" | "pending" | "confirmed" | "received" | "cancelled";
  supplier_id: number | null;
  supplier_name: string | null;
  total_amount: number | string | null;
  expense_id: number | null;
  lines: Array<{
    product_id: number;
    product_name: string;
    quantity: number;
    quantity_received: number;
    unit_cost: number | string | null;
  }>;
}

export interface PurchaseOrderList {
  orders: PurchaseOrder[];
  total: number;
  page: number;
  page_size: number;
}

export interface PurchaseExpense {
  amount: number;
  expense_date: string;
  description: string;
  merchant: string;
  category: "supplies";
}
