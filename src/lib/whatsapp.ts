import {
  formatCurrency,
  formatOrderNumber,
  sanitizeBrazilPhoneForWhatsApp,
} from "@/lib/format";
import type { OrderItemPayload, PaymentMethod, PickupType } from "@/types/menu";

interface BuildOrderMessageParams {
  storeName: string;
  orderNumber: number;
  customerName: string;
  customerPhone: string;
  pickupType: PickupType;
  scheduledTime?: string | null;
  prepTimeMinutes: number;
  items: OrderItemPayload[];
  totalAmount: number;
  paymentMethod: PaymentMethod;
  changeFor?: number | null;
}

export function formatPaymentLabel(
  paymentMethod: PaymentMethod,
  changeFor?: number | null
): string {
  switch (paymentMethod) {
    case "PIX":
      return "Pix na retirada";
    case "CARD":
      return "Cartão (Débito/Crédito)";
    case "CASH":
      if (changeFor && changeFor > 0) {
        return `Dinheiro (Troco para ${formatCurrency(changeFor)})`;
      }
      return "Dinheiro (Não precisa de troco)";
    default:
      return paymentMethod;
  }
}

export function buildOrderWhatsAppMessage(params: BuildOrderMessageParams): string {
  const {
    storeName,
    orderNumber,
    customerName,
    customerPhone,
    pickupType,
    scheduledTime,
    prepTimeMinutes,
    items,
    totalAmount,
    paymentMethod,
    changeFor,
  } = params;

  const formattedNumber = formatOrderNumber(orderNumber);
  const pickupLabel =
    pickupType === "SCHEDULED" && scheduledTime
      ? `Agendado para hoje às ${scheduledTime}`
      : `Assim que ficar pronto (~${prepTimeMinutes} min)`;

  const lines: string[] = [
    `🦅 *NOVO PEDIDO ${formattedNumber} - ${storeName.toUpperCase()}*`,
    `👤 *Cliente:* ${customerName} (${customerPhone})`,
    `🛍️ *Retirada:* ${pickupLabel}`,
    `--------------------------------`,
  ];

  for (const item of items) {
    const itemBaseTotal = item.unitPrice * item.quantity;
    lines.push(`*${item.quantity}x ${item.productName}* — ${formatCurrency(itemBaseTotal)}`);

    if (item.addons && item.addons.length > 0) {
      for (const addon of item.addons) {
        const addonTotal = addon.price * item.quantity;
        lines.push(`   + ${addon.name} (${formatCurrency(addonTotal)})`);
      }
    }

    if (item.removedIngredients && item.removedIngredients.length > 0) {
      for (const removed of item.removedIngredients) {
        lines.push(`   - Sem ${removed.toLowerCase()}`);
      }
    }

    if (item.notes && item.notes.trim().length > 0) {
      lines.push(`   📝 Obs: ${item.notes.trim()}`);
    }
  }

  lines.push(`--------------------------------`);
  lines.push(`💰 *Total:* ${formatCurrency(totalAmount)}`);
  lines.push(`💳 *Pagamento:* ${formatPaymentLabel(paymentMethod, changeFor)}`);

  return lines.join("\n");
}

export function buildOrderWhatsAppUrl(
  storeWhatsappNumber: string,
  message: string
): string {
  const phone = sanitizeBrazilPhoneForWhatsApp(storeWhatsappNumber);
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

export function buildOrderReadyWhatsAppUrl(params: {
  customerPhone: string;
  customerName: string;
  orderNumber: number;
  storeName: string;
}): string {
  const phone = sanitizeBrazilPhoneForWhatsApp(params.customerPhone);
  const firstName = params.customerName.trim().split(" ")[0] || params.customerName;
  const num = formatOrderNumber(params.orderNumber);
  const message = `Fala ${firstName}! Seu pedido ${num} no ${params.storeName} acabou de sair da chapa e já está pronto pra retirada! 🍔🔥`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
