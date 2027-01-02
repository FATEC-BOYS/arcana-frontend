import { Component } from "@angular/core";
import { EditorialComponent } from "./editorial.component";
import { PrivacyTextComponent } from "./privacy-text.component";
import { StorageTextComponent } from "./storage-text.component";
import { TermsTextComponent } from "./terms-text.component";
import { TERMS } from "./terms.version";

const long = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeZone: "UTC" });
const day = (date: string) => long.format(new Date(date + "T00:00Z"));

@Component({
  standalone: true,
  imports: [EditorialComponent, TermsTextComponent],
  template: `<arcana-editorial name="Termos de uso e compra" lead="O que você pode esperar do Arcana, e o que esperamos de você." sticker="images/diary/key.webp" [edition]="edition" [parts]="parts"><arcana-terms-text /></arcana-editorial>`,
})
export class TermsPage {
  readonly edition = `Versão ${TERMS.version}, de ${day(TERMS.from)}`;
  readonly parts: [string, string][] = [["arcana", "O que é o Arcana"], ["ia", "Inteligência artificial"], ["conta", "Sua conta"], ["respeito", "O que não pode"], ["compra", "Como funciona a compra"], ["desistir", "Cancelar e devolver"], ["licenca", "Uso do arquivo"], ["mudancas", "Quando os termos mudam"], ["contato", "Suporte e contato"]];
}

@Component({
  standalone: true,
  imports: [EditorialComponent, PrivacyTextComponent],
  template: `<arcana-editorial name="Privacidade" lead="O que sabemos sobre você, para que serve e como apagar." sticker="images/diary/seal-rose.webp" [edition]="edition" [parts]="parts"><arcana-privacy-text /></arcana-editorial>`,
})
export class PrivacyPage {
  readonly edition = `Atualizada em ${day("2027-01-02")}`;
  readonly parts: [string, string][] = [["resumo", "O essencial"], ["dados", "O que guardamos"], ["sensivel", "O que é muito íntimo"], ["ia", "Inteligência artificial"], ["empresas", "Quem trabalha com a gente"], ["excluir", "Excluir sua conta"], ["direitos", "Seus direitos"], ["seguranca", "Como protegemos"]];
}

@Component({
  standalone: true,
  imports: [EditorialComponent, StorageTextComponent],
  template: `<arcana-editorial name="Cookies e navegador" lead="O que fica guardado no seu aparelho, e as suas escolhas." sticker="images/diary/butterfly.webp" [edition]="edition" [parts]="parts"><arcana-storage-text /></arcana-editorial>`,
})
export class StoragePage {
  readonly edition = `Atualizada em ${day("2027-01-02")}`;
  readonly parts: [string, string][] = [["resumo", "O essencial"], ["preferencias", "Suas preferências"], ["lista", "O que fica no navegador"], ["robos", "Verificação contra robôs"], ["cache", "Cópias temporárias"]];
}
