import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated } from "@/lib/admin-auth";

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

    const data: { name?: string; price?: number; isAvailable?: boolean } = {};
    if (typeof body.name === "string" && body.name.trim()) {
      data.name = body.name.trim();
    }
    if (typeof body.price === "number" && Number.isFinite(body.price) && body.price >= 0) {
      data.price = body.price;
    }
    if (typeof body.isAvailable === "boolean") {
      data.isAvailable = body.isAvailable;
    }

    const updated = await prisma.addon.update({ where: { id }, data });
    return NextResponse.json(updated);
  } catch (error) {
    console.error("PATCH /api/addons/[id] error:", error);
    return NextResponse.json(
      { error: "Erro ao atualizar adicional." },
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
    await prisma.addon.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/addons/[id] error:", error);
    return NextResponse.json(
      { error: "Erro ao excluir adicional." },
      { status: 500 }
    );
  }
}
