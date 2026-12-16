import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated } from "@/lib/admin-auth";

export async function POST(request: NextRequest) {
  try {
    const isAdmin = await isAdminAuthenticated();
    if (!isAdmin) {
      return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
    }

    const body = await request.json();
    const name = String(body.name ?? "").trim();
    const price = Number(body.price);
    const isAvailable = body.isAvailable !== false;

    if (!name || !Number.isFinite(price) || price < 0) {
      return NextResponse.json(
        { error: "Informe o nome e o preço do adicional." },
        { status: 400 }
      );
    }

    const created = await prisma.addon.create({
      data: { name, price, isAvailable },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("POST /api/addons error:", error);
    return NextResponse.json(
      { error: "Erro ao criar adicional." },
      { status: 500 }
    );
  }
}
