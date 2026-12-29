import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { hmac, safeEqual } from "./secret";

const COOKIE = "admin_session";
const MAX_AGE_S = 60 * 60 * 12; // 12 hours

function sign(expires: number) {
  return `${expires}.${hmac(`admin:${expires}`)}`;
}

export function checkPassword(input: string) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return false;
  return safeEqual(hmac(`pw:${input}`), hmac(`pw:${expected}`));
}

export async function startAdminSession() {
  const expires = Math.floor(Date.now() / 1000) + MAX_AGE_S;
  (await cookies()).set(COOKIE, sign(expires), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_S,
  });
}

export async function endAdminSession() {
  (await cookies()).delete(COOKIE);
}

export async function isAdmin() {
  const value = (await cookies()).get(COOKIE)?.value;
  if (!value) return false;
  const [exp] = value.split(".");
  const expires = Number(exp);
  if (!expires || expires < Date.now() / 1000) return false;
  return safeEqual(value, sign(expires));
}

/**
 * Call at the top of every admin page and admin server action.
 * The check in the layout is not enough: a request can ask for a page without its layout.
 */
export async function requireAdmin() {
  if (!(await isAdmin())) redirect("/admin/login");
}
