export interface StoreConfigDTO {
  id: number;
  name: string;
  whatsappNumber: string;
  address: string;
  openingHours: string;
  isOpen: boolean;
  prepTimeMinutes: number;
  adminPin?: string;
}

export interface ProductDTO {
  id: string;
  name: string;
  description: string;
  price: number;
  imageUrl: string;
  isAvailable: boolean;
  isFeatured: boolean;
  categoryId: string;
  removableIngredients: string[];
}

export interface CategoryWithProductsDTO {
  id: string;
  name: string;
  order: number;
  active: boolean;
  products: ProductDTO[];
}

export interface AddonDTO {
  id: string;
  name: string;
  price: number;
  isAvailable: boolean;
}

export interface CartAddonItem {
  id: string;
  name: string;
  price: number;
}

export interface CartItem {
  cartItemId: string;
  productId: string;
  productName: string;
  imageUrl: string;
  unitPrice: number;
  quantity: number;
  addons: CartAddonItem[];
  removedIngredients: string[];
  notes: string;
}

export interface OrderItemPayload {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  addons: CartAddonItem[];
  removedIngredients: string[];
  notes: string;
}

export type PickupType = "ASAP" | "SCHEDULED";
export type PaymentMethod = "PIX" | "CARD" | "CASH";
export type OrderStatus = "NEW" | "PREPARING" | "READY" | "DELIVERED" | "CANCELED";

export interface OrderDTO {
  id: string;
  orderNumber: number;
  customerName: string;
  customerPhone: string;
  pickupType: PickupType;
  scheduledTime: string | null;
  paymentMethod: PaymentMethod;
  changeFor: number | null;
  items: OrderItemPayload[];
  totalAmount: number;
  status: OrderStatus;
  createdAt: string;
}
