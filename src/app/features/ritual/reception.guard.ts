import { inject } from "@angular/core";
import { CanActivateFn, Router } from "@angular/router";
import { ArcanaService } from "../../core/api/arcana.service";
import { SCENE } from "./observatory.script";

/** The reception is for who arrives: who has a diary goes to it. The observatory receives only who has one, so it stays open. */
export const receptionGuard: CanActivateFn = (route) =>
  !inject(ArcanaService).signedIn() ||
  route.queryParamMap.get("cena") === SCENE ||
  inject(Router).createUrlTree(["/app/diario"]);
