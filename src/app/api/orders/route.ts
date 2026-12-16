import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStoreConfig, isAdminAuthenticated } from "@/lib/admin-auth";
import { getStartOfDayInSaoPaulo } from "@/lib/format";
import {
  buildOrderWhatsAppMessage,
  buildOrderWhatsAppUrl,
} from "@/lib/whatsapp";
import type {
  OrderDTO,
  OrderItemPayload,
  OrderStatus,
  PaymentMethod,
  PickupType,
} from "@/types/menu";

export const dynamic = "force-dynamic";

function serializeOrder(order: {
  id: string;
  orderNumber: number;
  customerName: string;
  customerPhone: string;
  pickupType: string;
  scheduledTime: string | null;
  paymentMethod: string;
  changeFor: number | null;
  itemsJson: string;
  totalAmount: number;
  status: string;
  createdAt: Date;
}): OrderDTO {
  let items: OrderItemPayload[] = [];
  try {
    const parsed = JSON.parse(order.itemsJson);
    if (Array.isArray(parsed)) items = parsed;
  } catch {
    items = [];
  }

  return {
    id: order.id,
    orderNumber: order.orderNumber,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    pickupType: order.pickupType as PickupType,
    scheduledTime: order.scheduledTime,
    paymentMethod: order.paymentMethod as PaymentMethod,
    changeFor: order.changeFor,
    items,
    totalAmount: order.totalAmount,
    status: order.status as OrderStatus,
    createdAt: order.createdAt.toISOString(),
  };
}

export async function GET(request: NextRequest) {
  try {
    const isAdmin = await isAdminAuthenticated();
    if (!isAdmin) {
      return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
    }

    const scope = request.nextUrl.searchParams.get("scope") ?? "today";
    const startOfToday = getStartOfDayInSaoPaulo();

    const orders = await prisma.order.findMany({
      where: scope === "all" ? undefined : { createdAt: { gte: startOfToday } },
      orderBy: { createdAt: "desc" },
      take: 150,
    });

    return NextResponse.json({
      orders: orders.map(serializeOrder),
    });
  } catch (error) {
    console.error("GET /api/orders error:", error);
    return NextResponse.json(
      { error: "Erro ao buscar pedidos." },
      { status: 500 }
    );
  }
}

interface IncomingOrderItem {
  productId: string;
  quantity: number;
  addonIds?: string[];
  removedIngredients?: string[];
  notes?: string;
}

export async function POST(request: NextRequest) {
  try {
    const store = await getStoreConfig();
    if (!store.isOpen) {
      return NextResponse.json(
        {
          error: `A loja está fechada no momento. Funcionamento: ${store.openingHours}`,
        },
        { status: 400 }
      );
    }

    const body = await request.json();
    const customerName = String(body.customerName ?? "").trim();
    const customerPhone = String(body.customerPhone ?? "").trim();
    const pickupType: PickupType =
      body.pickupType === "SCHEDULED" ? "SCHEDULED" : "ASAP";
    const scheduledTime =
      pickupType === "SCHEDULED" && body.scheduledTime
        ? String(body.scheduledTime).trim()
        : null;
    const paymentMethod: PaymentMethod =
      body.paymentMethod === "PIX" ||
      body.paymentMethod === "CARD" ||
      body.paymentMethod === "CASH"
        ? body.paymentMethod
        : "PIX";

    const rawChangeFor =
      paymentMethod === "CASH" &&
      body.changeFor !== null &&
      body.changeFor !== undefined &&
      body.changeFor !== ""
        ? Number(body.changeFor)
        : null;
    const changeFor =
      rawChangeFor !== null && Number.isFinite(rawChangeFor) && rawChangeFor > 0
        ? rawChangeFor
        : null;

    const rawItems: IncomingOrderItem[] = Array.isArray(body.items)
      ? body.items
      : [];

    if (!customerName || customerName.length < 2) {
      return NextResponse.json(
        { error: "Informe seu nome para a retirada." },
        { status: 400 }
      );
    }

    if (customerPhone.replace(/\D/g, "").length < 10) {
      return NextResponse.json(
        { error: "Informe um número de WhatsApp válido com DDD." },
        { status: 400 }
      );
    }

    if (pickupType === "SCHEDULED" && !scheduledTime) {
      return NextResponse.json(
        { error: "Selecione o horário desejado para retirada." },
        { status: 400 }
      );
    }

    if (rawItems.length === 0) {
      return NextResponse.json(
        { error: "Sua sacola está vazia." },
        { status: 400 }
      );
    }

    // Valida produtos e adicionais diretamente no banco de dados
    const productIds = Array.from(new Set(rawItems.map((i) => i.productId)));
    const addonIds = Array.from(
      new Set(rawItems.flatMap((i) => i.addonIds ?? []))
    );

    const [dbProducts, dbAddons] = await Promise.all([
      prisma.product.findMany({ where: { id: { in: productIds } } }),
      addonIds.length > 0
        ? prisma.addon.findMany({ where: { id: { in: addonIds } } })
        : Promise.resolve([]),
    ]);

    const productMap = new Map(dbProducts.map((p) => [p.id, p]));
    const addonMap = new Map(dbAddons.map((a) => [a.id, a]));

    const validatedItems: OrderItemPayload[] = [];
    let totalAmount = 0;

    for (const item of rawItems) {
      const product = productMap.get(item.productId);
      if (!product) {
        return NextResponse.json(
          { error: "Um dos itens da sacola não foi encontrado no cardápio." },
          { status: 400 }
        );
      }
      if (!product.isAvailable) {
        return NextResponse.json(
          {
            error: `"${product.name}" esgotou hoje. Remova-o da sacola para continuar.`,
          },
          { status: 400 }
        );
      }

      const quantity = Math.max(1, Math.min(50, Math.floor(Number(item.quantity) || 1)));
      const selectedAddons: { id: string; name: string; price: number }[] = [];

      for (const aId of item.addonIds ?? []) {
        const addon = addonMap.get(aId);
        if (addon && addon.isAvailable) {
          selectedAddons.push({
            id: addon.id,
            name: addon.name,
            price: addon.price,
          });
        }
      }

      const addonsUnitSum = selectedAddons.reduce((sum, a) => sum + a.price, 0);
      totalAmount += (product.price + addonsUnitSum) * quantity;

      validatedItems.push({
        productId: product.id,
        productName: product.name,
        quantity,
        unitPrice: product.price,
        addons: selectedAddons,
        removedIngredients: Array.isArray(item.removedIngredients)
          ? item.removedIngredients.map((x) => String(x).trim()).filter(Boolean)
          : [],
        notes: typeof item.notes === "string" ? item.notes.trim().slice(0, 200) : "",
      });
    }

    totalAmount = Math.round(totalAmount * 100) / 100;

    if (changeFor !== null && changeFor < totalAmount) {
      return NextResponse.json(
        {
          error: `O valor para troco deve ser maior ou igual ao total do pedido.`,
        },
        { status: 400 }
      );
    }

    // Cria o pedido com numeração sequencial atômica (compatível com SQLite e PostgreSQL)
    const createdOrder = await prisma.$transaction(async (tx) => {
      const lastOrder = await tx.order.findFirst({
        orderBy: { orderNumber: "desc" },
        select: { orderNumber: true },
      });
      const nextOrderNumber = (lastOrder?.orderNumber ?? 0) + 1;

      return tx.order.create({
        data: {
          orderNumber: nextOrderNumber,
          customerName,
          customerPhone,
          pickupType,
          scheduledTime,
          paymentMethod,
          changeFor,
          itemsJson: JSON.stringify(validatedItems),
          totalAmount,
          status: "NEW",
        },
      });
    });

    const whatsappMessage = buildOrderWhatsAppMessage({
      storeName: store.name,
      orderNumber: createdOrder.orderNumber,
      customerName,
      customerPhone,
      pickupType,
      scheduledTime,
      prepTimeMinutes: store.prepTimeMinutes,
      items: validatedItems,
      totalAmount,
      paymentMethod,
      changeFor,
    });

    const whatsappUrl = buildOrderWhatsAppUrl(
      store.whatsappNumber,
      whatsappMessage
    );

    return NextResponse.json(
      {
        order: serializeOrder(createdOrder),
        whatsappUrl,
        whatsappMessage,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/orders error:", error);
    return NextResponse.json(
      { error: "Não foi possível registrar seu pedido. Tente novamente." },
      { status: 500 }
    );
  }
}
