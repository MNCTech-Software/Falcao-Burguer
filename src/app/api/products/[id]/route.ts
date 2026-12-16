import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { parseRemovableIngredients } from "@/lib/format";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const isAdmin = await isAdminAuthenticated();
    if (!isAdmin) {
      return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
    }

    const { id } = await context.params;
    const body = await request.json();

    const data: {
      name?: string;
      description?: string;
      price?: number;
      imageUrl?: string;
      isAvailable?: boolean;
      isFeatured?: boolean;
      categoryId?: string;
      removableIngredients?: string;
    } = {};

    if (typeof body.name === "string" && body.name.trim()) {
      data.name = body.name.trim();
    }
    if (typeof body.description === "string") {
      data.description = body.description.trim();
    }
    if (typeof body.price === "number" && Number.isFinite(body.price) && body.price >= 0) {
      data.price = body.price;
    }
    if (typeof body.imageUrl === "string" && body.imageUrl.trim()) {
      data.imageUrl = body.imageUrl.trim();
    }
    if (typeof body.isAvailable === "boolean") {
      data.isAvailable = body.isAvailable;
    }
    if (typeof body.isFeatured === "boolean") {
      data.isFeatured = body.isFeatured;
    }
    if (typeof body.categoryId === "string" && body.categoryId.trim()) {
      data.categoryId = body.categoryId.trim();
    }
    if (body.removableIngredients !== undefined) {
      const parsed = parseRemovableIngredients(body.removableIngredients);
      data.removableIngredients = JSON.stringify(parsed);
    }

    const updated = await prisma.product.update({
      where: { id },
      data,
    });

    return NextResponse.json({
      ...updated,
      removableIngredients: parseRemovableIngredients(updated.removableIngredients),
    });
  } catch (error) {
    console.error("PATCH /api/products/[id] error:", error);
    return NextResponse.json(
      { error: "Erro ao atualizar produto." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const isAdmin = await isAdminAuthenticated();
    if (!isAdmin) {
      return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
    }

    const { id } = await context.params;
    await prisma.product.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/products/[id] error:", error);
    return NextResponse.json(
      { error: "Erro ao excluir produto." },
      { status: 500 }
    );
  }
}
