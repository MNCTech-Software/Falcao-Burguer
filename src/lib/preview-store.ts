import type {
  AddonDTO,
  CategoryWithProductsDTO,
  OrderDTO,
  OrderItemPayload,
  OrderStatus,
  PaymentMethod,
  PickupType,
  ProductDTO,
  StoreConfigDTO,
} from "@/types/menu";
import {
  DEFAULT_PREVIEW_ADDONS,
  DEFAULT_PREVIEW_ADMIN_PIN,
  DEFAULT_PREVIEW_CATEGORIES,
  DEFAULT_PREVIEW_STORE,
} from "@/lib/preview-data";
import { getStartOfDayInSaoPaulo } from "@/lib/format";
import {
  buildOrderWhatsAppMessage,
  buildOrderWhatsAppUrl,
} from "@/lib/whatsapp";

export const IS_STATIC_PREVIEW =
  process.env.NEXT_PUBLIC_STATIC_PREVIEW === "true";

export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export function assetPath(path: string): string {
  if (!path.startsWith("/")) return path;
  if (!BASE_PATH || path.startsWith(`${BASE_PATH}/`)) return path;
  return `${BASE_PATH}${path}`;
}

const KEYS = {
  store: "falcao_preview_store_v1",
  categories: "falcao_preview_categories_v1",
  addons: "falcao_preview_addons_v1",
  orders: "falcao_preview_orders_v1",
  orderSeq: "falcao_preview_order_seq_v1",
  adminAuth: "falcao_preview_admin_auth_v1",
} as const;

interface MemoryState {
  store: StoreConfigDTO;
  categories: CategoryWithProductsDTO[];
  addons: AddonDTO[];
  orders: OrderDTO[];
  orderSeq: number;
  adminAuth: boolean;
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

const memoryFallback: MemoryState = {
  store: clone(DEFAULT_PREVIEW_STORE),
  categories: clone(DEFAULT_PREVIEW_CATEGORIES),
  addons: clone(DEFAULT_PREVIEW_ADDONS),
  orders: [],
  orderSeq: 0,
  adminAuth: false,
};

function readStorage<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return clone(fallback);
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return clone(fallback);
    return JSON.parse(raw) as T;
  } catch {
    return clone(fallback);
  }
}

function writeStorage<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // fallback em memória continua ativo
  }
}

function sortProducts(products: ProductDTO[]): ProductDTO[] {
  return [...products].sort((a, b) => {
    if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
    return a.name.localeCompare(b.name, "pt-BR");
  });
}

export function previewGetStore(includePin = false): StoreConfigDTO {
  const stored = readStorage<StoreConfigDTO>(KEYS.store, memoryFallback.store);
  memoryFallback.store = clone(stored);
  if (includePin) {
    return {
      ...stored,
      adminPin: stored.adminPin ?? DEFAULT_PREVIEW_ADMIN_PIN,
    };
  }
  const rest = { ...stored };
  delete rest.adminPin;
  return rest;
}

export function previewUpdateStore(
  payload: Partial<StoreConfigDTO>
): StoreConfigDTO {
  const current = previewGetStore(true);
  const next: StoreConfigDTO = {
    ...current,
    ...(typeof payload.name === "string" && payload.name.trim()
      ? { name: payload.name.trim() }
      : {}),
    ...(typeof payload.whatsappNumber === "string" &&
    payload.whatsappNumber.trim()
      ? { whatsappNumber: payload.whatsappNumber.replace(/\D/g, "") }
      : {}),
    ...(typeof payload.address === "string" && payload.address.trim()
      ? { address: payload.address.trim() }
      : {}),
    ...(typeof payload.openingHours === "string" && payload.openingHours.trim()
      ? { openingHours: payload.openingHours.trim() }
      : {}),
    ...(typeof payload.isOpen === "boolean" ? { isOpen: payload.isOpen } : {}),
    ...(typeof payload.prepTimeMinutes === "number" &&
    payload.prepTimeMinutes > 0
      ? { prepTimeMinutes: Math.round(payload.prepTimeMinutes) }
      : {}),
    ...(typeof payload.adminPin === "string" &&
    /^\d{4,6}$/.test(payload.adminPin.trim())
      ? { adminPin: payload.adminPin.trim() }
      : {}),
  };

  memoryFallback.store = clone(next);
  writeStorage(KEYS.store, next);
  return next;
}

export function previewIsAuthenticated(): boolean {
  if (typeof window === "undefined") return memoryFallback.adminAuth;
  try {
    return window.sessionStorage.getItem(KEYS.adminAuth) === "1";
  } catch {
    return memoryFallback.adminAuth;
  }
}

export function previewAuthenticate(pin: string): {
  ok: boolean;
  error?: string;
} {
  const trimmed = pin.trim();
  if (!trimmed) {
    return { ok: false, error: "Informe o PIN de acesso." };
  }
  const store = previewGetStore(true);
  const expectedPin = store.adminPin ?? DEFAULT_PREVIEW_ADMIN_PIN;
  if (trimmed !== expectedPin) {
    return { ok: false, error: "PIN incorreto. Tente novamente." };
  }
  memoryFallback.adminAuth = true;
  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.setItem(KEYS.adminAuth, "1");
    } catch {
      // ignora
    }
  }
  return { ok: true };
}

export function previewLogout(): void {
  memoryFallback.adminAuth = false;
  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.removeItem(KEYS.adminAuth);
    } catch {
      // ignora
    }
  }
}

export function previewGetCategories(): CategoryWithProductsDTO[] {
  const cats = readStorage<CategoryWithProductsDTO[]>(
    KEYS.categories,
    memoryFallback.categories
  );
  memoryFallback.categories = clone(cats);
  return cats
    .map((cat) => ({
      ...cat,
      products: sortProducts(cat.products),
    }))
    .sort((a, b) => a.order - b.order);
}

function saveCategories(categories: CategoryWithProductsDTO[]): void {
  memoryFallback.categories = clone(categories);
  writeStorage(KEYS.categories, categories);
}

export function previewGetAddons(includeInactive = false): AddonDTO[] {
  const addons = readStorage<AddonDTO[]>(KEYS.addons, memoryFallback.addons);
  memoryFallback.addons = clone(addons);
  const filtered = includeInactive
    ? addons
    : addons.filter((a) => a.isAvailable);
  return [...filtered].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

function saveAddons(addons: AddonDTO[]): void {
  memoryFallback.addons = clone(addons);
  writeStorage(KEYS.addons, addons);
}

export function previewGetMenu(includeInactive = false): {
  store: StoreConfigDTO;
  categories: CategoryWithProductsDTO[];
  addons: AddonDTO[];
} {
  const store = previewGetStore(false);
  const allCategories = previewGetCategories();
  const categories = includeInactive
    ? allCategories
    : allCategories.filter((c) => c.active);
  const addons = previewGetAddons(includeInactive);
  return { store, categories, addons };
}

export function previewCreateProduct(input: {
  name: string;
  description: string;
  price: number;
  imageUrl: string;
  categoryId: string;
  isFeatured: boolean;
  isAvailable: boolean;
  removableIngredients: string[];
}): { ok: true; product: ProductDTO } | { ok: false; error: string } {
  if (!input.name.trim()) {
    return { ok: false, error: "Informe o nome do produto." };
  }
  if (!Number.isFinite(input.price) || input.price < 0) {
    return { ok: false, error: "Informe um preço válido." };
  }

  const categories = previewGetCategories();
  const targetCat = categories.find((c) => c.id === input.categoryId);
  if (!targetCat) {
    return { ok: false, error: "Selecione uma categoria válida." };
  }

  const product: ProductDTO = {
    id: `prod-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: input.name.trim(),
    description: input.description.trim(),
    price: Math.round(input.price * 100) / 100,
    imageUrl:
      input.imageUrl.trim() ||
      "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=900&q=80",
    categoryId: targetCat.id,
    isFeatured: Boolean(input.isFeatured),
    isAvailable: Boolean(input.isAvailable),
    removableIngredients: input.removableIngredients,
  };

  targetCat.products = sortProducts([...targetCat.products, product]);
  saveCategories(categories);
  return { ok: true, product };
}

export function previewUpdateProduct(
  productId: string,
  patch: Partial<Omit<ProductDTO, "id">>
): { ok: true; product: ProductDTO } | { ok: false; error: string } {
  const categories = previewGetCategories();
  let found: ProductDTO | null = null;
  let oldCategoryId: string | null = null;

  for (const cat of categories) {
    const match = cat.products.find((p) => p.id === productId);
    if (match) {
      found = match;
      oldCategoryId = cat.id;
      break;
    }
  }

  if (!found || !oldCategoryId) {
    return { ok: false, error: "Produto não encontrado." };
  }

  if (
    patch.price !== undefined &&
    (!Number.isFinite(patch.price) || patch.price < 0)
  ) {
    return { ok: false, error: "Informe um preço válido." };
  }

  const nextCategoryId = patch.categoryId ?? oldCategoryId;
  const targetCat = categories.find((c) => c.id === nextCategoryId);
  if (!targetCat) {
    return { ok: false, error: "Categoria inválida." };
  }

  const updated: ProductDTO = {
    ...found,
    ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
    ...(patch.description !== undefined
      ? { description: patch.description.trim() }
      : {}),
    ...(patch.price !== undefined
      ? { price: Math.round(patch.price * 100) / 100 }
      : {}),
    ...(patch.imageUrl !== undefined
      ? { imageUrl: patch.imageUrl.trim() }
      : {}),
    ...(patch.isAvailable !== undefined
      ? { isAvailable: patch.isAvailable }
      : {}),
    ...(patch.isFeatured !== undefined ? { isFeatured: patch.isFeatured } : {}),
    ...(patch.removableIngredients !== undefined
      ? { removableIngredients: patch.removableIngredients }
      : {}),
    categoryId: nextCategoryId,
  };

  for (const cat of categories) {
    if (cat.id === oldCategoryId) {
      cat.products = cat.products.filter((p) => p.id !== productId);
    }
  }
  targetCat.products = sortProducts([...targetCat.products, updated]);
  saveCategories(categories);
  return { ok: true, product: updated };
}

export function previewDeleteProduct(productId: string): {
  ok: boolean;
  error?: string;
} {
  const categories = previewGetCategories();
  let removed = false;
  for (const cat of categories) {
    const before = cat.products.length;
    cat.products = cat.products.filter((p) => p.id !== productId);
    if (cat.products.length < before) removed = true;
  }
  if (!removed) {
    return { ok: false, error: "Produto não encontrado." };
  }
  saveCategories(categories);
  return { ok: true };
}

export function previewCreateAddon(input: {
  name: string;
  price: number;
  isAvailable: boolean;
}): { ok: true; addon: AddonDTO } | { ok: false; error: string } {
  if (!input.name.trim()) {
    return { ok: false, error: "Informe o nome do adicional." };
  }
  if (!Number.isFinite(input.price) || input.price < 0) {
    return { ok: false, error: "Informe um preço válido." };
  }
  const addons = previewGetAddons(true);
  const addon: AddonDTO = {
    id: `addon-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: input.name.trim(),
    price: Math.round(input.price * 100) / 100,
    isAvailable: Boolean(input.isAvailable),
  };
  saveAddons([...addons, addon]);
  return { ok: true, addon };
}

export function previewUpdateAddon(
  addonId: string,
  patch: Partial<Omit<AddonDTO, "id">>
): { ok: true; addon: AddonDTO } | { ok: false; error: string } {
  const addons = previewGetAddons(true);
  const idx = addons.findIndex((a) => a.id === addonId);
  if (idx === -1) {
    return { ok: false, error: "Adicional não encontrado." };
  }
  if (
    patch.price !== undefined &&
    (!Number.isFinite(patch.price) || patch.price < 0)
  ) {
    return { ok: false, error: "Informe um preço válido." };
  }
  const updated: AddonDTO = {
    ...addons[idx],
    ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
    ...(patch.price !== undefined
      ? { price: Math.round(patch.price * 100) / 100 }
      : {}),
    ...(patch.isAvailable !== undefined
      ? { isAvailable: patch.isAvailable }
      : {}),
  };
  addons[idx] = updated;
  saveAddons(addons);
  return { ok: true, addon: updated };
}

export function previewDeleteAddon(addonId: string): {
  ok: boolean;
  error?: string;
} {
  const addons = previewGetAddons(true);
  const next = addons.filter((a) => a.id !== addonId);
  if (next.length === addons.length) {
    return { ok: false, error: "Adicional não encontrado." };
  }
  saveAddons(next);
  return { ok: true };
}

export function previewGetOrders(scope: "today" | "all" = "today"): OrderDTO[] {
  const orders = readStorage<OrderDTO[]>(KEYS.orders, memoryFallback.orders);
  memoryFallback.orders = clone(orders);
  const startOfToday = getStartOfDayInSaoPaulo().getTime();
  const filtered =
    scope === "all"
      ? orders
      : orders.filter((o) => new Date(o.createdAt).getTime() >= startOfToday);
  return [...filtered].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export function previewCreateOrder(input: {
  customerName: string;
  customerPhone: string;
  pickupType: PickupType;
  scheduledTime: string | null;
  paymentMethod: PaymentMethod;
  changeFor: number | null;
  items: {
    productId: string;
    quantity: number;
    addonIds: string[];
    removedIngredients: string[];
    notes: string;
  }[];
}):
  | {
      ok: true;
      order: OrderDTO;
      whatsappUrl: string;
      whatsappMessage: string;
    }
  | { ok: false; error: string } {
  const store = previewGetStore(false);
  if (!store.isOpen) {
    return {
      ok: false,
      error: `A loja está fechada no momento. Funcionamento: ${store.openingHours}`,
    };
  }

  const customerName = input.customerName.trim();
  const customerPhone = input.customerPhone.trim();
  if (customerName.length < 2) {
    return { ok: false, error: "Informe seu nome para a retirada." };
  }
  if (customerPhone.replace(/\D/g, "").length < 10) {
    return { ok: false, error: "Informe um número de WhatsApp válido com DDD." };
  }
  if (input.pickupType === "SCHEDULED" && !input.scheduledTime) {
    return { ok: false, error: "Selecione o horário desejado para retirada." };
  }
  if (input.items.length === 0) {
    return { ok: false, error: "Sua sacola está vazia." };
  }

  const allProducts = previewGetCategories().flatMap((c) => c.products);
  const allAddons = previewGetAddons(true);
  const productMap = new Map(allProducts.map((p) => [p.id, p]));
  const addonMap = new Map(allAddons.map((a) => [a.id, a]));

  const validatedItems: OrderItemPayload[] = [];
  let totalAmount = 0;

  for (const item of input.items) {
    const product = productMap.get(item.productId);
    if (!product) {
      return {
        ok: false,
        error: "Um dos itens da sacola não foi encontrado no cardápio.",
      };
    }
    if (!product.isAvailable) {
      return {
        ok: false,
        error: `"${product.name}" esgotou hoje. Remova-o da sacola para continuar.`,
      };
    }

    const quantity = Math.max(1, Math.min(50, Math.floor(item.quantity || 1)));
    const selectedAddons = item.addonIds
      .map((id) => addonMap.get(id))
      .filter((a): a is AddonDTO => Boolean(a && a.isAvailable))
      .map((a) => ({ id: a.id, name: a.name, price: a.price }));

    const addonsUnitSum = selectedAddons.reduce((sum, a) => sum + a.price, 0);
    totalAmount += (product.price + addonsUnitSum) * quantity;

    validatedItems.push({
      productId: product.id,
      productName: product.name,
      quantity,
      unitPrice: product.price,
      addons: selectedAddons,
      removedIngredients: item.removedIngredients
        .map((x) => x.trim())
        .filter(Boolean),
      notes: item.notes.trim().slice(0, 200),
    });
  }

  totalAmount = Math.round(totalAmount * 100) / 100;

  if (input.changeFor !== null && input.changeFor < totalAmount) {
    return {
      ok: false,
      error: "O valor para troco deve ser maior ou igual ao total do pedido.",
    };
  }

  const orders = readStorage<OrderDTO[]>(KEYS.orders, memoryFallback.orders);
  const currentSeq = readStorage<number>(KEYS.orderSeq, memoryFallback.orderSeq);
  const maxExisting = orders.reduce(
    (max, o) => (o.orderNumber > max ? o.orderNumber : max),
    0
  );
  const orderNumber = Math.max(currentSeq, maxExisting) + 1;

  const order: OrderDTO = {
    id: `ord-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    orderNumber,
    customerName,
    customerPhone,
    pickupType: input.pickupType,
    scheduledTime: input.pickupType === "SCHEDULED" ? input.scheduledTime : null,
    paymentMethod: input.paymentMethod,
    changeFor: input.paymentMethod === "CASH" ? input.changeFor : null,
    items: validatedItems,
    totalAmount,
    status: "NEW",
    createdAt: new Date().toISOString(),
  };

  const nextOrders = [order, ...orders];
  memoryFallback.orders = clone(nextOrders);
  memoryFallback.orderSeq = orderNumber;
  writeStorage(KEYS.orders, nextOrders);
  writeStorage(KEYS.orderSeq, orderNumber);

  const whatsappMessage = buildOrderWhatsAppMessage({
    storeName: store.name,
    orderNumber: order.orderNumber,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    pickupType: order.pickupType,
    scheduledTime: order.scheduledTime,
    prepTimeMinutes: store.prepTimeMinutes,
    items: order.items,
    totalAmount: order.totalAmount,
    paymentMethod: order.paymentMethod,
    changeFor: order.changeFor,
  });

  const whatsappUrl = buildOrderWhatsAppUrl(
    store.whatsappNumber,
    whatsappMessage
  );

  return {
    ok: true,
    order,
    whatsappUrl,
    whatsappMessage,
  };
}

export function previewUpdateOrderStatus(
  orderId: string,
  status: OrderStatus
): boolean {
  const orders = readStorage<OrderDTO[]>(KEYS.orders, memoryFallback.orders);
  let found = false;
  const next = orders.map((o) => {
    if (o.id === orderId) {
      found = true;
      return { ...o, status };
    }
    return o;
  });
  if (!found) return false;
  memoryFallback.orders = clone(next);
  writeStorage(KEYS.orders, next);
  return true;
}
