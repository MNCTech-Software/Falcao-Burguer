"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Clock,
  Flame,
  Lock,
  MapPin,
  Plus,
  ShoppingBag,
  Sparkles,
  Store,
} from "lucide-react";
import type {
  AddonDTO,
  CartItem,
  CategoryWithProductsDTO,
  ProductDTO,
  StoreConfigDTO,
} from "@/types/menu";
import { formatCurrency } from "@/lib/format";
import {
  IS_STATIC_PREVIEW,
  assetPath,
  previewGetMenu,
} from "@/lib/preview-store";
import { ProductModal } from "@/components/ProductModal";
import { CheckoutDrawer } from "@/components/CheckoutDrawer";

interface MenuClientProps {
  initialStore: StoreConfigDTO;
  initialCategories: CategoryWithProductsDTO[];
  initialAddons: AddonDTO[];
}

export function MenuClient({
  initialStore,
  initialCategories,
  initialAddons,
}: MenuClientProps) {
  const [store, setStore] = useState<StoreConfigDTO>(initialStore);
  const [categories, setCategories] =
    useState<CategoryWithProductsDTO[]>(initialCategories);
  const [addons, setAddons] = useState<AddonDTO[]>(initialAddons);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<{
    product: ProductDTO;
    categoryName: string;
  } | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [activeNavId, setActiveNavId] = useState<string>("sec-destaques");
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Atualiza status da loja / disponibilidade ao retornar à aba
  const refreshMenu = useCallback(async () => {
    if (IS_STATIC_PREVIEW) {
      const data = previewGetMenu(false);
      setStore(data.store);
      setCategories(data.categories);
      setAddons(data.addons);
      return;
    }

    try {
      const res = await fetch("/api/menu", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data.store) setStore(data.store);
      if (Array.isArray(data.categories)) setCategories(data.categories);
      if (Array.isArray(data.addons)) setAddons(data.addons);
    } catch {
      // mantém dados atuais em caso de queda temporária de rede
    }
  }, []);

  useEffect(() => {
    if (IS_STATIC_PREVIEW) {
      void refreshMenu();
    }
    const onFocus = () => void refreshMenu();
    const onStorage = () => {
      if (IS_STATIC_PREVIEW) void refreshMenu();
    };
    window.addEventListener("focus", onFocus);
    window.addEventListener("storage", onStorage);
    const interval = window.setInterval(() => void refreshMenu(), 45000);
    return () => {
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("storage", onStorage);
      window.clearInterval(interval);
    };
  }, [refreshMenu]);

  // Produtos em destaque
  const featuredProducts = useMemo(() => {
    const items: { product: ProductDTO; categoryName: string }[] = [];
    for (const cat of categories) {
      for (const prod of cat.products) {
        if (prod.isFeatured && prod.isAvailable) {
          items.push({ product: prod, categoryName: cat.name });
        }
      }
    }
    return items;
  }, [categories]);

  const navItems = useMemo(() => {
    const list: { id: string; label: string }[] = [];
    if (featuredProducts.length > 0) {
      list.push({ id: "sec-destaques", label: "Destaques" });
    }
    for (const cat of categories) {
      if (cat.products.length > 0) {
        list.push({ id: `sec-${cat.id}`, label: cat.name });
      }
    }
    return list;
  }, [featuredProducts.length, categories]);

  // Scroll spy para destacar categoria ativa na barra sticky
  useEffect(() => {
    if (navItems.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveNavId(entry.target.id);
          }
        }
      },
      { rootMargin: "-90px 0px -65% 0px", threshold: 0.05 }
    );

    for (const item of navItems) {
      const el = document.getElementById(item.id);
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, [navItems]);

  const handleScrollToSection = (sectionId: string) => {
    setActiveNavId(sectionId);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleAddToCart = (newItem: CartItem) => {
    setCart((prev) => [...prev, newItem]);
    setToastMessage(`${newItem.quantity}x ${newItem.productName} na sacola!`);
    window.setTimeout(() => setToastMessage(null), 2400);
  };

  const handleUpdateQuantity = (cartItemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.cartItemId === cartItemId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveItem = (cartItemId: string) => {
    setCart((prev) => prev.filter((item) => item.cartItemId !== cartItemId));
  };

  const handleClearCart = () => setCart([]);

  const cartSummary = useMemo(() => {
    let count = 0;
    let total = 0;
    for (const item of cart) {
      count += item.quantity;
      const addonsUnit = item.addons.reduce((s, a) => s + a.price, 0);
      total += (item.unitPrice + addonsUnit) * item.quantity;
    }
    return { count, total };
  }, [cart]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-28">
      <div className="mx-auto min-h-screen max-w-2xl bg-[#F8FAFC] shadow-[0_0_40px_rgba(0,0,0,0.06)]">
        {/* 1. HEADER COMPACTO & IMPACTANTE */}
        <header className="border-b-4 border-[#F27D16] border-t-4 bg-[#2B2B2B] text-white">
          <div className="px-4 py-5 sm:px-6">
            <div className="flex items-center gap-4">
              <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl border-2 border-[#F27D16] bg-[#18181B] shadow-md sm:h-20 sm:w-20">
                <img
                  src={assetPath("/logo.png")}
                  alt={store.name}
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                    {store.name}
                  </h1>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#F27D16]/20 px-2.5 py-0.5 text-[11px] font-bold text-[#FACC15]">
                    <Store className="h-3 w-3" />
                    Retirada no Local
                  </span>
                </div>

                <p className="mt-1 flex items-start gap-1.5 text-xs text-zinc-300 sm:text-sm">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F27D16]" />
                  <span className="line-clamp-2">{store.address}</span>
                </p>

                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-400">
                  <Clock className="h-3.5 w-3.5 shrink-0 text-[#FACC15]" />
                  <span>{store.openingHours}</span>
                </p>
              </div>
            </div>

            {/* Badge de Status em Tempo Real */}
            <div className="mt-4 flex items-center justify-between gap-2">
              {store.isOpen ? (
                <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/15 px-3.5 py-1.5 text-xs font-bold text-emerald-300 ring-1 ring-emerald-400/35 sm:text-sm">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
                  </span>
                  Aberto agora (Retirada em ~{store.prepTimeMinutes} min)
                </div>
              ) : (
                <div className="inline-flex items-center gap-2 rounded-full bg-red-500/20 px-3.5 py-1.5 text-xs font-bold text-red-300 ring-1 ring-red-400/40 sm:text-sm">
                  <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
                  Fechado no momento
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Banner de Loja Fechada */}
        {!store.isOpen && (
          <div className="mx-4 mt-4 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800 sm:mx-6">
            <p className="text-sm font-extrabold">
              No momento não estamos recebendo pedidos.
            </p>
            <p className="mt-1 text-xs text-red-700">
              Você pode navegar pelo cardápio normalmente. Nosso horário de
              funcionamento é:{" "}
              <strong className="font-bold">{store.openingHours}</strong>.
            </p>
          </div>
        )}

        {/* 2. NAVEGAÇÃO HORIZONTAL STICKY DE CATEGORIAS */}
        <nav
          aria-label="Categorias do cardápio"
          className="sticky top-0 z-30 border-b border-zinc-200/90 bg-white/95 backdrop-blur-md"
        >
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto px-4 py-3 sm:px-6">
            {navItems.map((item) => {
              const active = activeNavId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleScrollToSection(item.id)}
                  className={`min-h-10 shrink-0 rounded-full px-4 text-sm font-bold transition active:scale-95 ${
                    active
                      ? "bg-[#F27D16] text-white shadow-sm shadow-orange-500/25"
                      : "bg-[#F8FAFC] text-[#2B2B2B] ring-1 ring-zinc-200 hover:bg-zinc-100"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </nav>

        {/* 3. CONTEÚDO DO CARDÁPIO */}
        <main className="space-y-8 px-4 py-6 sm:px-6">
          {/* Seção Destaques */}
          {featuredProducts.length > 0 && (
            <section id="sec-destaques" className="scroll-mt-20">
              <div className="mb-3 flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FACC15] text-[#18181B]">
                  <Sparkles className="h-4 w-4" />
                </span>
                <h2 className="text-lg font-extrabold text-[#18181B]">
                  Destaques do Falcão
                </h2>
              </div>

              <div className="no-scrollbar -mx-4 flex gap-3.5 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6">
                {featuredProducts.map(({ product, categoryName }) => (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() =>
                      setSelectedProduct({ product, categoryName })
                    }
                    className="group flex w-60 shrink-0 flex-col overflow-hidden rounded-2xl border border-zinc-200/90 bg-white text-left shadow-xs transition hover:border-[#F27D16]/60 hover:shadow-md active:scale-[0.98]"
                  >
                    <div className="relative h-36 w-full bg-zinc-200">
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                      <span className="absolute left-2.5 top-2.5 rounded-full bg-[#FACC15] px-2.5 py-0.5 text-[11px] font-extrabold text-[#18181B] shadow-xs">
                        ★ Mais pedido
                      </span>
                    </div>
                    <div className="flex flex-1 flex-col justify-between p-3.5">
                      <div>
                        <h3 className="line-clamp-1 text-base font-extrabold text-[#18181B]">
                          {product.name}
                        </h3>
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-zinc-500">
                          {product.description}
                        </p>
                      </div>
                      <div className="mt-3 flex items-center justify-between">
                        <span className="text-base font-extrabold text-[#F27D16]">
                          {formatCurrency(product.price)}
                        </span>
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F27D16] text-white shadow-xs">
                          <Plus className="h-5 w-5" />
                        </span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Seções de Categorias */}
          {categories.map((category) => {
            if (category.products.length === 0) return null;
            return (
              <section
                key={category.id}
                id={`sec-${category.id}`}
                className="scroll-mt-20"
              >
                <div className="mb-3.5 flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#18181B]">
                    <span className="h-5 w-1.5 rounded-full bg-[#F27D16]" />
                    {category.name}
                  </h2>
                  <span className="text-xs font-semibold text-zinc-400">
                    {category.products.length}{" "}
                    {category.products.length === 1 ? "item" : "itens"}
                  </span>
                </div>

                <div className="space-y-3">
                  {category.products.map((product) => {
                    const unavailable = !product.isAvailable;
                    return (
                      <button
                        key={product.id}
                        type="button"
                        disabled={unavailable}
                        onClick={() =>
                          setSelectedProduct({
                            product,
                            categoryName: category.name,
                          })
                        }
                        className={`flex w-full items-stretch gap-3.5 rounded-2xl border bg-white p-3 text-left transition ${
                          unavailable
                            ? "cursor-not-allowed border-zinc-200/70 opacity-60 grayscale-[40%]"
                            : "border-zinc-200/90 shadow-2xs hover:border-[#F27D16]/60 hover:shadow-sm active:scale-[0.99]"
                        }`}
                      >
                        {/* Texto à esquerda */}
                        <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
                          <div>
                            <div className="flex items-center gap-1.5">
                              <h3 className="text-base font-extrabold leading-snug text-[#18181B]">
                                {product.name}
                              </h3>
                              {product.isFeatured && !unavailable && (
                                <Flame className="h-4 w-4 shrink-0 text-[#F27D16]" />
                              )}
                            </div>
                            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-zinc-500 sm:text-sm">
                              {product.description}
                            </p>
                          </div>

                          <div className="mt-3 flex items-center justify-between gap-2">
                            <span className="text-base font-extrabold text-[#F27D16]">
                              {formatCurrency(product.price)}
                            </span>

                            {unavailable ? (
                              <span className="rounded-lg bg-zinc-200 px-2.5 py-1 text-[11px] font-extrabold uppercase text-zinc-600">
                                Esgotado hoje
                              </span>
                            ) : (
                              <span className="inline-flex min-h-9 items-center gap-1 rounded-xl bg-orange-50 px-3 text-xs font-extrabold text-[#F27D16]">
                                <Plus className="h-4 w-4" />
                                Adicionar
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Foto à direita */}
                        <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-xl bg-zinc-100 sm:h-32 sm:w-32">
                          <img
                            src={product.imageUrl}
                            alt={product.name}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </main>

        {/* Rodapé discreto + Acesso ao Painel do Chapeiro */}
        <footer className="mt-4 border-t border-zinc-200 bg-white px-4 py-6 text-center sm:px-6">
          <p className="text-xs font-bold text-[#2B2B2B]">
            {store.name} • 100% Retirada no Balcão (Sem filas!)
          </p>
          <p className="mt-1 text-xs text-zinc-500">{store.address}</p>
          <div className="mt-4">
            <Link
              href="/admin"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-zinc-200 bg-[#F8FAFC] px-4 text-xs font-bold text-zinc-500 transition hover:border-zinc-300 hover:text-[#2B2B2B]"
            >
              <Lock className="h-3.5 w-3.5" />
              Painel do Chapeiro
            </Link>
          </div>
        </footer>
      </div>

      {/* Toast rápido ao adicionar item */}
      {toastMessage && (
        <div className="pointer-events-none fixed left-1/2 top-16 z-40 -translate-x-1/2 rounded-full bg-[#2B2B2B] px-4 py-2.5 text-xs font-extrabold text-white shadow-xl">
          ✓ {toastMessage}
        </div>
      )}

      {/* 4. SACOLA FLUTUANTE NA BASE */}
      {cartSummary.count > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 px-4 pb-4 pt-2 sm:px-6">
          <div className="mx-auto max-w-2xl">
            <button
              type="button"
              onClick={() => setCheckoutOpen(true)}
              className="flex min-h-14 w-full items-center justify-between rounded-2xl bg-[#F27D16] px-4 text-white shadow-xl shadow-orange-600/35 transition hover:bg-[#EA580C] active:scale-[0.98]"
            >
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 min-w-8 items-center justify-center rounded-xl bg-black/20 px-2 text-sm font-extrabold">
                  {cartSummary.count}
                </span>
                <span className="text-sm font-extrabold sm:text-base">
                  {cartSummary.count === 1 ? "1 item" : `${cartSummary.count} itens`}{" "}
                  <span className="mx-1 opacity-70">|</span> Ver Sacola
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-base font-extrabold">
                  {formatCurrency(cartSummary.total)}
                </span>
                <ShoppingBag className="h-5 w-5" />
              </div>
            </button>
          </div>
        </div>
      )}

      {/* Modal de Personalização do Produto */}
      <ProductModal
        product={selectedProduct?.product ?? null}
        categoryName={selectedProduct?.categoryName}
        addons={addons}
        isStoreOpen={store.isOpen}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={handleAddToCart}
      />

      {/* Drawer de Sacola & Checkout Expresso */}
      <CheckoutDrawer
        isOpen={checkoutOpen}
        store={store}
        cart={cart}
        onClose={() => setCheckoutOpen(false)}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onClearCart={handleClearCart}
      />
    </div>
  );
}
