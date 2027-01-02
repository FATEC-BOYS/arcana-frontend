import { ApplicationConfig, inject } from "@angular/core";
import { NavigationError, provideRouter, Router, withInMemoryScrolling, withNavigationErrorHandler } from "@angular/router";
import { provideHttpClient } from "@angular/common/http";
import { routes } from "./app.routes";
import { API_BASE_URL, apiBaseUrl } from "./core/config/api-config";
/**
 * A tab that was open while the site was published asks for files that no longer exist, and its links
 * would do nothing. Opening the address again brings the new site; the first page is never repeated.
 */
function openAgain(error: NavigationError) {
  console.warn("The page could not be opened", error.error);
  if (inject(Router).navigated) location.assign(error.url);
}
export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(
      routes,
      withInMemoryScrolling({ scrollPositionRestoration: "enabled", anchorScrolling: "enabled" }),
      withNavigationErrorHandler(openAgain),
    ),
    provideHttpClient(),
    { provide: API_BASE_URL, useFactory: apiBaseUrl },
  ],
};
