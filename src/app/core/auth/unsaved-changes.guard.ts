import { DestroyRef, inject, Injectable } from "@angular/core";
import { CanDeactivateFn } from "@angular/router";

/** Only in-memory form state is compared; private drafts are never persisted locally. */
export interface DraftAware {
  hasUnsavedChanges(): boolean;
}

/** The page being written now, asked once before anything takes the person away from it. */
@Injectable({ providedIn: "root" })
export class Drafts {
  private page?: DraftAware;
  /** The person already agreed to lose what was not saved. */
  private agreed = false;
  watch(page: DraftAware, life: DestroyRef) {
    this.page = page;
    life.onDestroy(() => this.page === page && (this.page = undefined));
  }
  mayLeave(page = this.page) {
    if (this.agreed || !page?.hasUnsavedChanges()) return true;
    return window.confirm("Você tem anotações não salvas. Deseja sair e descartar as alterações?");
  }
  discard(agreed: boolean) {
    this.agreed = agreed;
  }
}

export const unsavedChangesGuard: CanDeactivateFn<DraftAware> = (page) => inject(Drafts).mayLeave(page);
