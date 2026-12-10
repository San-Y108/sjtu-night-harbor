export const DEFAULT_USER_ID = "wanan_phone_user";
export const VISITOR_COOKIE_NAME = "nh_uid";
export const sanitizeVisitorId = (raw?: string | null) => typeof raw === "string" && /^[a-zA-Z0-9_-]{4,64}$/.test(raw) ? raw : null;
export const isVercelRuntime = () => false;
export const resolveVisitorContext = () => ({ userId: DEFAULT_USER_ID, setCookieValue: null, isHttps: true });
export const attachVisitorCookie = <T>(response: T) => response;
