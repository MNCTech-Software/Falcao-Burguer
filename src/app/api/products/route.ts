import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { parseRemovableIngredients } from "@/lib/format";

export async function POST(request: NextRequest) {
  try {
    const isAdmin = await isAdminAuthenticated();
    if (!isAdmin) {
      return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
    }

    const body = await request.json();
    const name = String(body.name ?? "").trim();
    const description = String(body.description ?? "").trim();
    const price = Number(body.price);
    const imageUrl = String(body.imageUrl ?? "").trim();
    const categoryId = String(body.categoryId ?? "").trim();
    const isAvailable = body.isAvailable !== false;
    const isFeatured = Boolean(body.isFeatured);
    const removableIngredients = parseRemovableIngredients(
      body.removableIngredients ?? []
    );

    if (!name || !categoryId || !Number.isFinite(price) || price < 0) {
      return NextResponse.json(
        { error: "Preencha nome, categoria e preço válido." },
        { status: 400 }
      );
    }

    const created = await prisma.product.create({
      data: {
        name,
        description,
        price,
        imageUrl:
          imageUrl ||
          "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=900&q=80",
        categoryId,
        isAvailable,
        isFeatured,
        removableIngredients: JSON.stringify(removableIngredients),
      },
    });

    return NextResponse.json(
      {
        ...created,
        removableIngredients,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/products error:", error);
    return NextResponse.json(
      { error: "Erro ao criar produto." },
      { status: 500 }
    );
  }
}
