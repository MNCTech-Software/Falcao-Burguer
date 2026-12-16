import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("🦅 Iniciando seed do Falcão Burguer...");

  // 1. Configuração da Loja (idempotente)
  await prisma.storeConfig.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      name: "Falcão Burguer",
      whatsappNumber: "5581999999999",
      address: "Praça do Falcão, nº 210 — Trailer Laranja na Esquina",
      openingHours: "Ter a Dom • 18h30 às 23h30",
      isOpen: true,
      prepTimeMinutes: 25,
      adminPin: "1234",
    },
  });

  // 2. Categorias (idempotente via IDs fixos)
  const categoriesData = [
    { id: "cat-artesanais", name: "Artesanais da Casa", order: 1, active: true },
    { id: "cat-combos", name: "Combos do Falcão", order: 2, active: true },
    { id: "cat-porcoes", name: "Porções & Acompanhamentos", order: 3, active: true },
    { id: "cat-bebidas", name: "Bebidas", order: 4, active: true },
  ];

  for (const cat of categoriesData) {
    await prisma.category.upsert({
      where: { id: cat.id },
      update: { name: cat.name, order: cat.order, active: cat.active },
      create: cat,
    });
  }

  // 3. Produtos (mínimo 8 itens artesanais com fotos Unsplash de alta qualidade)
  const productsData = [
    {
      id: "prod-falcao-classico",
      name: "Falcão Clássico",
      description:
        "Pão brioche selado na manteiga, blend bovino 160g na chapa, queijo prato derretido, alface americana, tomate fresco, cebola roxa e maionese artesanal da casa.",
      price: 22.0,
      imageUrl:
        "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=900&q=80",
      isAvailable: true,
      isFeatured: true,
      categoryId: "cat-artesanais",
      removableIngredients: JSON.stringify([
        "Cebola roxa",
        "Alface americana",
        "Tomate",
        "Queijo prato",
        "Maionese da casa",
      ]),
    },
    {
      id: "prod-cheddar-bacon",
      name: "Falcão Cheddar & Bacon",
      description:
        "Pão australiano macio, blend bovino 160g suculento, duplo cheddar cremoso derretido, fatias generosas de bacon crocante e cebola caramelizada no shoyu.",
      price: 27.0,
      imageUrl:
        "https://images.unsplash.com/photo-1553979459-d2229ba7433b?auto=format&fit=crop&w=900&q=80",
      isAvailable: true,
      isFeatured: true,
      categoryId: "cat-artesanais",
      removableIngredients: JSON.stringify([
        "Cebola caramelizada",
        "Bacon crocante",
        "Cheddar cremoso",
      ]),
    },
    {
      id: "prod-ninho-duplo",
      name: "Ninho do Falcão (Duplo)",
      description:
        "Para quem tem fome de verdade: dois blends de 160g (320g de carne), duplo queijo cheddar, bacon em tiras, picles artesanal e molho especial defumado no brioche.",
      price: 34.0,
      imageUrl:
        "https://images.unsplash.com/photo-1594212699903-ec8a3eca50f5?auto=format&fit=crop&w=900&q=80",
      isAvailable: true,
      isFeatured: true,
      categoryId: "cat-artesanais",
      removableIngredients: JSON.stringify([
        "Picles artesanal",
        "Molho defumado",
        "Bacon em tiras",
        "Queijo cheddar",
      ]),
    },
    {
      id: "prod-crispy-chicken",
      name: "Falcão Crispy Chicken",
      description:
        "Sobrecoxa de frango empanada super crocante, queijo mussarela derretido, alface americana, tomate e maionese temperada com ervas no pão brioche.",
      price: 24.0,
      imageUrl:
        "https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?auto=format&fit=crop&w=900&q=80",
      isAvailable: true,
      isFeatured: false,
      categoryId: "cat-artesanais",
      removableIngredients: JSON.stringify([
        "Alface americana",
        "Tomate",
        "Queijo mussarela",
        "Maionese temperada",
      ]),
    },
    {
      id: "prod-combo-individual",
      name: "Combo Falcão Individual",
      description:
        "1 Falcão Clássico (160g) + Batata Frita Individual crocante (150g) + 1 Refrigerante Lata 350ml bem gelado.",
      price: 32.0,
      imageUrl:
        "https://images.unsplash.com/photo-1610440042657-612c34d95e9f?auto=format&fit=crop&w=900&q=80",
      isAvailable: true,
      isFeatured: true,
      categoryId: "cat-combos",
      removableIngredients: JSON.stringify([
        "Cebola roxa",
        "Alface",
        "Tomate",
        "Maionese da casa",
      ]),
    },
    {
      id: "prod-combo-casal",
      name: "Combo Casal Falcão",
      description:
        "2 Falcão Cheddar & Bacon + 1 Porção de Batata Rústica com Cheddar e Bacon + 2 Refrigerantes Lata 350ml. Ideal para dividir!",
      price: 58.0,
      imageUrl:
        "https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=900&q=80",
      isAvailable: true,
      isFeatured: false,
      categoryId: "cat-combos",
      removableIngredients: JSON.stringify([
        "Cebola caramelizada",
        "Cheddar na batata",
        "Bacon na batata",
      ]),
    },
    {
      id: "prod-batata-rustica",
      name: "Batata Rústica com Cheddar e Bacon",
      description:
        "300g de batatas rústicas super crocantes por fora e macias por dentro, cobertas com muito cheddar cremoso e farofa de bacon.",
      price: 18.0,
      imageUrl:
        "https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=900&q=80",
      isAvailable: true,
      isFeatured: false,
      categoryId: "cat-porcoes",
      removableIngredients: JSON.stringify([
        "Cheddar cremoso",
        "Farofa de bacon",
        "Sal temperado",
      ]),
    },
    {
      id: "prod-coca-lata",
      name: "Coca-Cola Lata 350ml",
      description: "Refrigerante Coca-Cola original lata 350ml estupidamente gelada.",
      price: 6.0,
      imageUrl:
        "https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&w=900&q=80",
      isAvailable: true,
      isFeatured: false,
      categoryId: "cat-bebidas",
      removableIngredients: JSON.stringify([]),
    },
    {
      id: "prod-guarana-lata",
      name: "Guaraná Antarctica Lata 350ml",
      description: "Guaraná Antarctica original lata 350ml trincando de gelado.",
      price: 6.0,
      imageUrl:
        "https://images.unsplash.com/photo-1625772299848-391b6a87d7b3?auto=format&fit=crop&w=900&q=80",
      isAvailable: true,
      isFeatured: false,
      categoryId: "cat-bebidas",
      removableIngredients: JSON.stringify([]),
    },
  ];

  for (const prod of productsData) {
    await prisma.product.upsert({
      where: { id: prod.id },
      update: {
        name: prod.name,
        description: prod.description,
        price: prod.price,
        imageUrl: prod.imageUrl,
        isAvailable: prod.isAvailable,
        isFeatured: prod.isFeatured,
        categoryId: prod.categoryId,
        removableIngredients: prod.removableIngredients,
      },
      create: prod,
    });
  }

  // 4. Adicionais
  const addonsData = [
    { id: "addon-bacon", name: "Bacon crocante", price: 4.0, isAvailable: true },
    { id: "addon-cheddar", name: "Cheddar cremoso extra", price: 3.5, isAvailable: true },
    { id: "addon-blend", name: "Blend 160g extra", price: 8.0, isAvailable: true },
    { id: "addon-ovo", name: "Ovo na chapa", price: 2.5, isAvailable: true },
    { id: "addon-cebola", name: "Cebola caramelizada", price: 3.0, isAvailable: true },
    { id: "addon-maionese", name: "Potinho Maionese da Casa", price: 2.5, isAvailable: true },
  ];

  for (const addon of addonsData) {
    await prisma.addon.upsert({
      where: { id: addon.id },
      update: { name: addon.name, price: addon.price, isAvailable: addon.isAvailable },
      create: addon,
    });
  }

  console.log("✅ Seed concluído com sucesso! Cardápio do Falcão Burguer pronto.");
}

main()
  .catch((e) => {
    console.error("❌ Erro ao executar seed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
