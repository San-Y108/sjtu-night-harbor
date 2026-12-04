import type { NextRequest, NextResponse } from "next/server";
import type { DensityMode, Locale, ThemeMode, UserProfile } from "./types";

export type { DensityMode, Locale, ThemeMode };

export const LOCALE_COOKIE_NAME = "nh_locale";
export const THEME_COOKIE_NAME = "nh_theme";
export const DENSITY_COOKIE_NAME = "nh_density";

export function normalizeLocale(raw?: string | null): Locale {
  return raw === "en" ? "en" : "zh";
}

export function normalizeTheme(raw?: string | null): ThemeMode {
  return raw === "warm-light" ? "warm-light" : "dark";
}

export function normalizeDensityMode(raw?: string | null): DensityMode {
  if (raw === "studio" || raw === "zen") return raw;
  return "auto";
}

export function isValidLocale(raw?: string | null): raw is Locale {
  return raw === "zh" || raw === "en";
}

export function isValidTheme(raw?: string | null): raw is ThemeMode {
  return raw === "dark" || raw === "warm-light";
}

export function isValidDensityMode(raw?: string | null): raw is DensityMode {
  return raw === "auto" || raw === "studio" || raw === "zen";
}

/**
 * Pick localized text without leaking academic jargon in either language.
 */
export function tChoice(locale: Locale, zh: string, en: string): string {
  return locale === "en" ? en : zh;
}

/**
 * Resolve effective locale for an API request:
 * explicit query `?locale=` -> `nh_locale` cookie -> `profile.locale` -> `"zh"`.
 */
export function resolveRequestLocale(
  request: NextRequest,
  profile?: Pick<UserProfile, "locale">,
): Locale {
  const q = request.nextUrl.searchParams.get("locale");
  if (isValidLocale(q)) return q;
  const c = request.cookies.get(LOCALE_COOKIE_NAME)?.value;
  if (isValidLocale(c)) return c;
  return normalizeLocale(profile?.locale);
}

/**
 * Resolve effective theme for an API request:
 * `nh_theme` cookie -> `profile.theme` -> `"dark"`.
 */
export function resolveRequestTheme(
  request: NextRequest,
  profile?: Pick<UserProfile, "theme">,
): ThemeMode {
  const c = request.cookies.get(THEME_COOKIE_NAME)?.value;
  if (isValidTheme(c)) return c;
  return normalizeTheme(profile?.theme);
}

/**
 * Resolve effective density mode for an API request:
 * explicit query `?density=` -> `nh_density` cookie -> `profile.densityMode` -> `"auto"`.
 */
export function resolveRequestDensityMode(
  request: NextRequest,
  profile?: Pick<UserProfile, "densityMode">,
): DensityMode {
  const q = request.nextUrl.searchParams.get("density");
  if (isValidDensityMode(q)) return q;
  const c = request.cookies.get(DENSITY_COOKIE_NAME)?.value;
  if (isValidDensityMode(c)) return c;
  return normalizeDensityMode(profile?.densityMode);
}

export function attachPreferenceCookies<T extends NextResponse>(
  response: T,
  prefs: {
    locale?: Locale;
    theme?: ThemeMode;
    densityMode?: DensityMode;
    isHttps?: boolean;
  },
): T {
  const secure = Boolean(prefs.isHttps);
  if (prefs.locale && isValidLocale(prefs.locale)) {
    response.cookies.set({
      name: LOCALE_COOKIE_NAME,
      value: prefs.locale,
      path: "/",
      maxAge: 31536000,
      sameSite: "lax",
      httpOnly: false,
      secure,
    });
  }
  if (prefs.theme && isValidTheme(prefs.theme)) {
    response.cookies.set({
      name: THEME_COOKIE_NAME,
      value: prefs.theme,
      path: "/",
      maxAge: 31536000,
      sameSite: "lax",
      httpOnly: false,
      secure,
    });
  }
  if (prefs.densityMode && isValidDensityMode(prefs.densityMode)) {
    response.cookies.set({
      name: DENSITY_COOKIE_NAME,
      value: prefs.densityMode,
      path: "/",
      maxAge: 31536000,
      sameSite: "lax",
      httpOnly: false,
      secure,
    });
  }
  return response;
}
