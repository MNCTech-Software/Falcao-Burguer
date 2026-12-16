"use client";

import { useEffect } from "react";
import { BASE_PATH, assetPath } from "@/lib/preview-store";

export function PwaRegistrar() {
  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      const swUrl = assetPath("/sw.js");
      const scope = BASE_PATH ? `${BASE_PATH}/` : "/";
      navigator.serviceWorker
        .register(swUrl, { scope })
        .catch((err) => {
          console.warn("Falha ao registrar Service Worker:", err);
        });
    }
  }, []);

  return null;
}
