"use client";

import { useState } from "react";
import {
  AlertCircle,
  Edit3,
  Flame,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type {
  AddonDTO,
  CategoryWithProductsDTO,
  ProductDTO,
} from "@/types/menu";
import { formatCurrency } from "@/lib/format";
import {
  IS_STATIC_PREVIEW,
  previewCreateAddon,
  previewCreateProduct,
  previewDeleteAddon,
  previewDeleteProduct,
  previewUpdateAddon,
  previewUpdateProduct,
} from "@/lib/preview-store";

interface AdminMenuTabProps {
  categories: CategoryWithProductsDTO[];
  addons: AddonDTO[];
  onRefreshMenu: () => Promise<void>;
}

interface ProductFormState {
  id?: string;
  name: string;
  description: string;
  price: string;
  imageUrl: string;
  categoryId: string;
  isFeatured: boolean;
  isAvailable: boolean;
  removableIngredientsText: string;
}

interface AddonFormState {
  id?: string;
  name: string;
  price: string;
  isAvailable: boolean;
}

export function AdminMenuTab({
  categories,
  addons,
  onRefreshMenu,
}: AdminMenuTabProps) {
  const [search, setSearch] = useState("");
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [productModal, setProductModal] = useState<ProductFormState | null>(
    null
  );
  const [addonModal, setAddonModal] = useState<AddonFormState | null>(null);
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  const readErrorMessage = async (res: Response, fallback: string) => {
    try {
      const data = await res.json();
      if (typeof data?.error === "string" && data.error.trim()) {
        return data.error;
      }
    } catch {
      // ignora resposta não-JSON
    }
    return fallback;
  };

  const handleToggleProductAvailability = async (product: ProductDTO) => {
    setTogglingId(product.id);
    setActionError(null);
    try {
      if (IS_STATIC_PREVIEW) {
        const result = previewUpdateProduct(product.id, {
          isAvailable: !product.isAvailable,
        });
        if (!result.ok) {
          setActionError(result.error);
          return;
        }
        await onRefreshMenu();
        return;
      }

      const res = await fetch(`/api/products/${product.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isAvailable: !product.isAvailable }),
      });
      if (!res.ok) {
        setActionError(
          await readErrorMessage(
            res,
            "Não foi possível atualizar a disponibilidade do produto."
          )
        );
        return;
      }
      await onRefreshMenu();
    } catch {
      setActionError("Erro de conexão ao atualizar disponibilidade do produto.");
    } finally {
      setTogglingId(null);
    }
  };

  const handleToggleAddonAvailability = async (addon: AddonDTO) => {
    setTogglingId(addon.id);
    setActionError(null);
    try {
      if (IS_STATIC_PREVIEW) {
        const result = previewUpdateAddon(addon.id, {
          isAvailable: !addon.isAvailable,
        });
        if (!result.ok) {
          setActionError(result.error);
          return;
        }
        await onRefreshMenu();
        return;
      }

      const res = await fetch(`/api/addons/${addon.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isAvailable: !addon.isAvailable }),
      });
      if (!res.ok) {
        setActionError(
          await readErrorMessage(
            res,
            "Não foi possível atualizar a disponibilidade do adicional."
          )
        );
        return;
      }
      await onRefreshMenu();
    } catch {
      setActionError("Erro de conexão ao atualizar disponibilidade do adicional.");
    } finally {
      setTogglingId(null);
    }
  };

  const openNewProductModal = () => {
    setModalError(null);
    setProductModal({
      name: "",
      description: "",
      price: "",
      imageUrl:
        "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=900&q=80",
      categoryId: categories[0]?.id ?? "",
      isFeatured: false,
      isAvailable: true,
      removableIngredientsText: "Cebola roxa, Picles, Alface, Tomate",
    });
  };

  const openEditProductModal = (product: ProductDTO) => {
    setModalError(null);
    setProductModal({
      id: product.id,
      name: product.name,
      description: product.description,
      price: String(product.price),
      imageUrl: product.imageUrl,
      categoryId: product.categoryId,
      isFeatured: product.isFeatured,
      isAvailable: product.isAvailable,
      removableIngredientsText: product.removableIngredients.join(", "),
    });
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productModal) return;
    setSaving(true);
    setModalError(null);
    try {
      const removableIngredients = productModal.removableIngredientsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const payload = {
        name: productModal.name.trim(),
        description: productModal.description.trim(),
        price: Number(productModal.price.replace(",", ".")),
        imageUrl: productModal.imageUrl.trim(),
        categoryId: productModal.categoryId,
        isFeatured: productModal.isFeatured,
        isAvailable: productModal.isAvailable,
        removableIngredients,
      };

      if (IS_STATIC_PREVIEW) {
        const result = productModal.id
          ? previewUpdateProduct(productModal.id, payload)
          : previewCreateProduct(payload);
        if (!result.ok) {
          setModalError(result.error);
          return;
        }
        setProductModal(null);
        await onRefreshMenu();
        return;
      }

      const url = productModal.id
        ? `/api/products/${productModal.id}`
        : "/api/products";
      const method = productModal.id ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        setModalError(
          await readErrorMessage(
            res,
            "Não foi possível salvar o produto. Verifique os dados e tente novamente."
          )
        );
        return;
      }

      setProductModal(null);
      await onRefreshMenu();
    } catch {
      setModalError("Erro de conexão ao salvar o produto. Tente novamente.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    if (!window.confirm("Tem certeza que deseja excluir este produto?")) return;
    setSaving(true);
    setModalError(null);
    try {
      if (IS_STATIC_PREVIEW) {
        const result = previewDeleteProduct(id);
        if (!result.ok) {
          setModalError(
            result.error || "Não foi possível excluir o produto."
          );
          return;
        }
        setProductModal(null);
        await onRefreshMenu();
        return;
      }

      const res = await fetch(`/api/products/${id}`, { method: "DELETE" });
      if (!res.ok) {
        setModalError(
          await readErrorMessage(
            res,
            "Não foi possível excluir o produto. Tente novamente."
          )
        );
        return;
      }
      setProductModal(null);
      await onRefreshMenu();
    } catch {
      setModalError("Erro de conexão ao excluir o produto. Tente novamente.");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAddon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addonModal) return;
    setSaving(true);
    setModalError(null);
    try {
      const payload = {
        name: addonModal.name.trim(),
        price: Number(addonModal.price.replace(",", ".")),
        isAvailable: addonModal.isAvailable,
      };

      if (IS_STATIC_PREVIEW) {
        const result = addonModal.id
          ? previewUpdateAddon(addonModal.id, payload)
          : previewCreateAddon(payload);
        if (!result.ok) {
          setModalError(result.error);
          return;
        }
        setAddonModal(null);
        await onRefreshMenu();
        return;
      }

      const url = addonModal.id
        ? `/api/addons/${addonModal.id}`
        : "/api/addons";
      const method = addonModal.id ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        setModalError(
          await readErrorMessage(
            res,
            "Não foi possível salvar o adicional. Verifique os dados e tente novamente."
          )
        );
        return;
      }
      setAddonModal(null);
      await onRefreshMenu();
    } catch {
      setModalError("Erro de conexão ao salvar o adicional. Tente novamente.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAddon = async (id: string) => {
    if (!window.confirm("Excluir este adicional?")) return;
    setSaving(true);
    setModalError(null);
    try {
      if (IS_STATIC_PREVIEW) {
        const result = previewDeleteAddon(id);
        if (!result.ok) {
          setModalError(
            result.error || "Não foi possível excluir o adicional."
          );
          return;
        }
        setAddonModal(null);
        await onRefreshMenu();
        return;
      }

      const res = await fetch(`/api/addons/${id}`, { method: "DELETE" });
      if (!res.ok) {
        setModalError(
          await readErrorMessage(
            res,
            "Não foi possível excluir o adicional. Tente novamente."
          )
        );
        return;
      }
      setAddonModal(null);
      await onRefreshMenu();
    } catch {
      setModalError("Erro de conexão ao excluir o adicional. Tente novamente.");
    } finally {
      setSaving(false);
    }
  };

  const query = search.trim().toLowerCase();

  return (
    <div className="space-y-6">
      {actionError && (
        <div
          role="alert"
          className="flex items-start justify-between gap-2 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-sm font-semibold text-red-700"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError(null)}
            aria-label="Fechar aviso de erro"
            className="rounded-lg p-1 text-red-500 hover:bg-red-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Barra de Busca + Novo Produto */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar lanche ou bebida..."
            className="h-12 w-full rounded-xl border border-zinc-200 bg-white pl-10 pr-4 text-sm font-medium text-[#18181B] focus:border-[#F27D16] focus:outline-none"
          />
        </div>

        <button
          type="button"
          onClick={openNewProductModal}
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#F27D16] px-4 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#EA580C] active:scale-[0.98]"
        >
          <Plus className="h-5 w-5" />
          Novo Produto
        </button>
      </div>

      {/* Lista de Produtos por Categoria com Switch Instantâneo */}
      <div className="space-y-5">
        {categories.map((cat) => {
          const filtered = cat.products.filter(
            (p) =>
              !query ||
              p.name.toLowerCase().includes(query) ||
              p.description.toLowerCase().includes(query)
          );
          if (filtered.length === 0) return null;

          return (
            <section key={cat.id} className="space-y-2.5">
              <h3 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-zinc-500">
                <span className="h-3.5 w-1 rounded-full bg-[#F27D16]" />
                {cat.name}
              </h3>

              <div className="space-y-2">
                {filtered.map((product) => {
                  const toggling = togglingId === product.id;
                  return (
                    <div
                      key={product.id}
                      className={`flex items-center gap-3 rounded-2xl border bg-white p-3 transition ${
                        product.isAvailable
                          ? "border-zinc-200"
                          : "border-red-200 bg-red-50/40"
                      }`}
                    >
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        className={`h-14 w-14 shrink-0 rounded-xl object-cover ${
                          !product.isAvailable ? "opacity-50 grayscale" : ""
                        }`}
                      />

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <p className="truncate text-sm font-extrabold text-[#18181B]">
                            {product.name}
                          </p>
                          {product.isFeatured && (
                            <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#FACC15]" />
                          )}
                        </div>
                        <p className="text-xs font-bold text-[#F27D16]">
                          {formatCurrency(product.price)}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => openEditProductModal(product)}
                        aria-label={`Editar ${product.name}`}
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-[#F8FAFC] text-[#2B2B2B] hover:bg-zinc-100"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>

                      {/* Switch instantâneo Disponível / Esgotado */}
                      <button
                        type="button"
                        disabled={toggling}
                        onClick={() => handleToggleProductAvailability(product)}
                        className={`min-h-11 min-w-[110px] shrink-0 rounded-xl px-3 text-xs font-extrabold transition active:scale-95 ${
                          product.isAvailable
                            ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                            : "bg-red-100 text-red-700 hover:bg-red-200"
                        }`}
                      >
                        {toggling
                          ? "..."
                          : product.isAvailable
                            ? "● Disponível"
                            : "○ Esgotado"}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {/* Seção Adicionais */}
      <section className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-1.5 text-base font-extrabold text-[#18181B]">
            <Flame className="h-4 w-4 text-[#F27D16]" />
            Adicionais (Turbine seu lanche)
          </h3>

          <button
            type="button"
            onClick={() => {
              setModalError(null);
              setAddonModal({ name: "", price: "", isAvailable: true });
            }}
            className="inline-flex min-h-10 items-center gap-1 rounded-xl bg-[#2B2B2B] px-3 text-xs font-extrabold text-white hover:bg-[#18181B]"
          >
            <Plus className="h-4 w-4" />
            Adicional
          </button>
        </div>

        <div className="space-y-2">
          {addons.map((addon) => {
            const toggling = togglingId === addon.id;
            return (
              <div
                key={addon.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-zinc-100 bg-[#F8FAFC] px-3 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-[#18181B]">
                    {addon.name}
                  </p>
                  <p className="text-xs font-extrabold text-[#F27D16]">
                    + {formatCurrency(addon.price)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setModalError(null);
                    setAddonModal({
                      id: addon.id,
                      name: addon.name,
                      price: String(addon.price),
                      isAvailable: addon.isAvailable,
                    });
                  }}
                  aria-label={`Editar ${addon.name}`}
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-200 bg-white text-[#2B2B2B]"
                >
                  <Edit3 className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  disabled={toggling}
                  onClick={() => handleToggleAddonAvailability(addon)}
                  className={`min-h-10 min-w-[100px] rounded-xl px-3 text-xs font-extrabold ${
                    addon.isAvailable
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-red-100 text-red-700"
                  }`}
                >
                  {addon.isAvailable ? "● Ativo" : "○ Esgotado"}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Modal Criar/Editar Produto */}
      {productModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center sm:p-4"
          onClick={() => setProductModal(null)}
        >
          <form
            onSubmit={handleSaveProduct}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
          >
            <div className="flex items-center justify-between border-b border-zinc-200 bg-[#2B2B2B] px-5 py-4 text-white">
              <h3 className="text-base font-extrabold">
                {productModal.id ? "Editar Produto" : "Novo Produto"}
              </h3>
              <button
                type="button"
                onClick={() => setProductModal(null)}
                className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-3.5 overflow-y-auto p-5">
              <div>
                <label className="block text-xs font-bold text-zinc-600">
                  Nome do produto *
                </label>
                <input
                  required
                  type="text"
                  value={productModal.name}
                  onChange={(e) =>
                    setProductModal({ ...productModal, name: e.target.value })
                  }
                  className="mt-1 h-12 w-full rounded-xl border border-zinc-300 px-3.5 text-sm font-semibold focus:border-[#F27D16] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-zinc-600">
                    Preço (R$) *
                  </label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="0"
                    value={productModal.price}
                    onChange={(e) =>
                      setProductModal({
                        ...productModal,
                        price: e.target.value,
                      })
                    }
                    className="mt-1 h-12 w-full rounded-xl border border-zinc-300 px-3.5 text-sm font-semibold focus:border-[#F27D16] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-600">
                    Categoria *
                  </label>
                  <select
                    required
                    value={productModal.categoryId}
                    onChange={(e) =>
                      setProductModal({
                        ...productModal,
                        categoryId: e.target.value,
                      })
                    }
                    className="mt-1 h-12 w-full rounded-xl border border-zinc-300 bg-white px-3 text-sm font-semibold focus:border-[#F27D16] focus:outline-none"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-600">
                  Descrição
                </label>
                <textarea
                  rows={3}
                  value={productModal.description}
                  onChange={(e) =>
                    setProductModal({
                      ...productModal,
                      description: e.target.value,
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm focus:border-[#F27D16] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-600">
                  URL da Foto
                </label>
                <input
                  type="url"
                  value={productModal.imageUrl}
                  onChange={(e) =>
                    setProductModal({
                      ...productModal,
                      imageUrl: e.target.value,
                    })
                  }
                  className="mt-1 h-12 w-full rounded-xl border border-zinc-300 px-3.5 text-sm focus:border-[#F27D16] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-600">
                  Ingredientes removíveis (separados por vírgula)
                </label>
                <input
                  type="text"
                  value={productModal.removableIngredientsText}
                  onChange={(e) =>
                    setProductModal({
                      ...productModal,
                      removableIngredientsText: e.target.value,
                    })
                  }
                  placeholder="Cebola roxa, Picles, Alface, Tomate"
                  className="mt-1 h-12 w-full rounded-xl border border-zinc-300 px-3.5 text-sm focus:border-[#F27D16] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap gap-4 pt-1">
                <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm font-bold text-[#18181B]">
                  <input
                    type="checkbox"
                    checked={productModal.isFeatured}
                    onChange={(e) =>
                      setProductModal({
                        ...productModal,
                        isFeatured: e.target.checked,
                      })
                    }
                    className="h-5 w-5 accent-[#F27D16]"
                  />
                  Destaque no topo
                </label>

                <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm font-bold text-[#18181B]">
                  <input
                    type="checkbox"
                    checked={productModal.isAvailable}
                    onChange={(e) =>
                      setProductModal({
                        ...productModal,
                        isAvailable: e.target.checked,
                      })
                    }
                    className="h-5 w-5 accent-emerald-600"
                  />
                  Disponível hoje
                </label>
              </div>

              {modalError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{modalError}</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 border-t border-zinc-200 p-4">
              {productModal.id && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleDeleteProduct(productModal.id!)}
                  className="flex h-12 w-12 items-center justify-center rounded-xl border border-red-200 bg-red-50 text-red-600 hover:bg-red-100"
                >
                  <Trash2 className="h-5 w-5" />
                </button>
              )}
              <button
                type="submit"
                disabled={saving}
                className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#F27D16] text-sm font-extrabold text-white shadow hover:bg-[#EA580C] disabled:opacity-50"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Salvar Produto
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Criar/Editar Adicional */}
      {addonModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center sm:p-4"
          onClick={() => setAddonModal(null)}
        >
          <form
            onSubmit={handleSaveAddon}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
          >
            <div className="flex items-center justify-between border-b border-zinc-200 bg-[#2B2B2B] px-5 py-4 text-white">
              <h3 className="text-base font-extrabold">
                {addonModal.id ? "Editar Adicional" : "Novo Adicional"}
              </h3>
              <button
                type="button"
                onClick={() => setAddonModal(null)}
                className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3.5 p-5">
              <div>
                <label className="block text-xs font-bold text-zinc-600">
                  Nome do adicional *
                </label>
                <input
                  required
                  type="text"
                  value={addonModal.name}
                  onChange={(e) =>
                    setAddonModal({ ...addonModal, name: e.target.value })
                  }
                  placeholder="Ex: Bacon crocante"
                  className="mt-1 h-12 w-full rounded-xl border border-zinc-300 px-3.5 text-sm font-semibold focus:border-[#F27D16] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-600">
                  Preço (R$) *
                </label>
                <input
                  required
                  type="number"
                  step="0.01"
                  min="0"
                  value={addonModal.price}
                  onChange={(e) =>
                    setAddonModal({ ...addonModal, price: e.target.value })
                  }
                  placeholder="4.00"
                  className="mt-1 h-12 w-full rounded-xl border border-zinc-300 px-3.5 text-sm font-semibold focus:border-[#F27D16] focus:outline-none"
                />
              </div>

              {modalError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{modalError}</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 border-t border-zinc-200 p-4">
              {addonModal.id && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleDeleteAddon(addonModal.id!)}
                  className="flex h-12 w-12 items-center justify-center rounded-xl border border-red-200 bg-red-50 text-red-600"
                >
                  <Trash2 className="h-5 w-5" />
                </button>
              )}
              <button
                type="submit"
                disabled={saving}
                className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#F27D16] text-sm font-extrabold text-white shadow hover:bg-[#EA580C]"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Salvar Adicional
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
