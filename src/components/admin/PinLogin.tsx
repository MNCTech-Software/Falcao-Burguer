"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Delete, Loader2, Lock } from "lucide-react";
import {
  IS_STATIC_PREVIEW,
  assetPath,
  previewAuthenticate,
} from "@/lib/preview-store";

interface PinLoginProps {
  onSuccess: () => void;
}

export function PinLogin({ onSuccess }: PinLoginProps) {
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const submitPin = useCallback(
    async (code: string) => {
      if (submittingRef.current) return;
      submittingRef.current = true;
      setLoading(true);
      setError(null);
      try {
        if (IS_STATIC_PREVIEW) {
          const result = previewAuthenticate(code);
          if (!result.ok) {
            setError(result.error || "PIN inválido.");
            setPin("");
            return;
          }
          try {
            sessionStorage.setItem("falcao_admin_unlocked", "1");
          } catch {
            // ignora erro de sessionStorage
          }
          onSuccess();
          return;
        }

        const res = await fetch("/api/admin/auth", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pin: code }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "PIN inválido.");
          setPin("");
          return;
        }
        try {
          sessionStorage.setItem("falcao_admin_unlocked", "1");
        } catch {
          // ignora erro de sessionStorage
        }
        onSuccess();
      } catch {
        setError("Erro de conexão. Tente novamente.");
        setPin("");
      } finally {
        submittingRef.current = false;
        setLoading(false);
      }
    },
    [onSuccess]
  );

  const handleDigit = useCallback(
    (digit: string) => {
      if (loading || submittingRef.current) return;
      setError(null);
      setPin((prev) => (prev.length >= 4 ? prev : prev + digit));
    },
    [loading]
  );

  const handleBackspace = useCallback(() => {
    if (loading || submittingRef.current) return;
    setPin((prev) => prev.slice(0, -1));
  }, [loading]);

  useEffect(() => {
    if (pin.length === 4 && !loading && !submittingRef.current) {
      void submitPin(pin);
    }
  }, [pin, loading, submitPin]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= "0" && e.key <= "9") {
        handleDigit(e.key);
      } else if (e.key === "Backspace") {
        handleBackspace();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleDigit, handleBackspace]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#2B2B2B] px-4 py-8 text-white">
      <div className="w-full max-w-sm rounded-3xl border border-white/10 bg-[#18181B] p-6 shadow-2xl">
        <div className="flex flex-col items-center text-center">
          <div className="h-16 w-16 overflow-hidden rounded-2xl border-2 border-[#F27D16] bg-[#2B2B2B] shadow">
            <img
              src={assetPath("/logo.png")}
              alt="Falcão Burguer"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#F27D16]/20 px-3 py-1 text-xs font-extrabold text-[#FACC15]">
            <Lock className="h-3.5 w-3.5" />
            Painel do Chapeiro
          </div>
          <h1 className="mt-2 text-xl font-extrabold">Digite o PIN de acesso</h1>
          <p className="mt-1 text-xs text-zinc-400">
            Acesso restrito à equipe da chapa
          </p>
        </div>

        {/* Bolinhas do PIN */}
        <div className="mt-6 flex items-center justify-center gap-4">
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < pin.length;
            return (
              <div
                key={idx}
                className={`flex h-12 w-12 items-center justify-center rounded-2xl border-2 transition ${
                  filled
                    ? "border-[#F27D16] bg-[#F27D16]/20"
                    : "border-zinc-700 bg-zinc-900"
                }`}
              >
                <span
                  className={`h-3.5 w-3.5 rounded-full transition ${
                    filled ? "scale-100 bg-[#F27D16]" : "scale-0 bg-transparent"
                  }`}
                />
              </div>
            );
          })}
        </div>

        {error && (
          <p className="mt-4 rounded-xl bg-red-500/15 px-3 py-2 text-center text-xs font-bold text-red-300">
            {error}
          </p>
        )}

        {loading && (
          <div className="mt-4 flex items-center justify-center gap-2 text-xs font-bold text-[#FACC15]">
            <Loader2 className="h-4 w-4 animate-spin" />
            Verificando PIN...
          </div>
        )}

        {/* Teclado numérico rápido (touch >= 56px) */}
        <div className="mt-6 grid grid-cols-3 gap-3">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
            <button
              key={digit}
              type="button"
              disabled={loading}
              onClick={() => handleDigit(digit)}
              className="flex h-14 items-center justify-center rounded-2xl bg-[#2B2B2B] text-xl font-extrabold text-white transition hover:bg-zinc-700 active:scale-95 disabled:opacity-50"
            >
              {digit}
            </button>
          ))}

          <Link
            href="/"
            className="flex h-14 items-center justify-center gap-1 rounded-2xl bg-zinc-800/70 text-xs font-bold text-zinc-300 transition hover:bg-zinc-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Menu
          </Link>

          <button
            type="button"
            disabled={loading}
            onClick={() => handleDigit("0")}
            className="flex h-14 items-center justify-center rounded-2xl bg-[#2B2B2B] text-xl font-extrabold text-white transition hover:bg-zinc-700 active:scale-95 disabled:opacity-50"
          >
            0
          </button>

          <button
            type="button"
            disabled={loading || pin.length === 0}
            onClick={handleBackspace}
            aria-label="Apagar dígito"
            className="flex h-14 items-center justify-center rounded-2xl bg-zinc-800/70 text-zinc-300 transition hover:bg-zinc-700 active:scale-95 disabled:opacity-40"
          >
            <Delete className="h-6 w-6" />
          </button>
        </div>
      </div>
    </div>
  );
}
