import { Component, inject } from "@angular/core";
import { RouterLink } from "@angular/router";
import { ControllerComponent } from "./controller.component";
import { LegalService } from "./legal.service";

/** The terms of use and of purchase. Any change here asks for a new number in `terms.version.ts`. */
@Component({
  selector: "arcana-terms-text",
  standalone: true,
  imports: [ControllerComponent, RouterLink],
  template: `
    <section id="arcana"><h2>O que é o Arcana</h2>
      <p>O Arcana é um espaço de tarot e astrologia para <strong>entretenimento e reflexão</strong>. As cartas, os mapas e os textos servem para você pensar sobre a sua vida com calma.</p>
      <p>Nada aqui é previsão certa do futuro. As leituras não substituem médico, psicólogo, advogado, contador ou qualquer outro profissional, e não devem ser a única base de uma decisão importante.</p>
      <p>Em um momento difícil, o CVV ouve você pelo <a href="tel:188">188</a>, de graça, a qualquer hora.</p>
    </section>
    <section id="ia"><h2>Leituras com inteligência artificial</h2>
      <p>Uma parte das interpretações pode ser escrita por inteligência artificial, a partir das cartas sorteadas ou do mapa calculado. Ela pode errar. Antes de responder, a sua pergunta passa por uma verificação automática, e alguns assuntos não são interpretados: nesses casos mostramos caminhos de ajuda, não uma carta.</p>
    </section>
    <section id="conta"><h2>Sua conta</h2>
      <ul>
        <li>Você pode visitar o salão, ver o baralho e comprar um quadro sem criar conta.</li>
        <li>O Arcana é para maiores de 18 anos. Com menos idade, use com a autorização e a companhia de quem é responsável por você.</li>
        <li>Use um e-mail seu e guarde a sua senha. Avise se notar que alguém entrou na sua conta.</li>
        <li>Há um limite de consultas por dia, mostrado no topo da página. Ele pode mudar, e o número de hoje está sempre à vista.</li>
        <li>Você pode excluir a conta quando quiser, em Minha conta.</li>
      </ul>
    </section>
    <section id="respeito"><h2>O que não pode</h2>
      <p>Não use o Arcana para ofender, ameaçar ou enganar alguém, para burlar os limites, para tentar entrar em contas ou dados de outras pessoas, nem para sobrecarregar o serviço. Podemos suspender o acesso de quem fizer isso, explicando o motivo, e você pode pedir que a decisão seja revista.</p>
    </section>
    <section id="compra"><h2>Como funciona a compra</h2>
      <p>Vendemos quadros do céu e do mapa natal em <strong>arquivo digital</strong>, feitos com os dados que você informa. Nada é enviado pelo correio.</p>
      <ul>
        <li>Antes de pagar, você vê uma prévia com marca d'água, o preço e um resumo para conferir nomes, data, hora e cidade.</li>
        <li>O pagamento é por Pix. Conferimos cada um à mão, e liberamos o arquivo em até {{ hours() }} horas depois do pagamento.</li>
        <li>Você recebe por e-mail o link para baixar os arquivos em A4 e A3, em PDF e PNG, e uma versão para o story.</li>
        <li>O link vale por {{ days()?.link ?? "alguns" }} dias. Se vencer, a própria página envia outro, sem custo. Com uma conta no mesmo e-mail, o quadro fica guardado nela.</li>
      </ul>
      <p>Achou um erro no nome, na data ou no desenho? Responda ao e-mail do pedido, e corrigimos.</p>
    </section>
    <section id="desistir"><h2>Cancelar e receber o dinheiro de volta</h2>
      <ul>
        <li><strong>Antes de pagar:</strong> é só não fazer o Pix. O pedido sem pagamento é apagado depois de {{ days()?.abandoned ?? "alguns" }} dias.</li>
        <li><strong>Mudou de ideia:</strong> você pode desistir em até <strong>7 dias</strong> depois de receber o arquivo, sem explicar o motivo. Devolvemos o valor inteiro, na mesma conta que fez o Pix.</li>
        <li><strong>O arquivo veio com defeito ou diferente do que você pediu:</strong> fale com a gente também depois desses 7 dias. Corrigimos ou devolvemos, como a lei garante.</li>
      </ul>
      <p>Para pedir, responda ao e-mail do pedido. Com a devolução, o link deixa de baixar o arquivo e a licença de uso termina.</p>
    </section>
    <section id="licenca"><h2>O que você pode fazer com o arquivo</h2>
      <p>O quadro é para <strong>uso pessoal</strong>.</p>
      <ul>
        <li><strong>Pode:</strong> imprimir quantas vezes quiser para você, dar de presente, levar a uma gráfica e publicar nas suas redes.</li>
        <li><strong>Não pode:</strong> vender o arquivo ou cópias impressas, colocar em produtos à venda, distribuir o arquivo para baixar ou dizer que a arte é sua.</li>
      </ul>
      <p>Quer usar de forma comercial? Fale com a gente antes: isso precisa de uma licença própria. O código do site é aberto e tem a sua própria licença, que não muda estas regras sobre as artes.</p>
      <p>O que você escreve no Arcana continua sendo seu.</p>
    </section>
    <section id="mudancas"><h2>Quando estes termos mudam</h2>
      <p>Cada versão tem um número e uma data, no topo desta página. Correções de texto não mudam nada para você. Se uma regra mudar de verdade, mostramos o texto novo e pedimos o seu aceite no próximo acesso. Uma compra já feita continua valendo pelas regras do dia em que foi feita.</p>
    </section>
    <section id="contato"><h2>Suporte e quem responde pelo Arcana</h2>
      <arcana-controller />
      <p>Sobre um pedido, o caminho mais rápido é responder ao e-mail dele. Estes termos seguem as leis do Brasil e não tiram nenhum direito que o Código de Defesa do Consumidor dá a você. Se não chegarmos a um acordo, você também pode procurar o Procon ou o <a href="https://www.consumidor.gov.br" target="_blank" rel="noopener">consumidor.gov.br</a>.</p>
      <p>O uso dos seus dados está explicado em <a routerLink="/privacidade" target="_blank">Privacidade</a>.</p>
    </section>
  `,
  styleUrl: "./editorial.css",
})
export class TermsTextComponent {
  private readonly legal = inject(LegalService);
  readonly days = () => this.legal.facts()?.days;
  readonly hours = () => this.legal.facts()?.order_hours ?? "algumas";
}
