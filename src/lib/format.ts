export function formatCurrency(value: number): string {
  return value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export function formatOrderNumber(orderNumber: number): string {
  return `#${String(orderNumber).padStart(3, "0")}`;
}

export function formatPhoneMask(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 11);
  if (digits.length === 0) return "";
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export function sanitizeBrazilPhoneForWhatsApp(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("55") && digits.length >= 12) {
    return digits;
  }
  return `55${digits}`;
}

export function parseRemovableIngredients(raw: string | string[]): string[] {
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.map((item) => String(item).trim()).filter(Boolean);
    }
    return [];
  } catch {
    return [];
  }
}

export const STORE_TIMEZONE = "America/Sao_Paulo";

interface TimeZoneDateParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

export function getSaoPauloDateParts(date: Date = new Date()): TimeZoneDateParts {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: STORE_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const values: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== "literal") {
      values[part.type] = Number(part.value);
    }
  }

  return {
    year: values.year,
    month: values.month,
    day: values.day,
    hour: values.hour === 24 ? 0 : values.hour,
    minute: values.minute,
    second: values.second,
  };
}

function getTimeZoneOffsetMs(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const values: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== "literal") {
      values[part.type] = Number(part.value);
    }
  }

  const asUtc = Date.UTC(
    values.year,
    values.month - 1,
    values.day,
    values.hour === 24 ? 0 : values.hour,
    values.minute,
    values.second
  );
  const dateSecondsUtc = Math.floor(date.getTime() / 1000) * 1000;
  return asUtc - dateSecondsUtc;
}

/**
 * Retorna o instante exato (em UTC) correspondente a 00:00:00 do dia atual
 * no fuso horário de Brasília/São Paulo (America/Sao_Paulo), evitando que
 * pedidos virem o dia às 21h em servidores UTC.
 */
export function getStartOfDayInSaoPaulo(now: Date = new Date()): Date {
  const { year, month, day } = getSaoPauloDateParts(now);
  const utcMidnight = Date.UTC(year, month - 1, day, 0, 0, 0);
  const offset1 = getTimeZoneOffsetMs(new Date(utcMidnight), STORE_TIMEZONE);
  const candidate = utcMidnight - offset1;
  const offset2 = getTimeZoneOffsetMs(new Date(candidate), STORE_TIMEZONE);
  return new Date(utcMidnight - offset2);
}

export function formatTimeInSaoPaulo(isoOrDate: string | Date): string {
  const date = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  return date.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: STORE_TIMEZONE,
  });
}

export function generatePickupSlots(
  prepTimeMinutes: number,
  openingHoursText?: string
): string[] {
  const nowParts = getSaoPauloDateParts(new Date());
  let closeHour = 23;
  let closeMinute = 30;
  let openHour = 18;
  let openMinute = 30;

  if (openingHoursText) {
    const matches = openingHoursText.match(/(\d{1,2})h(\d{2})?/g);
    if (matches && matches.length >= 2) {
      const parseTime = (token: string) => {
        const [h, m] = token.split("h");
        return { h: parseInt(h, 10), m: m ? parseInt(m, 10) : 0 };
      };
      const start = parseTime(matches[0]);
      const end = parseTime(matches[1]);
      if (!Number.isNaN(start.h)) {
        openHour = start.h;
        openMinute = start.m;
      }
      if (!Number.isNaN(end.h)) {
        closeHour = end.h;
        closeMinute = end.m;
      }
    }
  }

  const openTotalMin = openHour * 60 + openMinute;
  const closeTotalMin = closeHour * 60 + closeMinute;
  const currentTotalMin = nowParts.hour * 60 + nowParts.minute;

  // Mínimo: agora (America/Sao_Paulo) + tempo de preparo arredondado para cima de 15 em 15 min
  const earliestFromNow =
    Math.ceil((currentTotalMin + Math.max(prepTimeMinutes, 15)) / 15) * 15;
  const firstSlotMin = Math.max(earliestFromNow, openTotalMin);

  const slots: string[] = [];
  for (let m = firstSlotMin; m <= closeTotalMin; m += 15) {
    const hh = String(Math.floor(m / 60) % 24).padStart(2, "0");
    const mm = String(m % 60).padStart(2, "0");
    slots.push(`${hh}:${mm}`);
  }

  // Fallback caso já esteja perto do fechamento: oferece próximos 4 horários de 15 em 15 min
  if (slots.length === 0) {
    const fallbackStart = Math.ceil((currentTotalMin + 15) / 15) * 15;
    for (let i = 0; i < 4; i++) {
      const m = fallbackStart + i * 15;
      const hh = String(Math.floor(m / 60) % 24).padStart(2, "0");
      const mm = String(m % 60).padStart(2, "0");
      slots.push(`${hh}:${mm}`);
    }
  }

  return slots;
}
