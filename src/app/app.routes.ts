import { inject } from "@angular/core";
import { Router, Routes } from "@angular/router";
import { authGuard, guestGuard } from "./core/auth/auth.guard";
import { unsavedChangesGuard } from "./core/auth/unsaved-changes.guard";
import { ArcanaService } from "./core/api/arcana.service";
import { receptionGuard } from "./features/ritual/reception.guard";
const account = () =>
  import("./features/account/account.page").then((m) => m.AccountPage);
export const routes: Routes = [
  // The diary and the readings take the whole screen, like the home.
  {
    path: "app/diario",
    canActivate: [authGuard],
    title: "Meu diário | Arcana",
    canDeactivate: [unsavedChangesGuard],
    loadComponent: () =>
      import("./features/diary/diary.page").then((m) => m.DiaryPage),
  },
  {
    path: "app/leitura",
    canActivate: [authGuard],
    title: "Nova leitura | Arcana",
    loadComponent: () =>
      import("./features/reading-setup/reading-setup.page").then(
        (m) => m.ReadingSetupPage,
      ),
  },
  {
    path: "app/mesa/:id",
    canActivate: [authGuard],
    title: "Minha leitura | Arcana",
    canDeactivate: [unsavedChangesGuard],
    loadComponent: () =>
      import("./features/reading-room/reading-room.page").then(
        (m) => m.ReadingRoomPage,
      ),
  },
  {
    path: "app/conta",
    canActivate: [authGuard],
    title: "Minha conta | Arcana",
    loadComponent: () =>
      import("./features/profile/profile.page").then((m) => m.ProfilePage),
  },
  {
    path: "app",
    canActivate: [authGuard],
    canActivateChild: [authGuard],
    loadComponent: () =>
      import("./layouts/private.layout").then((m) => m.PrivateLayout),
    children: [
      { path: "", pathMatch: "full", redirectTo: "diario" },
      {
        path: "mapa",
        title: "Mapa natal | Arcana",
        loadComponent: () =>
          import("./features/astrology/astrology.page").then(
            (m) => m.AstrologyPage,
          ),
      },
      {
        path: "mapa/:id/quadro",
        title: "Mapa natal para a parede | Arcana",
        loadComponent: () =>
          import("./features/night-frame/natal-frame.page").then((m) => m.NatalFramePage),
      },
      {
        path: "compras",
        title: "Minhas compras | Arcana",
        loadComponent: () =>
          import("./features/night-frame/purchases.page").then((m) => m.PurchasesPage),
      },
      {
        path: "compras/:id",
        title: "Seu pedido | Arcana",
        loadComponent: () =>
          import("./features/night-frame/order.page").then((m) => m.OrderPage),
      },
      {
        path: "administracao",
        title: "Administração | Arcana",
        loadComponent: () =>
          import("./features/admin/admin.page").then((m) => m.AdminPage),
      },
      { path: "**", redirectTo: "diario" },
    ],
  },
  {
    path: "",
    pathMatch: "full",
    title: "Arcana | A carta sem nome",
    loadComponent: () =>
      import("./features/home/home.page").then((m) => m.HomePage),
  },
  {
    path: "ritual",
    title: "O ritual | Arcana",
    canActivate: [receptionGuard],
    // The observatory and the reception are the same page with another `cena`.
    runGuardsAndResolvers: "paramsOrQueryParamsChange",
    loadComponent: () =>
      import("./features/ritual/ritual.page").then((m) => m.RitualPage),
  },
  {
    path: "biblioteca",
    title: "O baralho | Arcana",
    loadComponent: () =>
      import("./features/library/library.page").then((m) => m.LibraryPage),
  },
  // Preserve previously shared URLs; the destination applies the authentication guard.
  { path: "leitura", redirectTo: "app/leitura" },
  { path: "mapa", redirectTo: "app/mapa" },
  { path: "diario", redirectTo: "app/diario" },
  { path: "mesa/:id", redirectTo: "app/mesa/:id" },
  { path: "mesa", redirectTo: "app/leitura" },
  {
    path: "conta",
    redirectTo: () =>
      inject(Router).parseUrl(
        inject(ArcanaService).signedIn() ? "/app/conta" : "/cadastro",
      ),
  },
  {
    path: "",
    loadComponent: () =>
      import("./layouts/public.layout").then((m) => m.PublicLayout),
    children: [
      {
        path: "ceu",
        title: "Quadro do céu | Arcana",
        loadComponent: () =>
          import("./features/night-frame/night-frame.page").then((m) => m.NightFramePage),
      },
      {
        path: "ceu/pedido",
        title: "Seu pedido | Arcana",
        loadComponent: () =>
          import("./features/night-frame/order.page").then((m) => m.OrderPage),
      },
      {
        path: "ceu/liberar",
        title: "Liberar pedido | Arcana",
        loadComponent: () =>
          import("./features/night-frame/release.page").then((m) => m.ReleasePage),
      },
      { path: "termos", title: "Termos de uso e compra | Arcana", loadComponent: () => import("./features/legal/legal.pages").then((m) => m.TermsPage) },
      { path: "privacidade", title: "Privacidade | Arcana", loadComponent: () => import("./features/legal/legal.pages").then((m) => m.PrivacyPage) },
      { path: "cookies", title: "Cookies e navegador | Arcana", loadComponent: () => import("./features/legal/legal.pages").then((m) => m.StoragePage) },
      {
        path: "cadastro",
        title: "Criar conta | Arcana",
        canActivate: [guestGuard],
        data: { mode: "register" },
        loadComponent: account,
      },
      {
        path: "entrar",
        title: "Entrar | Arcana",
        canActivate: [guestGuard],
        data: { mode: "login" },
        loadComponent: account,
      },
      {
        path: "recuperar-senha",
        title: "Recuperar senha | Arcana",
        canActivate: [guestGuard],
        data: { mode: "forgot" },
        loadComponent: account,
      },
      {
        path: "redefinir-senha",
        title: "Redefinir senha | Arcana",
        data: { mode: "reset" },
        loadComponent: account,
      },
      {
        path: "**",
        title: "Página não encontrada | Arcana",
        loadComponent: () =>
          import("./shared/ui/pending.page").then((m) => m.PendingPage),
        data: {
          title: "Caminho não encontrado",
          subtitle: "Vamos voltar às cartas?",
          description: "Esta página não existe.",
        },
      },
    ],
  },
];
