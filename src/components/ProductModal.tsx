"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Flame,
  MessageSquare,
  Minus,
  Plus,
  Sparkles,
  X,
} from "lucide-react";
import type { AddonDTO, CartItem, ProductDTO } from "@/types/menu";
import { formatCurrency } from "@/lib/format";

interface ProductModalProps {
  product: ProductDTO | null;
  categoryName?: string;
  addons: AddonDTO[];
  isStoreOpen: boolean;
  onClose: () => void;
  onAddToCart: (item: CartItem) => void;
}

export function ProductModal({
  product,
  categoryName,
  addons,
  isStoreOpen,
  onClose,
  onAddToCart,
}: ProductModalProps) {
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);
  const [removedIngredients, setRemovedIngredients] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [showAddonsForDrink, setShowAddonsForDrink] = useState(false);

  const isDrinkCategory = useMemo(() => {
    const normalized = (categoryName ?? "").toLowerCase();
    return normalized.includes("bebida");
  }, [categoryName]);

  useEffect(() => {
    if (product) {
      setSelectedAddonIds([]);
      setRemovedIngredients([]);
      setNotes("");
      setQuantity(1);
      setShowAddonsForDrink(false);
    }
  }, [product]);

  useEffect(() => {
    if (!product) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [product, onClose]);

  const availableAddons = useMemo(
    () => addons.filter((a) => a.isAvailable),
    [addons]
  );

  const selectedAddons = useMemo(
    () => availableAddons.filter((a) => selectedAddonIds.includes(a.id)),
    [availableAddons, selectedAddonIds]
  );

  const unitWithAddons = useMemo(() => {
    if (!product) return 0;
    const addonsSum = selectedAddons.reduce((acc, a) => acc + a.price, 0);
    return product.price + addonsSum;
  }, [product, selectedAddons]);

  const totalLinePrice = unitWithAddons * quantity;

  if (!product) return null;

  const toggleAddon = (id: string) => {
    setSelectedAddonIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleRemovedIngredient = (ingredient: string) => {
    setRemovedIngredients((prev) =>
      prev.includes(ingredient)
        ? prev.filter((item) => item !== ingredient)
        : [...prev, ingredient]
    );
  };

  const handleConfirm = () => {
    if (!isStoreOpen || !product.isAvailable) return;
    const uniqueKey = `${product.id}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    onAddToCart({
      cartItemId: uniqueKey,
      productId: product.id,
      productName: product.name,
      imageUrl: product.imageUrl,
      unitPrice: product.price,
      quantity,
      addons: selectedAddons.map((a) => ({
        id: a.id,
        name: a.name,
        price: a.price,
      })),
      removedIngredients,
      notes: notes.trim(),
    });
    onClose();
  };

  const shouldRenderAddonsList = !isDrinkCategory || showAddonsForDrink;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Imagem Hero */}
        <div className="relative h-56 w-full shrink-0 bg-[#2B2B2B] sm:h-64">
          <img
            src={product.imageUrl}
            alt={product.name}
            className="h-full w-full object-cover"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar detalhes do produto"
            className="absolute right-3 top-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#2B2B2B]/85 text-white shadow-lg backdrop-blur-sm transition hover:bg-[#18181B] active:scale-95"
          >
            <X className="h-6 w-6" />
          </button>

          {product.isFeatured && (
            <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#FACC15] px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-[#18181B] shadow">
              <Sparkles className="h-3.5 w-3.5" />
              Destaque da Casa
            </span>
          )}

          <div className="absolute bottom-3 left-4 right-4 text-white">
            <h2
              id="product-modal-title"
              className="text-2xl font-extrabold leading-tight drop-shadow"
            >
              {product.name}
            </h2>
            <p className="mt-1 text-lg font-extrabold text-[#FACC15]">
              {formatCurrency(product.price)}
            </p>
          </div>
        </div>

        {/* Conteúdo rolável */}
        <div className="flex-1 space-y-6 overflow-y-auto px-4 py-5 sm:px-6">
          <p className="text-sm leading-relaxed text-zinc-600">
            {product.description}
          </p>

          {/* Seção Adicionais */}
          {availableAddons.length > 0 && (
            <section className="rounded-2xl border border-zinc-200/80 bg-[#F8FAFC] p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-1.5 text-base font-extrabold text-[#18181B]">
                    <Flame className="h-4 w-4 text-[#F27D16]" />
                    Turbine seu lanche (Adicionais)
                  </h3>
                  <p className="text-xs text-zinc-500">
                    Opcional • Escolha quantos quiser
                  </p>
                </div>

                {isDrinkCategory && (
                  <button
                    type="button"
                    onClick={() => setShowAddonsForDrink((v) => !v)}
                    className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-bold text-[#2B2B2B]"
                  >
                    {showAddonsForDrink ? (
                      <>
                        Ocultar <ChevronUp className="h-4 w-4" />
                      </>
                    ) : (
                      <>
                        Ver opções <ChevronDown className="h-4 w-4" />
                      </>
                    )}
                  </button>
                )}
              </div>

              {shouldRenderAddonsList && (
                <div className="mt-3 space-y-2">
                  {availableAddons.map((addon) => {
                    const checked = selectedAddonIds.includes(addon.id);
                    return (
                      <button
                        key={addon.id}
                        type="button"
                        onClick={() => toggleAddon(addon.id)}
                        className={`flex min-h-12 w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition active:scale-[0.99] ${
                          checked
                            ? "border-[#F27D16] bg-orange-50/90 shadow-xs"
                            : "border-zinc-200 bg-white hover:border-zinc-300"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 transition ${
                              checked
                                ? "border-[#F27D16] bg-[#F27D16] text-white"
                                : "border-zinc-300 bg-white"
                            }`}
                          >
                            {checked && <Check className="h-4 w-4 stroke-[3]" />}
                          </span>
                          <span className="text-sm font-semibold text-[#18181B]">
                            {addon.name}
                          </span>
                        </div>
                        <span className="text-sm font-bold text-[#F27D16]">
                          + {formatCurrency(addon.price)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* Seção Retirar Ingredientes */}
          {product.removableIngredients.length > 0 && (
            <section className="rounded-2xl border border-zinc-200/80 bg-[#F8FAFC] p-4">
              <h3 className="text-base font-extrabold text-[#18181B]">
                Retirar algum ingrediente?
              </h3>
              <p className="mt-0.5 text-xs text-zinc-500">
                Toque nos itens que você prefere tirar do preparo
              </p>

              <div className="mt-3 flex flex-wrap gap-2">
                {product.removableIngredients.map((ingredient) => {
                  const isRemoved = removedIngredients.includes(ingredient);
                  return (
                    <button
                      key={ingredient}
                      type="button"
                      onClick={() => toggleRemovedIngredient(ingredient)}
                      className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-semibold transition active:scale-95 ${
                        isRemoved
                          ? "border-red-500 bg-red-50 text-red-700"
                          : "border-zinc-200 bg-white text-[#2B2B2B] hover:border-zinc-300"
                      }`}
                    >
                      {isRemoved ? (
                        <X className="h-4 w-4 stroke-[2.5]" />
                      ) : null}
                      <span>Sem {ingredient}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Campo Observação */}
          <section>
            <label
              htmlFor="item-notes"
              className="flex items-center gap-1.5 text-sm font-extrabold text-[#18181B]"
            >
              <MessageSquare className="h-4 w-4 text-[#F27D16]" />
              Observação para a chapa
            </label>
            <textarea
              id="item-notes"
              rows={2}
              maxLength={200}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex: Carne ao ponto para bem passada, pão bem selado..."
              className="mt-2 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-3 text-sm text-[#18181B] placeholder:text-zinc-400 focus:border-[#F27D16] focus:outline-none focus:ring-2 focus:ring-[#F27D16]/25"
            />
            <p className="mt-1 text-right text-[11px] text-zinc-400">
              {notes.length}/200
            </p>
          </section>
        </div>

        {/* Barra Inferior Fixa: Quantidade + Adicionar */}
        <div className="border-t border-zinc-200 bg-white px-4 py-3.5 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] sm:px-6">
          {!isStoreOpen ? (
            <div className="flex min-h-12 items-center justify-center rounded-xl bg-red-50 px-4 text-center text-sm font-bold text-red-700">
              Loja fechada no momento — pedidos temporariamente pausados
            </div>
          ) : !product.isAvailable ? (
            <div className="flex min-h-12 items-center justify-center rounded-xl bg-zinc-100 px-4 text-center text-sm font-bold text-zinc-500">
              Item esgotado hoje
            </div>
          ) : (
            <div className="flex items-center gap-3">
              {/* Controle de quantidade */}
              <div className="flex h-12 items-center rounded-xl border border-zinc-200 bg-[#F8FAFC] px-1">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={quantity <= 1}
                  aria-label="Diminuir quantidade"
                  className="flex h-10 w-10 items-center justify-center rounded-lg text-[#2B2B2B] transition hover:bg-zinc-200/70 disabled:opacity-35"
                >
                  <Minus className="h-5 w-5" />
                </button>
                <span className="w-8 text-center text-base font-extrabold text-[#18181B]">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                  aria-label="Aumentar quantidade"
                  className="flex h-10 w-10 items-center justify-center rounded-lg text-[#F27D16] transition hover:bg-orange-100"
                >
                  <Plus className="h-5 w-5" />
                </button>
              </div>

              {/* Botão Adicionar */}
              <button
                type="button"
                onClick={handleConfirm}
                className="flex min-h-12 flex-1 items-center justify-between rounded-xl bg-[#F27D16] px-4 text-base font-extrabold text-white shadow-md shadow-orange-500/25 transition hover:bg-[#EA580C] active:scale-[0.98]"
              >
                <span>Adicionar</span>
                <span>{formatCurrency(totalLinePrice)}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
