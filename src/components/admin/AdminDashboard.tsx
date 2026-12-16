"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ClipboardList,
  ExternalLink,
  LogOut,
  QrCode,
  UtensilsCrossed,
} from "lucide-react";
import type {
  AddonDTO,
  CategoryWithProductsDTO,
  OrderDTO,
  OrderStatus,
  StoreConfigDTO,
} from "@/types/menu";
import { PinLogin } from "@/components/admin/PinLogin";
import { AdminOrdersTab } from "@/components/admin/AdminOrdersTab";
import { AdminMenuTab } from "@/components/admin/AdminMenuTab";
import { AdminSettingsQrTab } from "@/components/admin/AdminSettingsQrTab";
import {
  IS_STATIC_PREVIEW,
  assetPath,
  previewGetMenu,
  previewGetOrders,
  previewGetStore,
  previewIsAuthenticated,
  previewLogout,
  previewUpdateOrderStatus,
  previewUpdateStore,
} from "@/lib/preview-store";

type AdminTab = "orders" | "menu" | "settings";

function playNewOrderChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [880, 1174.66];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.18, ctx.currentTime + i * 0.16);
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        ctx.currentTime + i * 0.16 + 0.3
      );
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.16);
      osc.stop(ctx.currentTime + i * 0.16 + 0.32);
    });
  } catch {
    // navegador pode bloquear som antes de interação
  }
}

export function AdminDashboard({
  initialAuthenticated,
}: {
  initialAuthenticated: boolean;
}) {
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);
  const [activeTab, setActiveTab] = useState<AdminTab>("orders");
  const [store, setStore] = useState<StoreConfigDTO | null>(null);
  const [categories, setCategories] = useState<CategoryWithProductsDTO[]>([]);
  const [addons, setAddons] = useState<AddonDTO[]>([]);
  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const knownOrderIdsRef = useRef<Set<string>>(new Set());
  const firstLoadRef = useRef(true);

  useEffect(() => {
    if (IS_STATIC_PREVIEW && !initialAuthenticated && previewIsAuthenticated()) {
      setAuthenticated(true);
    }
  }, [initialAuthenticated]);

  const fetchStoreAndMenu = useCallback(async () => {
    if (IS_STATIC_PREVIEW) {
      setStore(previewGetStore(true));
      const m = previewGetMenu(true);
      setCategories(m.categories);
      setAddons(m.addons);
      return;
    }

    const [storeRes, menuRes] = await Promise.all([
      fetch("/api/store", { cache: "no-store" }),
      fetch("/api/menu?includeInactive=true", { cache: "no-store" }),
    ]);

    if (storeRes.ok) {
      const s = await storeRes.json();
      setStore(s);
    }
    if (menuRes.ok) {
      const m = await menuRes.json();
      setCategories(m.categories ?? []);
      setAddons(m.addons ?? []);
    }
  }, []);

  const fetchOrders = useCallback(async () => {
    setLoadingOrders(true);
    try {
      let incoming: OrderDTO[] = [];

      if (IS_STATIC_PREVIEW) {
        incoming = previewGetOrders("today");
      } else {
        const res = await fetch("/api/orders", { cache: "no-store" });
        if (res.status === 401) {
          setAuthenticated(false);
          return;
        }
        if (!res.ok) return;
        const data = await res.json();
        incoming = data.orders ?? [];
      }

      // Alerta sonoro para novos pedidos após a primeira carga
      if (!firstLoadRef.current) {
        const hasBrandNew = incoming.some(
          (o) => o.status === "NEW" && !knownOrderIdsRef.current.has(o.id)
        );
        if (hasBrandNew && soundEnabled) {
          playNewOrderChime();
        }
      }

      knownOrderIdsRef.current = new Set(incoming.map((o) => o.id));
      firstLoadRef.current = false;
      setOrders(incoming);
    } finally {
      setLoadingOrders(false);
    }
  }, [soundEnabled]);

  useEffect(() => {
    if (!authenticated) return;
    firstLoadRef.current = true;
    void fetchStoreAndMenu();
    void fetchOrders();

    // Sincronização imediata entre abas no modo prévia estática
    const onStorage = () => {
      if (IS_STATIC_PREVIEW) {
        void fetchStoreAndMenu();
        void fetchOrders();
      }
    };
    window.addEventListener("storage", onStorage);

    // Polling automático a cada 10 segundos
    const timer = window.setInterval(() => {
      void fetchOrders();
    }, 10000);

    return () => {
      window.removeEventListener("storage", onStorage);
      window.clearInterval(timer);
    };
  }, [authenticated, fetchStoreAndMenu, fetchOrders]);

  const handleSaveStore = async (
    payload: Partial<StoreConfigDTO>
  ): Promise<boolean> => {
    if (IS_STATIC_PREVIEW) {
      const updated = previewUpdateStore(payload);
      setStore(updated);
      return true;
    }

    const res = await fetch("/api/store", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.status === 401) {
      setAuthenticated(false);
      return false;
    }
    if (!res.ok) return false;
    const updated = await res.json();
    setStore(updated);
    return true;
  };

  const handleUpdateOrderStatus = async (
    orderId: string,
    status: OrderStatus
  ) => {
    if (IS_STATIC_PREVIEW) {
      if (previewUpdateOrderStatus(orderId, status)) {
        setOrders((prev) =>
          prev.map((o) => (o.id === orderId ? { ...o, status } : o))
        );
      }
      return;
    }

    const res = await fetch(`/api/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status } : o))
      );
    }
  };

  const handleLogout = async () => {
    if (IS_STATIC_PREVIEW) {
      previewLogout();
    } else {
      await fetch("/api/admin/auth", { method: "DELETE" });
    }
    try {
      sessionStorage.removeItem("falcao_admin_unlocked");
    } catch {
      // ignora
    }
    setAuthenticated(false);
  };

  if (!authenticated) {
    return <PinLogin onSuccess={() => setAuthenticated(true)} />;
  }

  const newOrdersCount = orders.filter((o) => o.status === "NEW").length;

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-12">
      {/* Header do Painel (oculto na impressão da placa QR) */}
      <header className="no-print sticky top-0 z-30 border-b-4 border-[#F27D16] bg-[#2B2B2B] text-white shadow-md">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3.5">
          <div className="flex items-center gap-3">
            <img
              src={assetPath("/logo.png")}
              alt="Falcão Burguer"
              className="h-11 w-11 rounded-xl border border-[#F27D16] object-cover"
            />
            <div>
              <h1 className="text-base font-extrabold leading-tight">
                Painel do Chapeiro
              </h1>
              <p className="text-xs text-zinc-300">
                {store?.name ?? "Falcão Burguer"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/"
              target="_blank"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-white/10 px-3 text-xs font-bold text-white transition hover:bg-white/20"
            >
              Ver Menu
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Sair do painel"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-zinc-300 transition hover:bg-red-500/30 hover:text-white"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Navegação das 3 Abas */}
        <div className="mx-auto grid max-w-2xl grid-cols-3 border-t border-white/10 px-2">
          <button
            type="button"
            onClick={() => setActiveTab("orders")}
            className={`relative flex min-h-12 items-center justify-center gap-1.5 border-b-2 text-xs font-extrabold transition sm:text-sm ${
              activeTab === "orders"
                ? "border-[#FACC15] text-[#FACC15]"
                : "border-transparent text-zinc-300 hover:text-white"
            }`}
          >
            <ClipboardList className="h-4 w-4" />
            <span>Pedidos</span>
            {newOrdersCount > 0 && (
              <span className="rounded-full bg-[#F27D16] px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                {newOrdersCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("menu")}
            className={`flex min-h-12 items-center justify-center gap-1.5 border-b-2 text-xs font-extrabold transition sm:text-sm ${
              activeTab === "menu"
                ? "border-[#FACC15] text-[#FACC15]"
                : "border-transparent text-zinc-300 hover:text-white"
            }`}
          >
            <UtensilsCrossed className="h-4 w-4" />
            <span>Cardápio</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("settings")}
            className={`flex min-h-12 items-center justify-center gap-1.5 border-b-2 text-xs font-extrabold transition sm:text-sm ${
              activeTab === "settings"
                ? "border-[#FACC15] text-[#FACC15]"
                : "border-transparent text-zinc-300 hover:text-white"
            }`}
          >
            <QrCode className="h-4 w-4" />
            <span>Config & QR</span>
          </button>
        </div>
      </header>

      {/* Conteúdo Principal */}
      <main className="mx-auto max-w-2xl px-4 py-5">
        {!store ? (
          <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center text-sm font-bold text-zinc-500">
            Carregando painel do Falcão Burguer...
          </div>
        ) : activeTab === "orders" ? (
          <AdminOrdersTab
            store={store}
            orders={orders}
            loadingOrders={loadingOrders}
            soundEnabled={soundEnabled}
            onToggleSound={() => setSoundEnabled((v) => !v)}
            onRefreshOrders={() => void fetchOrders()}
            onToggleStoreOpen={async (nextOpen) => {
              await handleSaveStore({ isOpen: nextOpen });
            }}
            onChangePrepTime={async (minutes) => {
              await handleSaveStore({ prepTimeMinutes: minutes });
            }}
            onUpdateOrderStatus={handleUpdateOrderStatus}
          />
        ) : activeTab === "menu" ? (
          <AdminMenuTab
            categories={categories}
            addons={addons}
            onRefreshMenu={fetchStoreAndMenu}
          />
        ) : (
          <AdminSettingsQrTab store={store} onSaveStore={handleSaveStore} />
        )}
      </main>
    </div>
  );
}
