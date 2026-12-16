import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStoreConfig } from "@/lib/admin-auth";
import { parseRemovableIngredients } from "@/lib/format";
import {
  DEFAULT_PREVIEW_ADDONS,
  DEFAULT_PREVIEW_CATEGORIES,
  DEFAULT_PREVIEW_STORE,
} from "@/lib/preview-data";
import { MenuClient } from "@/components/MenuClient";

const isStaticPreviewBuild = process.env.GITHUB_ACTIONS === "true";

export default async function HomePage() {
  if (isStaticPreviewBuild) {
    const publicPreviewStore = {
      id: DEFAULT_PREVIEW_STORE.id,
      name: DEFAULT_PREVIEW_STORE.name,
      whatsappNumber: DEFAULT_PREVIEW_STORE.whatsappNumber,
      address: DEFAULT_PREVIEW_STORE.address,
      openingHours: DEFAULT_PREVIEW_STORE.openingHours,
      isOpen: DEFAULT_PREVIEW_STORE.isOpen,
      prepTimeMinutes: DEFAULT_PREVIEW_STORE.prepTimeMinutes,
    };

    return (
      <MenuClient
        initialStore={publicPreviewStore}
        initialCategories={DEFAULT_PREVIEW_CATEGORIES}
        initialAddons={DEFAULT_PREVIEW_ADDONS}
      />
    );
  }

  await connection();

  const [store, categories, addons] = await Promise.all([
    getStoreConfig(),
    prisma.category.findMany({
      where: { active: true },
      orderBy: { order: "asc" },
      include: {
        products: {
          orderBy: [{ isFeatured: "desc" }, { name: "asc" }],
        },
      },
    }),
    prisma.addon.findMany({
      where: { isAvailable: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const storeDTO = {
    id: store.id,
    name: store.name,
    whatsappNumber: store.whatsappNumber,
    address: store.address,
    openingHours: store.openingHours,
    isOpen: store.isOpen,
    prepTimeMinutes: store.prepTimeMinutes,
  };

  const categoriesDTO = categories.map((cat) => ({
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
  }));

  return (
    <MenuClient
      initialStore={storeDTO}
      initialCategories={categoriesDTO}
      initialAddons={addons}
    />
  );
}
