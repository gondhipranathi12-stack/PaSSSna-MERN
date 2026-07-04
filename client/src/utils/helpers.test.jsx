import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import {
  money, shortDate, labelize, initials, passwordStrength,
  localDateValue, localDateTimeValue, absoluteUrl, isValidPhoneNumber,
  formatTimeValue, formatReservationDate, categoryLabel,
  normalizeMenuCategory, menuCategoryHref, menuItemId, findMenuItemById,
  selectedMenuItems, looksLikeLaunchPlaceholder, cleanPublicText,
  SmartImage, JsonLd
} from "./helpers.jsx";

describe("money", () => {
  it("formats LKR amounts", () => {
    expect(money(1000)).toContain("1,000");
    expect(money(0)).toContain("0");
    expect(money(99.5)).toContain("99");
  });
  it("handles falsy values", () => {
    expect(money(null)).toContain("0");
    expect(money(undefined)).toContain("0");
  });
});

describe("shortDate", () => {
  it("formats ISO date strings", () => {
    const result = shortDate("2026-06-01T12:00:00.000Z");
    expect(result).toBeTruthy();
    expect(typeof result).toBe("string");
  });
  it("returns N/A for falsy", () => {
    expect(shortDate(null)).toBe("N/A");
    expect(shortDate(undefined)).toBe("N/A");
    expect(shortDate("")).toBe("N/A");
  });
});

describe("labelize", () => {
  it("converts snake_case and plain strings to labels", () => {
    expect(labelize("snake_case")).toBe("Snake Case");
    expect(labelize("already label")).toBe("Already Label");
    expect(labelize("camelCase")).toBe("CamelCase");
  });
});

describe("initials", () => {
  it("extracts initials from names", () => {
    expect(initials("John Doe")).toBe("JD");
    expect(initials("Alice")).toBe("A");
    expect(initials("")).toBe("");
  });
});

describe("passwordStrength", () => {
  it("rates weak passwords", () => {
    const result = passwordStrength("short");
    expect(result.level).toBe(0);
    expect(result.label).toBe("Too weak");
  });
  it("rates strong passwords", () => {
    const result = passwordStrength("Strong-Pass-123!");
    expect(result.level).toBeGreaterThanOrEqual(3);
  });
  it("rates medium passwords", () => {
    const r1 = passwordStrength("abcdefgh");
    expect(r1.level).toBe(1);
    expect(r1.label).toBe("Basic");
    const r2 = passwordStrength("Abcdefgh");
    expect(r2.level).toBe(2);
    expect(r2.label).toBe("Good");
    const r3 = passwordStrength("Abcd1234");
    expect(r3.level).toBe(3);
    expect(r3.label).toBe("Strong");
  });
  it("never returns less than 12%", () => {
    expect(passwordStrength("").percent).toBeGreaterThanOrEqual(12);
  });
});

describe("localDateValue", () => {
  it("returns YYYY-MM-DD format", () => {
    const result = localDateValue(new Date("2026-06-01"));
    expect(result).toBe("2026-06-01");
  });
  it("defaults to today", () => {
    const result = localDateValue();
    expect(result).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("localDateTimeValue", () => {
  it("returns YYYY-MM-DDTHH:MM format", () => {
    const result = localDateTimeValue(new Date("2026-06-01T12:30:00"));
    expect(result).toBe("2026-06-01T12:30");
  });
  it("defaults to now", () => {
    expect(localDateTimeValue()).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
  });
});

describe("absoluteUrl", () => {
  it("preserves absolute URLs", () => {
    expect(absoluteUrl("https://example.com/path")).toBe("https://example.com/path");
  });
  it("prepends PUBLIC_SITE_URL for relative paths", () => {
    const result = absoluteUrl("/menu");
    expect(result).toMatch(/^https?:\/\/.*\/menu$/);
  });
  it("adds leading slash when missing", () => {
    const result = absoluteUrl("menu");
    expect(result).toMatch(/\/menu$/);
  });
  it("defaults to root", () => {
    const result = absoluteUrl();
    expect(result).toMatch(/\/$/);
  });
});

describe("isValidPhoneNumber", () => {
  it("accepts Sri Lankan mobile numbers", () => {
    expect(isValidPhoneNumber("94771234568")).toBe(true);
    expect(isValidPhoneNumber("0773124568")).toBe(true);
  });
  it("rejects too short", () => {
    expect(isValidPhoneNumber("123")).toBe(false);
    expect(isValidPhoneNumber("")).toBe(false);
  });
  it("rejects too long", () => {
    expect(isValidPhoneNumber("1".repeat(20))).toBe(false);
  });
  it("rejects sequential digits", () => {
    expect(isValidPhoneNumber("01234567890")).toBe(false);
  });
  it("rejects repeated digits", () => {
    expect(isValidPhoneNumber("1111111111")).toBe(false);
  });
  it("rejects uniform digits", () => {
    expect(isValidPhoneNumber("0777777777")).toBe(false);
  });
  it("rejects less than 3 unique digits", () => {
    expect(isValidPhoneNumber("07777777777")).toBe(false);
  });
});

describe("formatTimeValue", () => {
  it("formats time from HH:MM string", () => {
    const result = formatTimeValue("14:30");
    expect(typeof result).toBe("string");
    expect(result).not.toBe("-");
  });
  it("returns dash for falsy", () => {
    expect(formatTimeValue("")).toBe("-");
    expect(formatTimeValue(null)).toBe("-");
    expect(formatTimeValue(undefined)).toBe("-");
  });
});

describe("formatReservationDate", () => {
  it("formats from reservationDate", () => {
    const result = formatReservationDate({ reservationDate: "2026-06-01T12:00:00Z" });
    expect(result).toContain("Jun");
    expect(result).toContain("2026");
  });
  it("returns dash for empty", () => {
    expect(formatReservationDate({})).toBe("-");
    expect(formatReservationDate()).toBe("-");
  });
});

describe("normalizeMenuCategory", () => {
  it("normalizes aliases", () => {
    expect(normalizeMenuCategory("main_course")).toBe("main");
    expect(normalizeMenuCategory("beverage")).toBe("drink");
    expect(normalizeMenuCategory("appetizers")).toBe("appetizer");
  });
  it("passes through known categories", () => {
    expect(normalizeMenuCategory("main")).toBe("main");
    expect(normalizeMenuCategory("dessert")).toBe("dessert");
  });
  it("defaults to main", () => {
    expect(normalizeMenuCategory()).toBe("main");
  });
});

describe("categoryLabel", () => {
  it("returns human labels", () => {
    expect(categoryLabel("main")).toBe("Main Course");
    expect(categoryLabel("drink")).toBe("Drink");
  });
  it("handles unknown categories", () => {
    expect(categoryLabel("unknown_cat")).toBe("unknown cat");
  });
});

describe("menuCategoryHref", () => {
  it("returns /menu for all", () => {
    expect(menuCategoryHref("all")).toBe("/menu");
  });
  it("returns query for other categories", () => {
    expect(menuCategoryHref("main")).toContain("?category=");
  });
});

describe("menuItemId", () => {
  it("extracts _id or id", () => {
    expect(menuItemId({ _id: "abc" })).toBe("abc");
    expect(menuItemId({ id: "xyz" })).toBe("xyz");
    expect(menuItemId({})).toBe("");
  });
});

describe("findMenuItemById", () => {
  it("finds item by _id", () => {
    const items = [{ _id: "1", name: "A" }, { _id: "2", name: "B" }];
    expect(findMenuItemById(items, "1").name).toBe("A");
  });
  it("returns null for missing", () => {
    expect(findMenuItemById([], "x")).toBeUndefined();
  });
});

describe("selectedMenuItems", () => {
  it("returns matched items with limit", () => {
    const items = [{ _id: "1", name: "A" }, { _id: "2", name: "B" }, { _id: "3", name: "C" }];
    const result = selectedMenuItems(items, ["1", "3"]);
    expect(result).toHaveLength(2);
    expect(result[0].name).toBe("A");
  });
  it("deduplicates and limits", () => {
    const items = [{ _id: "1", name: "A" }];
    expect(selectedMenuItems(items, ["1", "1", "1"])).toHaveLength(1);
  });
});

describe("looksLikeLaunchPlaceholder", () => {
  it("detects placeholder patterns", () => {
    expect(looksLikeLaunchPlaceholder("...")).toBe(true);
    expect(looksLikeLaunchPlaceholder("replace-me")).toBe(true);
    expect(looksLikeLaunchPlaceholder("your-text")).toBe(true);
    expect(looksLikeLaunchPlaceholder("user@example.com")).toBe(true);
    expect(looksLikeLaunchPlaceholder("")).toBe(true);
  });
  it("accepts real values", () => {
    expect(looksLikeLaunchPlaceholder("PaSSSna Restaurant")).toBe(false);
    expect(looksLikeLaunchPlaceholder("0771234567")).toBe(false);
  });
});

describe("cleanPublicText", () => {
  it("returns empty for placeholders", () => {
    expect(cleanPublicText("...")).toBe("");
    expect(cleanPublicText("replace-me")).toBe("");
  });
  it("returns trimmed text for real content", () => {
    expect(cleanPublicText("  Hello  ")).toBe("Hello");
  });
  it("checks custom placeholder list", () => {
    expect(cleanPublicText("CustomPlaceholder", ["CustomPlaceholder"])).toBe("");
  });
});

describe("SmartImage", () => {
  it("returns null when no source", () => {
    const { container } = render(<SmartImage />);
    expect(container.innerHTML).toBe("");
  });
  it("renders img with src", () => {
    const { container } = render(<SmartImage src="https://example.com/img.jpg" alt="test" />);
    const img = container.querySelector("img");
    expect(img).toBeTruthy();
    expect(img.getAttribute("src")).toBe("https://example.com/img.jpg");
    expect(img.getAttribute("alt")).toBe("test");
  });
  it("resolves image.url", () => {
    const { container } = render(<SmartImage image={{ url: "https://example.com/img.jpg", alt: "alt" }} />);
    expect(container.querySelector("img").getAttribute("src")).toBe("https://example.com/img.jpg");
  });
  it("adds lazy loading by default", () => {
    const { container } = render(<SmartImage src="https://example.com/img.jpg" />);
    expect(container.querySelector("img").getAttribute("loading")).toBe("lazy");
  });
});

describe("JsonLd", () => {
  it("renders application/ld+json script", () => {
    const { container } = render(<JsonLd data={{ "@context": "https://schema.org" }} />);
    const script = container.querySelector('script[type="application/ld+json"]');
    expect(script).toBeTruthy();
    expect(JSON.parse(script.innerHTML)).toEqual({ "@context": "https://schema.org" });
  });
});
