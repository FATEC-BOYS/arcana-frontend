import { inject } from "@angular/core";
import { CanActivateFn, Router } from "@angular/router";
import { ArcanaService } from "../../core/api/arcana.service";
import { SCENE } from "./observatory.script";
import { RitualStore } from "./ritual.store";

/** The reception is for who arrives: who has a diary goes to it. The observatory receives only who has one, so it stays open,
 * and who left a card on the table to sign in comes back to it. */
export const receptionGuard: CanActivateFn = (route) =>
  !inject(ArcanaService).signedIn() ||
  route.queryParamMap.get("cena") === SCENE ||
  !!inject(RitualStore).pending ||
  inject(Router).createUrlTree(["/app/diario"]);
