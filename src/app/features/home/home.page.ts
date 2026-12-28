import { Component } from "@angular/core";
import { RouterLink } from "@angular/router";
import { cardBack } from "../../shared/cards/card-art";
import { HOSTS } from "../../shared/host/host.service";
@Component({
  standalone: true,
  imports: [RouterLink],
  template: ` <section class="hero">
      <div class="copy">
        <h1>Há perguntas que abrem <em>caminhos.</em></h1>
        <p class="lead">
          Uma pausa. Uma pergunta. Um universo de símbolos para olhar sua
          história por outra perspectiva.
        </p>
        <a class="button" routerLink="/ritual">Iniciar meu ritual</a>
        <p>Você traz a pergunta. As cartas abrem a conversa.</p>
      </div>
      <div class="hosts" aria-hidden="true">
        @for (host of hosts; track host.id) {
          <img [src]="host.standing" alt="" />
        }
      </div>
    </section>
    <section class="invite panel">
      <h2>Reserve um instante para você.</h2>
      <div class="steps">
        <article>
          <img src="images/diary/letter.webp" alt="" />
          <h3>Traga uma pergunta</h3>
          <p>O que está ocupando sua cabeça hoje?</p>
        </article>
        <article>
          <span class="fan" aria-hidden="true">
            <img [src]="cardBack" alt="" /><img [src]="cardBack" alt="" /><img [src]="cardBack" alt="" />
          </span>
          <h3>Revele as cartas</h3>
          <p>Explore os símbolos da sua tiragem.</p>
        </article>
        <article>
          <img src="images/diary/key.webp" alt="" />
          <h3>Abra a conversa</h3>
          <p>Encontre espaço para novas reflexões.</p>
        </article>
      </div>
      <a class="button" routerLink="/biblioteca">Conhecer o baralho</a>
    </section>`,
  styles: `
    .hero { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.05fr); align-items: center; max-width: 1240px; margin: auto; padding: 0 30px; overflow-x: clip; }
    .copy { position: relative; z-index: 1; }
    .hosts { display: flex; min-width: 0; justify-content: center; align-items: flex-end; height: min(76vh, 700px, 49vw); mask-image: linear-gradient(#000 82%, #0000); }
    .hosts img { flex: none; height: 100%; margin-inline: -14%; mask-image: linear-gradient(90deg, #000 90%, #0000); filter: drop-shadow(0 0 26px #000a); }
    .invite { max-width: 1080px; margin: 10px auto 60px; padding: 38px 40px 24px; text-align: center; }
    .steps { display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; }
    .steps img { height: 150px; }
    .steps p { margin: 0; }
    .steps article > img { display: block; margin: auto; filter: drop-shadow(0 6px 10px #0008); }
    .fan { display: flex; justify-content: center; height: 150px; }
    .fan img { margin-inline: -14px; border-radius: 5px; box-shadow: 0 5px 14px #0009; }
    .fan img:first-child { rotate: -9deg; }
    .fan img:nth-child(2) { z-index: 1; }
    .fan img:last-child { rotate: 9deg; }
    @media (max-width: 760px) {
      .hero { grid-template-columns: minmax(0, 1fr); padding: 26px 18px 0; text-align: center; }
      .hosts { height: min(400px, 100vw); order: -1; margin-top: -10px; }
      .copy { margin-top: -34px; }
      .invite { margin: 26px 12px 40px; padding: 28px 20px 16px; }
      .steps { grid-template-columns: 1fr; }
    }
  `,
})
export class HomePage {
  readonly hosts = HOSTS;
  readonly cardBack = cardBack;
}
