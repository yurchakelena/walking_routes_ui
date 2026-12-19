import { describe, expect, it } from "vitest";
import {
  DEFAULT_API_URL,
  formatDuration,
  getRemainingMinutes,
  normalizeApiUrl,
} from "./utils";

describe("Walking Routes UI utils", () => {
  it("нормализует адрес сервера и убирает лишние слэши", () => {
    expect(normalizeApiUrl("  http://localhost:8000///  ")).toBe(
      "http://localhost:8000",
    );
    expect(normalizeApiUrl("")).toBe(DEFAULT_API_URL);
  });

  it("корректно форматирует длительность прогулки в часы и минуты", () => {
    expect(formatDuration(0)).toBe("0 мин");
    expect(formatDuration(45)).toBe("45 мин");
    expect(formatDuration(120)).toBe("2 ч");
    expect(formatDuration(135)).toBe("2 ч 15 мин");
  });

  it("правильно вычисляет оставшееся время прогулки", () => {
    expect(getRemainingMinutes(120, 45)).toBe(75);
    expect(getRemainingMinutes(60, 80)).toBe(0);
  });
});
