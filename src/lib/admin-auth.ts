import crypto from "crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";

export const ADMIN_COOKIE_NAME = "falcao_admin_session";
const TOKEN_SALT = "falcao-burguer-pin-session-v1";

export function hashAdminPin(pin: string): string {
  return crypto
    .createHash("sha256")
    .update(`${TOKEN_SALT}:${pin}`)
    .digest("hex");
}

export async function getStoreConfig() {
  let store = await prisma.storeConfig.findUnique({ where: { id: 1 } });
  if (!store) {
    store = await prisma.storeConfig.create({
      data: {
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
  }
  return store;
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  if (!token) return false;
  const store = await getStoreConfig();
  return token === hashAdminPin(store.adminPin);
}
