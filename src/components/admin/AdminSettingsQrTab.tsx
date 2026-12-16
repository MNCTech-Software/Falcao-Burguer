"use client";

import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  CheckCircle2,
  Loader2,
  Printer,
  QrCode,
  Save,
  Settings,
} from "lucide-react";
import type { StoreConfigDTO } from "@/types/menu";
import { BASE_PATH, assetPath } from "@/lib/preview-store";

interface AdminSettingsQrTabProps {
  store: StoreConfigDTO;
  onSaveStore: (payload: Partial<StoreConfigDTO>) => Promise<boolean>;
}

export function AdminSettingsQrTab({
  store,
  onSaveStore,
}: AdminSettingsQrTabProps) {
  const [name, setName] = useState(store.name);
  const [whatsappNumber, setWhatsappNumber] = useState(store.whatsappNumber);
  const [address, setAddress] = useState(store.address);
  const [openingHours, setOpeningHours] = useState(store.openingHours);
  const [adminPin, setAdminPin] = useState(store.adminPin ?? "1234");
  const [menuUrl, setMenuUrl] = useState("https://falcaoburguer.app");
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setName(store.name);
    setWhatsappNumber(store.whatsappNumber);
    setAddress(store.address);
    setOpeningHours(store.openingHours);
    if (store.adminPin) setAdminPin(store.adminPin);
  }, [store]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setMenuUrl(
        `${window.location.origin}${BASE_PATH ? `${BASE_PATH}/` : ""}`
      );
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    try {
      const ok = await onSaveStore({
        name: name.trim(),
        whatsappNumber: whatsappNumber.replace(/\D/g, ""),
        address: address.trim(),
        openingHours: openingHours.trim(),
        adminPin: adminPin.trim(),
      });
      if (ok) {
        setSavedNotice(true);
        window.setTimeout(() => setSavedNotice(false), 3000);
      }
    } finally {
      setSaving(false);
    }
  };

  const handlePrintPoster = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Formulário de Configurações do Trailer */}
      <form
        onSubmit={handleSubmit}
        className="no-print space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs"
      >
        <div className="flex items-center gap-2">
          <Settings className="h-5 w-5 text-[#F27D16]" />
          <h2 className="text-base font-extrabold text-[#18181B]">
            Dados do Trailer & Acesso
          </h2>
        </div>

        <div>
          <label className="block text-xs font-bold text-zinc-600">
            Nome da Hamburgueria
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 h-12 w-full rounded-xl border border-zinc-300 px-3.5 text-sm font-semibold focus:border-[#F27D16] focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-zinc-600">
            WhatsApp para Receber Pedidos (com DDI 55 + DDD)
          </label>
          <input
            type="text"
            inputMode="numeric"
            required
            value={whatsappNumber}
            onChange={(e) => setWhatsappNumber(e.target.value)}
            placeholder="5581999999999"
            className="mt-1 h-12 w-full rounded-xl border border-zinc-300 px-3.5 text-sm font-semibold focus:border-[#F27D16] focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-zinc-600">
            Endereço do Trailer (Retirada no Balcão)
          </label>
          <input
            type="text"
            required
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="mt-1 h-12 w-full rounded-xl border border-zinc-300 px-3.5 text-sm font-semibold focus:border-[#F27D16] focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-bold text-zinc-600">
              Horário de Funcionamento
            </label>
            <input
              type="text"
              required
              value={openingHours}
              onChange={(e) => setOpeningHours(e.target.value)}
              placeholder="Ter a Dom • 18h30 às 23h30"
              className="mt-1 h-12 w-full rounded-xl border border-zinc-300 px-3.5 text-sm font-semibold focus:border-[#F27D16] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-600">
              PIN do Painel (4 dígitos)
            </label>
            <input
              type="text"
              inputMode="numeric"
              pattern="\d{4}"
              maxLength={4}
              required
              value={adminPin}
              onChange={(e) =>
                setAdminPin(e.target.value.replace(/\D/g, "").slice(0, 4))
              }
              className="mt-1 h-12 w-full rounded-xl border border-zinc-300 px-3.5 text-sm font-extrabold tracking-widest focus:border-[#F27D16] focus:outline-none"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#F27D16] px-4 text-sm font-extrabold text-white shadow hover:bg-[#EA580C] disabled:opacity-50"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : savedNotice ? (
            <CheckCircle2 className="h-5 w-5" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          {savedNotice ? "Configurações Salvas!" : "Salvar Configurações"}
        </button>
      </form>

      {/* QR Code do Balcão + Prévia e Impressão da Placa A5/A6 */}
      <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs">
        <div className="no-print flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-base font-extrabold text-[#18181B]">
              <QrCode className="h-5 w-5 text-[#F27D16]" />
              Placa QR Code do Balcão
            </h2>
            <p className="text-xs text-zinc-500">
              Imprima em A5 ou A6 para colar no trailer e nas mesas
            </p>
          </div>

          <button
            type="button"
            onClick={handlePrintPoster}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#2B2B2B] px-4 text-sm font-extrabold text-white shadow transition hover:bg-[#18181B] active:scale-[0.98]"
          >
            <Printer className="h-5 w-5 text-[#FACC15]" />
            Imprimir Placa QR Code
          </button>
        </div>

        <div className="no-print">
          <label className="block text-xs font-bold text-zinc-600">
            URL pública do cardápio (usada no QR Code)
          </label>
          <input
            type="url"
            value={menuUrl}
            onChange={(e) => setMenuUrl(e.target.value)}
            className="mt-1 h-11 w-full rounded-xl border border-zinc-300 bg-[#F8FAFC] px-3.5 text-xs font-semibold text-[#18181B] focus:border-[#F27D16] focus:outline-none"
          />
        </div>

        {/* PLACA ESTILIZADA A5/A6 (Visível na tela e formatada 100% para impressão) */}
        <div className="print-only-poster mx-auto flex max-w-md flex-col items-center justify-between overflow-hidden rounded-3xl border-4 border-[#2B2B2B] bg-white text-center shadow-lg">
          {/* Topo Grafite + Laranja */}
          <div className="w-full border-b-4 border-[#F27D16] bg-[#2B2B2B] px-6 py-6 text-white">
            <div className="mx-auto h-20 w-20 overflow-hidden rounded-2xl border-2 border-[#F27D16] bg-[#18181B] shadow-md">
              <img
                src={assetPath("/logo.png")}
                alt={name}
                className="h-full w-full object-cover"
              />
            </div>
            <h3 className="mt-3 text-2xl font-extrabold uppercase tracking-tight">
              {name}
            </h3>
            <span className="mt-1.5 inline-block rounded-full bg-[#FACC15] px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-[#18181B]">
              Retirada no Balcão
            </span>
          </div>

          {/* Corpo com QR Code em Alta Resolução */}
          <div className="flex flex-col items-center px-6 py-6">
            <p className="text-xl font-extrabold leading-tight text-[#18181B]">
              Escaneie para pedir sem fila!
            </p>
            <p className="mt-1 text-xs font-semibold text-zinc-500">
              Aponte a câmera do celular, monte seu artesanal e envie direto no
              WhatsApp.
            </p>

            <div className="mt-5 rounded-3xl border-4 border-[#F27D16] bg-white p-4 shadow-md">
              <QRCodeSVG
                value={menuUrl || "https://falcaoburguer.app"}
                size={220}
                level="H"
                bgColor="#FFFFFF"
                fgColor="#18181B"
              />
            </div>

            <p className="mt-4 max-w-[260px] break-all rounded-full bg-[#F8FAFC] px-3.5 py-1.5 text-[11px] font-bold text-zinc-600 ring-1 ring-zinc-200">
              {menuUrl}
            </p>
          </div>

          {/* Rodapé da Placa */}
          <div className="w-full bg-[#F27D16] px-6 py-3 text-white">
            <p className="text-xs font-extrabold">{openingHours}</p>
            <p className="mt-0.5 text-[11px] font-medium opacity-95">
              {address}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
