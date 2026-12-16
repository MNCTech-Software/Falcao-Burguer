"use client";

import { useState } from "react";
import {
  Bell,
  BellOff,
  CheckCircle2,
  ChefHat,
  Clock,
  Flame,
  MessageCircle,
  Power,
  RefreshCw,
  ShoppingBag,
  XCircle,
} from "lucide-react";
import type { OrderDTO, OrderStatus, StoreConfigDTO } from "@/types/menu";
import {
  formatCurrency,
  formatOrderNumber,
  formatTimeInSaoPaulo,
} from "@/lib/format";
import { buildOrderReadyWhatsAppUrl, formatPaymentLabel } from "@/lib/whatsapp";
import { IS_STATIC_PREVIEW } from "@/lib/preview-store";

interface AdminOrdersTabProps {
  store: StoreConfigDTO;
  orders: OrderDTO[];
  loadingOrders: boolean;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onRefreshOrders: () => void;
  onToggleStoreOpen: (nextOpen: boolean) => Promise<void>;
  onChangePrepTime: (minutes: number) => Promise<void>;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
}

const STATUS_TABS: {
  id: OrderStatus;
  label: string;
  accent: string;
}[] = [
  { id: "NEW", label: "Novos", accent: "bg-[#F27D16] text-white" },
  { id: "PREPARING", label: "Na Chapa", accent: "bg-[#FACC15] text-[#18181B]" },
  { id: "READY", label: "Pronto", accent: "bg-emerald-600 text-white" },
  { id: "DELIVERED", label: "Entregues", accent: "bg-zinc-700 text-white" },
];

const PREP_TIME_OPTIONS = [15, 25, 35, 45];

export function AdminOrdersTab({
  store,
  orders,
  loadingOrders,
  soundEnabled,
  onToggleSound,
  onRefreshOrders,
  onToggleStoreOpen,
  onChangePrepTime,
  onUpdateOrderStatus,
}: AdminOrdersTabProps) {
  const [activeStatus, setActiveStatus] = useState<OrderStatus>("NEW");
  const [updatingStore, setUpdatingStore] = useState(false);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  const countByStatus = (status: OrderStatus) =>
    orders.filter((o) => o.status === status).length;

  const filteredOrders = orders.filter((o) => o.status === activeStatus);

  const handleToggleOpen = async () => {
    setUpdatingStore(true);
    try {
      await onToggleStoreOpen(!store.isOpen);
    } finally {
      setUpdatingStore(false);
    }
  };

  const handlePrepTime = async (minutes: number) => {
    setUpdatingStore(true);
    try {
      await onChangePrepTime(minutes);
    } finally {
      setUpdatingStore(false);
    }
  };

  const handleStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    setUpdatingOrderId(orderId);
    try {
      await onUpdateOrderStatus(orderId, nextStatus);
    } finally {
      setUpdatingOrderId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* INTERRUPTOR GIGANTE: LOJA ABERTA / FECHADA + TEMPO DE PREPARO */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs">
        <button
          type="button"
          disabled={updatingStore}
          onClick={handleToggleOpen}
          className={`flex min-h-16 w-full items-center justify-between rounded-2xl px-4 py-3 text-left transition active:scale-[0.99] disabled:opacity-60 ${
            store.isOpen
              ? "bg-emerald-600 text-white shadow-lg shadow-emerald-600/25"
              : "bg-red-600 text-white shadow-lg shadow-red-600/25"
          }`}
        >
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-black/20">
              <Power className="h-6 w-6" />
            </span>
            <div>
              <p className="text-base font-extrabold leading-tight">
                {store.isOpen
                  ? "LOJA ABERTA (Recebendo pedidos)"
                  : "LOJA FECHADA (Pedidos pausados)"}
              </p>
              <p className="text-xs opacity-90">
                Toque para {store.isOpen ? "fechar agora" : "abrir o cardápio"}
              </p>
            </div>
          </div>

          <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-extrabold uppercase">
            {store.isOpen ? "ON" : "OFF"}
          </span>
        </button>

        {/* Tempo estimado de preparo */}
        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-zinc-500">
            <Clock className="h-4 w-4 text-[#F27D16]" />
            Tempo estimado de retirada:
          </div>

          <div className="grid grid-cols-4 gap-2">
            {PREP_TIME_OPTIONS.map((min) => {
              const active = store.prepTimeMinutes === min;
              return (
                <button
                  key={min}
                  type="button"
                  disabled={updatingStore}
                  onClick={() => handlePrepTime(min)}
                  className={`min-h-11 rounded-xl border px-3 text-sm font-extrabold transition ${
                    active
                      ? "border-[#F27D16] bg-[#F27D16] text-white shadow-xs"
                      : "border-zinc-200 bg-[#F8FAFC] text-[#2B2B2B] hover:border-zinc-300"
                  }`}
                >
                  {min} min
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* CONTROLES DE FILA AO VIVO */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-[#18181B]">
              Fila de Pedidos de Hoje
            </h2>
            <p className="text-xs text-zinc-500">
              {IS_STATIC_PREVIEW
                ? "Prévia interativa • pedidos simulados salvos localmente no navegador"
                : "Atualiza sozinho a cada 10 segundos"}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleSound}
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition ${
                soundEnabled
                  ? "border-orange-200 bg-orange-50 text-[#F27D16]"
                  : "border-zinc-200 bg-white text-zinc-500"
              }`}
            >
              {soundEnabled ? (
                <>
                  <Bell className="h-4 w-4" />
                  Som ON
                </>
              ) : (
                <>
                  <BellOff className="h-4 w-4" />
                  Mudo
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onRefreshOrders}
              aria-label="Atualizar pedidos"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-200 bg-white text-[#2B2B2B] transition hover:bg-zinc-50 active:scale-95"
            >
              <RefreshCw
                className={`h-4 w-4 ${loadingOrders ? "animate-spin text-[#F27D16]" : ""}`}
              />
            </button>
          </div>
        </div>

        {/* Tabs de Status (Kanban Mobile-First) */}
        <div className="grid grid-cols-4 gap-1.5 rounded-2xl border border-zinc-200 bg-white p-1.5">
          {STATUS_TABS.map((tab) => {
            const count = countByStatus(tab.id);
            const isActive = activeStatus === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveStatus(tab.id)}
                className={`flex min-h-12 flex-col items-center justify-center rounded-xl px-1 py-1.5 text-xs font-extrabold transition ${
                  isActive
                    ? tab.accent
                    : "text-zinc-600 hover:bg-zinc-100"
                }`}
              >
                <span className="leading-tight">{tab.label}</span>
                <span
                  className={`mt-0.5 rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                    isActive ? "bg-black/15" : "bg-zinc-100 text-zinc-700"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Lista de Cards de Pedidos */}
        {filteredOrders.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-300 bg-white px-6 py-12 text-center">
            <ShoppingBag className="h-10 w-10 text-zinc-300" />
            <p className="mt-3 text-sm font-extrabold text-zinc-600">
              Nenhum pedido nesta etapa
            </p>
            <p className="mt-1 text-xs text-zinc-400">
              Novos pedidos chegam aqui automaticamente a cada 10 segundos.
            </p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {filteredOrders.map((order) => {
              const orderTime = formatTimeInSaoPaulo(order.createdAt);
              const readyWhatsappUrl = buildOrderReadyWhatsAppUrl({
                customerPhone: order.customerPhone,
                customerName: order.customerName,
                orderNumber: order.orderNumber,
                storeName: store.name,
              });
              const busy = updatingOrderId === order.id;

              return (
                <article
                  key={order.id}
                  className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xs"
                >
                  {/* Cabeçalho do Pedido */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 bg-[#F8FAFC] px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <span className="rounded-xl bg-[#2B2B2B] px-2.5 py-1 text-sm font-extrabold text-[#FACC15]">
                        {formatOrderNumber(order.orderNumber)}
                      </span>
                      <div>
                        <p className="text-sm font-extrabold text-[#18181B]">
                          {order.customerName}
                        </p>
                        <p className="text-xs text-zinc-500">
                          {order.customerPhone} • às {orderTime}
                        </p>
                      </div>
                    </div>

                    {order.pickupType === "SCHEDULED" && order.scheduledTime ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FACC15] px-3 py-1 text-xs font-extrabold text-[#18181B]">
                        <Clock className="h-3.5 w-3.5" />
                        Agendado {order.scheduledTime}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-3 py-1 text-xs font-extrabold text-[#F27D16]">
                        <Flame className="h-3.5 w-3.5" />
                        Retirada Rápida
                      </span>
                    )}
                  </div>

                  {/* Itens com Adicionais em Laranja e Remoções em Vermelho */}
                  <div className="space-y-3 px-4 py-3.5">
                    {order.items.map((item, idx) => (
                      <div
                        key={`${order.id}-item-${idx}`}
                        className="rounded-xl border border-zinc-100 bg-[#F8FAFC] p-3"
                      >
                        <p className="text-sm font-extrabold text-[#18181B]">
                          <span className="mr-1.5 inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-[#F27D16] px-1.5 text-xs font-extrabold text-white">
                            {item.quantity}x
                          </span>
                          {item.productName}
                        </p>

                        {item.addons && item.addons.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {item.addons.map((addon, aIdx) => (
                              <span
                                key={`${addon.id}-${aIdx}`}
                                className="rounded-lg bg-orange-100 px-2 py-0.5 text-xs font-extrabold text-[#EA580C]"
                              >
                                + {addon.name}
                              </span>
                            ))}
                          </div>
                        )}

                        {item.removedIngredients &&
                          item.removedIngredients.length > 0 && (
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {item.removedIngredients.map((rem, rIdx) => (
                                <span
                                  key={`${rem}-${rIdx}`}
                                  className="rounded-lg bg-red-100 px-2 py-0.5 text-xs font-extrabold uppercase text-red-700"
                                >
                                  SEM {rem}
                                </span>
                              ))}
                            </div>
                          )}

                        {item.notes && (
                          <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-bold text-amber-900">
                            📝 Obs: {item.notes}
                          </p>
                        )}
                      </div>
                    ))}

                    {/* Total & Pagamento */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-2.5 text-sm">
                      <span className="font-semibold text-zinc-600">
                        {formatPaymentLabel(
                          order.paymentMethod,
                          order.changeFor
                        )}
                      </span>
                      <span className="text-base font-extrabold text-[#18181B]">
                        {formatCurrency(order.totalAmount)}
                      </span>
                    </div>

                    {/* Botões de Ação */}
                    <div className="flex flex-col gap-2 pt-1">
                      {order.status === "NEW" && (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              handleStatusChange(order.id, "PREPARING")
                            }
                            className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#F27D16] px-4 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#EA580C] active:scale-[0.98] disabled:opacity-50"
                          >
                            <ChefHat className="h-5 w-5" />
                            Mandar pra Chapa
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              handleStatusChange(order.id, "CANCELED")
                            }
                            aria-label="Cancelar pedido"
                            className="flex h-12 w-12 items-center justify-center rounded-xl border border-red-200 bg-red-50 text-red-600 transition hover:bg-red-100"
                          >
                            <XCircle className="h-5 w-5" />
                          </button>
                        </div>
                      )}

                      {order.status === "PREPARING" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleStatusChange(order.id, "READY")}
                          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-extrabold text-white shadow-sm transition hover:bg-emerald-700 active:scale-[0.98] disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-5 w-5" />
                          Marcar Pronto p/ Retirada
                        </button>
                      )}

                      {(order.status === "READY" ||
                        order.status === "PREPARING") && (
                        <a
                          href={readyWhatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 text-sm font-extrabold text-[#18181B] shadow-sm transition hover:brightness-95 active:scale-[0.98]"
                        >
                          <MessageCircle className="h-5 w-5" />
                          Avisar no WhatsApp que está Pronto
                        </a>
                      )}

                      {order.status === "READY" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            handleStatusChange(order.id, "DELIVERED")
                          }
                          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#2B2B2B] px-4 text-sm font-extrabold text-white transition hover:bg-[#18181B] active:scale-[0.98] disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-5 w-5 text-[#FACC15]" />
                          Confirmar Retirada (Entregue)
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
