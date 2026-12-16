import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { routeAccess } from "./lib/routes";

const matchers = Object.keys(routeAccess).map((route) => ({
  matcher: createRouteMatcher([route]),
  allowedRoles: routeAccess[route],
}));

const isSignUpRoute = createRouteMatcher(["/sign-up(.*)"]);
const isAuthRoute = createRouteMatcher(["/sign-in(.*)", "/sign-up(.*)"]);

export default clerkMiddleware(async (auth, req) => {
  const { userId, sessionClaims } = await auth();
  const url = new URL(req.url);

  // Bloqueia acesso público à criação de conta (/sign-up) -> contas são criadas apenas pelo admin
  if (isSignUpRoute(req)) {
    return NextResponse.redirect(
      new URL(userId ? "/" : "/sign-in", url.origin)
    );
  }

  const rawRole = (
    (sessionClaims?.metadata as { role?: string } | undefined)?.role || ""
  )
    .toString()
    .trim()
    .toLowerCase();

  const role = userId
    ? rawRole === "admin"
      ? "admin"
      : "professional"
    : "sign-in";

  // Usuário já autenticado acessando tela de login/cadastro -> redireciona via /portal (lê role atual do Clerk)
  // (a raiz "/" agora é o site institucional público, acessível mesmo quando logado)
  if (userId && isAuthRoute(req)) {
    return NextResponse.redirect(new URL("/portal", url.origin));
  }

  const matchingRoute = matchers.find(({ matcher }) => matcher(req));

  if (matchingRoute && !matchingRoute.allowedRoles.includes(role)) {
    const target = userId ? `/${role}` : "/sign-in";
    return NextResponse.redirect(new URL(target, url.origin));
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
