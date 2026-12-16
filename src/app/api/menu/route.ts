import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStoreConfig, isAdminAuthenticated } from "@/lib/admin-auth";
import { parseRemovableIngredients } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const includeInactive =
      request.nextUrl.searchParams.get("includeInactive") === "true";
    const isAdmin = includeInactive ? await isAdminAuthenticated() : false;

    const [store, categories, addons] = await Promise.all([
      getStoreConfig(),
      prisma.category.findMany({
        where: isAdmin ? undefined : { active: true },
        orderBy: { order: "asc" },
        include: {
          products: {
            orderBy: [{ isFeatured: "desc" }, { name: "asc" }],
          },
        },
      }),
      prisma.addon.findMany({
        where: isAdmin ? undefined : { isAvailable: true },
        orderBy: { name: "asc" },
      }),
    ]);

    return NextResponse.json({
      store: {
        id: store.id,
        name: store.name,
        whatsappNumber: store.whatsappNumber,
        address: store.address,
        openingHours: store.openingHours,
        isOpen: store.isOpen,
        prepTimeMinutes: store.prepTimeMinutes,
      },
      categories: categories.map((cat) => ({
        id: cat.id,
        name: cat.name,
        order: cat.order,
        active: cat.active,
        products: cat.products.map((prod) => ({
          id: prod.id,
          name: prod.name,
          description: prod.description,
          price: prod.price,
          imageUrl: prod.imageUrl,
          isAvailable: prod.isAvailable,
          isFeatured: prod.isFeatured,
          categoryId: prod.categoryId,
          removableIngredients: parseRemovableIngredients(
            prod.removableIngredients
          ),
        })),
      })),
      addons,
    });
  } catch (error) {
    console.error("GET /api/menu error:", error);
    return NextResponse.json(
      { error: "Erro ao carregar cardápio." },
      { status: 500 }
    );
  }
}
