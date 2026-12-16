"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  Loader2,
  MapPin,
  Minus,
  Plus,
  QrCode,
  Send,
  ShoppingBag,
  Trash2,
  User,
  X,
} from "lucide-react";
import type {
  CartItem,
  PaymentMethod,
  PickupType,
  StoreConfigDTO,
} from "@/types/menu";
import {
  formatCurrency,
  formatOrderNumber,
  formatPhoneMask,
  generatePickupSlots,
} from "@/lib/format";
import {
  IS_STATIC_PREVIEW,
  previewCreateOrder,
} from "@/lib/preview-store";

const CUSTOMER_STORAGE_KEY = "falcao_burguer_customer_v1";

interface CheckoutDrawerProps {
  isOpen: boolean;
  store: StoreConfigDTO;
  cart: CartItem[];
  onClose: () => void;
  onUpdateQuantity: (cartItemId: string, delta: number) => void;
  onRemoveItem: (cartItemId: string) => void;
  onClearCart: () => void;
}

interface SubmittedOrderResult {
  orderNumber: number;
  whatsappUrl: string;
  whatsappMessage: string;
  totalAmount: number;
}

export function CheckoutDrawer({
  isOpen,
  store,
  cart,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
}: CheckoutDrawerProps) {
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [pickupType, setPickupType] = useState<PickupType>("ASAP");
  const [scheduledTime, setScheduledTime] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("PIX");
  const [noChangeNeeded, setNoChangeNeeded] = useState(false);
  const [changeForInput, setChangeForInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedOrder, setSubmittedOrder] =
    useState<SubmittedOrderResult | null>(null);

  const pickupSlots = useMemo(
    () => generatePickupSlots(store.prepTimeMinutes, store.openingHours),
    [store.prepTimeMinutes, store.openingHours]
  );

  // Carrega dados salvos do cliente no localStorage
  useEffect(() => {
    try {
      const raw = localStorage.getItem(CUSTOMER_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.name) setCustomerName(String(parsed.name));
        if (parsed.phone) setCustomerPhone(formatPhoneMask(String(parsed.phone)));
      }
    } catch {
      // ignora erro de localStorage
    }
  }, []);

  useEffect(() => {
    if (!scheduledTime && pickupSlots.length > 0) {
      setScheduledTime(pickupSlots[0]);
    }
  }, [pickupSlots, scheduledTime]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  const totalAmount = useMemo(() => {
    return cart.reduce((sum, item) => {
      const addonsTotal = item.addons.reduce((a, b) => a + b.price, 0);
      return sum + (item.unitPrice + addonsTotal) * item.quantity;
    }, 0);
  }, [cart]);

  if (!isOpen) return null;

  const handleClose = () => {
    setErrorMsg(null);
    if (submittedOrder) {
      setSubmittedOrder(null);
    }
    onClose();
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!store.isOpen) {
      setErrorMsg(
        `A loja está fechada no momento (${store.openingHours}).`
      );
      return;
    }

    if (cart.length === 0) {
      setErrorMsg("Sua sacola está vazia.");
      return;
    }

    const trimmedName = customerName.trim();
    if (trimmedName.length < 2) {
      setErrorMsg("Informe seu nome para chamarmos na retirada.");
      return;
    }

    const phoneDigits = customerPhone.replace(/\D/g, "");
    if (phoneDigits.length < 10) {
      setErrorMsg("Informe seu WhatsApp com DDD (ex: (81) 99999-9999).");
      return;
    }

    if (pickupType === "SCHEDULED" && !scheduledTime) {
      setErrorMsg("Escolha o horário de retirada.");
      return;
    }

    let parsedChange: number | null = null;
    if (paymentMethod === "CASH" && !noChangeNeeded) {
      const normalized = changeForInput.replace(",", ".").trim();
      if (normalized) {
        const num = Number(normalized);
        if (!Number.isFinite(num) || num < totalAmount) {
          setErrorMsg(
            `O troco precisa ser maior ou igual a ${formatCurrency(totalAmount)}.`
          );
          return;
        }
        parsedChange = num;
      }
    }

    // Salva automaticamente nome e WhatsApp no localStorage para próximos pedidos
    try {
      localStorage.setItem(
        CUSTOMER_STORAGE_KEY,
        JSON.stringify({ name: trimmedName, phone: customerPhone })
      );
    } catch {
      // ignora erro de quota
    }

    setSubmitting(true);
    try {
      if (IS_STATIC_PREVIEW) {
        const previewRes = previewCreateOrder({
          customerName: trimmedName,
          customerPhone,
          pickupType,
          scheduledTime: pickupType === "SCHEDULED" ? scheduledTime : null,
          paymentMethod,
          changeFor: parsedChange,
          items: cart.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
            addonIds: item.addons.map((a) => a.id),
            removedIngredients: item.removedIngredients,
            notes: item.notes,
          })),
        });

        if (!previewRes.ok) {
          setErrorMsg(previewRes.error);
          return;
        }

        onClearCart();
        const result: SubmittedOrderResult = {
          orderNumber: previewRes.order.orderNumber,
          whatsappUrl: previewRes.whatsappUrl,
          whatsappMessage: previewRes.whatsappMessage,
          totalAmount: previewRes.order.totalAmount,
        };
        setSubmittedOrder(result);

        window.open(previewRes.whatsappUrl, "_blank", "noopener,noreferrer");
        return;
      }

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: trimmedName,
          customerPhone,
          pickupType,
          scheduledTime: pickupType === "SCHEDULED" ? scheduledTime : null,
          paymentMethod,
          changeFor: parsedChange,
          items: cart.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
            addonIds: item.addons.map((a) => a.id),
            removedIngredients: item.removedIngredients,
            notes: item.notes,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Não foi possível enviar o pedido.");
        return;
      }

      onClearCart();
      const result: SubmittedOrderResult = {
        orderNumber: data.order.orderNumber,
        whatsappUrl: data.whatsappUrl,
        whatsappMessage: data.whatsappMessage,
        totalAmount: data.order.totalAmount,
      };
      setSubmittedOrder(result);

      // Abre o WhatsApp em nova aba/app automaticamente
      window.open(data.whatsappUrl, "_blank", "noopener,noreferrer");
    } catch {
      setErrorMsg("Erro de conexão ao registrar pedido. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label="Sacola e Checkout de Retirada"
    >
      <div
        className="flex max-h-[94vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header do Drawer */}
        <div className="flex items-center justify-between border-b border-zinc-200 bg-[#2B2B2B] px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F27D16]">
              <ShoppingBag className="h-5 w-5 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold leading-tight">
                {submittedOrder ? "Pedido Registrado!" : "Sua Sacola"}
              </h2>
              <p className="text-xs text-zinc-300">
                {store.name} • Checkout Expresso
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Fechar sacola"
            className="flex h-12 w-12 items-center justify-center rounded-full text-zinc-300 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        {/* Tela de Sucesso pós-envio */}
        {submittedOrder ? (
          <div className="flex-1 overflow-y-auto px-5 py-7 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
              <CheckCircle2 className="h-10 w-10" />
            </div>
            <p className="mt-4 text-xs font-extrabold uppercase tracking-wider text-[#F27D16]">
              Retirada no Balcão • {store.name}
            </p>
            <h3 className="mt-1 text-2xl font-extrabold text-[#18181B]">
              Pedido {formatOrderNumber(submittedOrder.orderNumber)} salvo!
            </h3>
            <p className="mt-2 text-sm text-zinc-600">
              Agora finalize clicando no botão abaixo para enviar a mensagem do
              pedido direto no WhatsApp da chapa.
            </p>

            <a
              href={submittedOrder.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 flex min-h-14 w-full items-center justify-center gap-2.5 rounded-2xl bg-emerald-600 px-5 text-base font-extrabold text-white shadow-lg shadow-emerald-600/25 transition hover:bg-emerald-700 active:scale-[0.98]"
            >
              <Send className="h-5 w-5" />
              Abrir Pedido no WhatsApp
              <ExternalLink className="h-4 w-4 opacity-80" />
            </a>

            <div className="mt-5 rounded-2xl border border-zinc-200 bg-[#F8FAFC] p-4 text-left">
              <p className="text-xs font-bold uppercase tracking-wide text-zinc-500">
                Resumo enviado ({formatCurrency(submittedOrder.totalAmount)})
              </p>
              <pre className="mt-2 whitespace-pre-wrap font-sans text-xs leading-relaxed text-[#2B2B2B]">
                {submittedOrder.whatsappMessage}
              </pre>
            </div>

            <button
              type="button"
              onClick={handleClose}
              className="mt-5 min-h-12 w-full rounded-xl border border-zinc-300 bg-white px-4 text-sm font-bold text-[#2B2B2B] transition hover:bg-zinc-50"
            >
              Voltar para o Cardápio
            </button>
          </div>
        ) : cart.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-orange-50 text-[#F27D16]">
              <ShoppingBag className="h-8 w-8" />
            </div>
            <h3 className="mt-4 text-lg font-extrabold text-[#18181B]">
              Sua sacola está vazia
            </h3>
            <p className="mt-1 text-sm text-zinc-500">
              Escolha seu hambúrguer artesanal no cardápio e monte do seu jeito!
            </p>
            <button
              type="button"
              onClick={handleClose}
              className="mt-6 min-h-12 rounded-xl bg-[#F27D16] px-6 text-sm font-extrabold text-white shadow transition hover:bg-[#EA580C]"
            >
              Explorar Cardápio
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleSubmitOrder}
            className="flex flex-1 flex-col overflow-hidden"
          >
            <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-5">
              {/* Banner Retirada no Balcão (ZERO Delivery) */}
              <div className="flex items-start gap-3 rounded-2xl border border-orange-200 bg-orange-50 p-3.5">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F27D16] text-white">
                  <MapPin className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-extrabold text-[#18181B]">
                    Modalidade: Retirada no Balcão ({store.name})
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-600">
                    {store.address} • Sem taxa de entrega!
                  </p>
                </div>
              </div>

              {/* Lista de Itens */}
              <section className="space-y-2.5">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-zinc-500">
                  Itens do Pedido
                </h3>
                {cart.map((item) => {
                  const unitTotal =
                    item.unitPrice +
                    item.addons.reduce((s, a) => s + a.price, 0);
                  const lineTotal = unitTotal * item.quantity;

                  return (
                    <div
                      key={item.cartItemId}
                      className="rounded-2xl border border-zinc-200 bg-[#F8FAFC] p-3.5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-extrabold text-[#18181B]">
                            {item.productName}
                          </p>
                          {item.addons.length > 0 && (
                            <div className="mt-1 space-y-0.5">
                              {item.addons.map((a) => (
                                <p
                                  key={a.id}
                                  className="text-xs font-semibold text-[#F27D16]"
                                >
                                  + {a.name} ({formatCurrency(a.price)})
                                </p>
                              ))}
                            </div>
                          )}
                          {item.removedIngredients.length > 0 && (
                            <p className="mt-1 text-xs font-semibold text-red-600">
                              - Sem {item.removedIngredients.join(", ")}
                            </p>
                          )}
                          {item.notes && (
                            <p className="mt-1 text-xs italic text-zinc-500">
                              Obs: {item.notes}
                            </p>
                          )}
                        </div>
                        <p className="shrink-0 text-sm font-extrabold text-[#18181B]">
                          {formatCurrency(lineTotal)}
                        </p>
                      </div>

                      <div className="mt-3 flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.cartItemId)}
                          className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs font-bold text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Remover
                        </button>

                        <div className="flex items-center rounded-xl border border-zinc-200 bg-white">
                          <button
                            type="button"
                            onClick={() => onUpdateQuantity(item.cartItemId, -1)}
                            aria-label="Diminuir item"
                            className="flex h-10 w-10 items-center justify-center text-[#2B2B2B]"
                          >
                            <Minus className="h-4 w-4" />
                          </button>
                          <span className="w-7 text-center text-sm font-extrabold">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQuantity(item.cartItemId, 1)}
                            aria-label="Aumentar item"
                            className="flex h-10 w-10 items-center justify-center text-[#F27D16]"
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </section>

              {/* Seus Dados */}
              <section className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-4">
                <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-[#18181B]">
                  <User className="h-4 w-4 text-[#F27D16]" />
                  Seus Dados (Salvos para o próximo pedido)
                </h3>

                <div>
                  <label
                    htmlFor="customer-name"
                    className="block text-xs font-bold text-zinc-600"
                  >
                    Seu Nome *
                  </label>
                  <input
                    id="customer-name"
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Ex: João Silva"
                    className="mt-1 h-12 w-full rounded-xl border border-zinc-300 bg-[#F8FAFC] px-3.5 text-base font-medium text-[#18181B] focus:border-[#F27D16] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F27D16]/25"
                  />
                </div>

                <div>
                  <label
                    htmlFor="customer-phone"
                    className="block text-xs font-bold text-zinc-600"
                  >
                    Seu WhatsApp (para avisarmos quando ficar pronto) *
                  </label>
                  <input
                    id="customer-phone"
                    type="tel"
                    inputMode="numeric"
                    required
                    value={customerPhone}
                    onChange={(e) =>
                      setCustomerPhone(formatPhoneMask(e.target.value))
                    }
                    placeholder="(81) 99999-9999"
                    className="mt-1 h-12 w-full rounded-xl border border-zinc-300 bg-[#F8FAFC] px-3.5 text-base font-medium text-[#18181B] focus:border-[#F27D16] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F27D16]/25"
                  />
                </div>
              </section>

              {/* Quando vai retirar? */}
              <section className="space-y-2.5 rounded-2xl border border-zinc-200 bg-white p-4">
                <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-[#18181B]">
                  <Clock className="h-4 w-4 text-[#F27D16]" />
                  Quando vai retirar?
                </h3>

                <div className="grid grid-cols-1 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPickupType("ASAP")}
                    className={`flex min-h-14 items-center justify-between rounded-xl border-2 px-4 py-3 text-left transition ${
                      pickupType === "ASAP"
                        ? "border-[#F27D16] bg-orange-50/70"
                        : "border-zinc-200 bg-[#F8FAFC]"
                    }`}
                  >
                    <div>
                      <p className="text-sm font-extrabold text-[#18181B]">
                        Assim que ficar pronto
                      </p>
                      <p className="text-xs text-zinc-500">
                        Estimativa atual: ~{store.prepTimeMinutes} min
                      </p>
                    </div>
                    <span
                      className={`h-5 w-5 rounded-full border-2 ${
                        pickupType === "ASAP"
                          ? "border-[#F27D16] bg-[#F27D16] ring-4 ring-orange-200"
                          : "border-zinc-300 bg-white"
                      }`}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => setPickupType("SCHEDULED")}
                    className={`flex min-h-14 items-center justify-between rounded-xl border-2 px-4 py-3 text-left transition ${
                      pickupType === "SCHEDULED"
                        ? "border-[#F27D16] bg-orange-50/70"
                        : "border-zinc-200 bg-[#F8FAFC]"
                    }`}
                  >
                    <div>
                      <p className="text-sm font-extrabold text-[#18181B]">
                        Agendar horário hoje
                      </p>
                      <p className="text-xs text-zinc-500">
                        Escolha o horário exato para passar no balcão
                      </p>
                    </div>
                    <span
                      className={`h-5 w-5 rounded-full border-2 ${
                        pickupType === "SCHEDULED"
                          ? "border-[#F27D16] bg-[#F27D16] ring-4 ring-orange-200"
                          : "border-zinc-300 bg-white"
                      }`}
                    />
                  </button>
                </div>

                {pickupType === "SCHEDULED" && (
                  <div className="pt-2">
                    <p className="mb-2 text-xs font-bold text-zinc-600">
                      Horários disponíveis hoje (de 15 em 15 min):
                    </p>
                    <div className="grid grid-cols-4 gap-2">
                      {pickupSlots.map((slot) => {
                        const active = scheduledTime === slot;
                        return (
                          <button
                            key={slot}
                            type="button"
                            onClick={() => setScheduledTime(slot)}
                            className={`min-h-11 rounded-xl border text-sm font-extrabold transition ${
                              active
                                ? "border-[#F27D16] bg-[#F27D16] text-white shadow-xs"
                                : "border-zinc-200 bg-[#F8FAFC] text-[#2B2B2B] hover:border-zinc-300"
                            }`}
                          >
                            {slot}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>

              {/* Pagamento na Retirada */}
              <section className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-4">
                <h3 className="text-sm font-extrabold text-[#18181B]">
                  Pagamento na Retirada
                </h3>

                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: "PIX" as const, label: "Pix", icon: QrCode },
                    { id: "CARD" as const, label: "Cartão", icon: CreditCard },
                    { id: "CASH" as const, label: "Dinheiro", icon: Banknote },
                  ].map((option) => {
                    const Icon = option.icon;
                    const active = paymentMethod === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => setPaymentMethod(option.id)}
                        className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border-2 px-2 py-2.5 text-xs font-extrabold transition ${
                          active
                            ? "border-[#F27D16] bg-orange-50 text-[#F27D16]"
                            : "border-zinc-200 bg-[#F8FAFC] text-[#2B2B2B]"
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                        <span>{option.label}</span>
                      </button>
                    );
                  })}
                </div>

                {paymentMethod === "CASH" && (
                  <div className="space-y-2.5 rounded-xl bg-[#F8FAFC] p-3">
                    <label className="flex min-h-10 cursor-pointer items-center gap-2.5 text-sm font-semibold text-[#18181B]">
                      <input
                        type="checkbox"
                        checked={noChangeNeeded}
                        onChange={(e) => {
                          setNoChangeNeeded(e.target.checked);
                          if (e.target.checked) setChangeForInput("");
                        }}
                        className="h-5 w-5 rounded border-zinc-300 accent-[#F27D16]"
                      />
                      Não preciso de troco (valor exato)
                    </label>

                    {!noChangeNeeded && (
                      <div>
                        <label
                          htmlFor="change-for"
                          className="block text-xs font-bold text-zinc-600"
                        >
                          Troco para quanto? (Ex: 50)
                        </label>
                        <input
                          id="change-for"
                          type="number"
                          inputMode="decimal"
                          step="0.01"
                          min={totalAmount}
                          value={changeForInput}
                          onChange={(e) => setChangeForInput(e.target.value)}
                          placeholder="Ex: 50"
                          className="mt-1 h-12 w-full rounded-xl border border-zinc-300 bg-white px-3.5 text-base font-bold text-[#18181B] focus:border-[#F27D16] focus:outline-none focus:ring-2 focus:ring-[#F27D16]/25"
                        />
                      </div>
                    )}
                  </div>
                )}
              </section>

              {errorMsg && (
                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700">
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}
            </div>

            {/* Rodapé Fixo com Total + CTA WhatsApp */}
            <div className="border-t border-zinc-200 bg-white px-4 py-4 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] sm:px-5">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm font-bold text-zinc-600">
                  Total para retirada
                </span>
                <span className="text-xl font-extrabold text-[#18181B]">
                  {formatCurrency(totalAmount)}
                </span>
              </div>

              <button
                type="submit"
                disabled={submitting || !store.isOpen}
                className="flex min-h-14 w-full items-center justify-center gap-2.5 rounded-2xl bg-[#F27D16] px-5 text-base font-extrabold text-white shadow-lg shadow-orange-500/30 transition hover:bg-[#EA580C] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Registrando pedido...
                  </>
                ) : (
                  <>
                    <Send className="h-5 w-5" />
                    Enviar Pedido no WhatsApp
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
