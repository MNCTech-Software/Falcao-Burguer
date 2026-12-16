import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import {
  ADMIN_COOKIE_NAME,
  getStoreConfig,
  hashAdminPin,
  isAdminAuthenticated,
} from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const store = await getStoreConfig();
    const isAdmin = await isAdminAuthenticated();
    return NextResponse.json({
      id: store.id,
      name: store.name,
      whatsappNumber: store.whatsappNumber,
      address: store.address,
      openingHours: store.openingHours,
      isOpen: store.isOpen,
      prepTimeMinutes: store.prepTimeMinutes,
      ...(isAdmin ? { adminPin: store.adminPin } : {}),
    });
  } catch (error) {
    console.error("GET /api/store error:", error);
    return NextResponse.json(
      { error: "Erro ao buscar configurações da loja." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const isAdmin = await isAdminAuthenticated();
    if (!isAdmin) {
      return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
    }

    const body = await request.json();
    const updateData: {
      name?: string;
      whatsappNumber?: string;
      address?: string;
      openingHours?: string;
      isOpen?: boolean;
      prepTimeMinutes?: number;
      adminPin?: string;
    } = {};

    if (typeof body.name === "string" && body.name.trim()) {
      updateData.name = body.name.trim();
    }
    if (typeof body.whatsappNumber === "string" && body.whatsappNumber.trim()) {
      updateData.whatsappNumber = body.whatsappNumber.replace(/\D/g, "");
    }
    if (typeof body.address === "string" && body.address.trim()) {
      updateData.address = body.address.trim();
    }
    if (typeof body.openingHours === "string" && body.openingHours.trim()) {
      updateData.openingHours = body.openingHours.trim();
    }
    if (typeof body.isOpen === "boolean") {
      updateData.isOpen = body.isOpen;
    }
    if (typeof body.prepTimeMinutes === "number" && body.prepTimeMinutes > 0) {
      updateData.prepTimeMinutes = Math.round(body.prepTimeMinutes);
    }
    if (typeof body.adminPin === "string" && /^\d{4,6}$/.test(body.adminPin.trim())) {
      updateData.adminPin = body.adminPin.trim();
    }

    await getStoreConfig();
    const updated = await prisma.storeConfig.update({
      where: { id: 1 },
      data: updateData,
    });

    if (updateData.adminPin) {
      const cookieStore = await cookies();
      cookieStore.set(ADMIN_COOKIE_NAME, hashAdminPin(updated.adminPin), {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });
    }

    return NextResponse.json(updated);
  } catch (error) {
    console.error("PATCH /api/store error:", error);
    return NextResponse.json(
      { error: "Erro ao atualizar configurações da loja." },
      { status: 500 }
    );
  }
}
