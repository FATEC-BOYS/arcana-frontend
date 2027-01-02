import { Component, inject } from "@angular/core";
import { RouterLink } from "@angular/router";
import { ControllerComponent } from "./controller.component";
import { LegalService } from "./legal.service";

interface Treated { name: string; what: string; why: string; base: string; until: string }

/** What the Arcana knows of a person. It follows the tables of the server, and changes with them. */
@Component({
  selector: "arcana-privacy-text",
  standalone: true,
  imports: [ControllerComponent, RouterLink],
  template: `
    <section id="resumo"><h2>O essencial</h2>
      <ul>
        <li>Não vendemos seus dados, não mostramos anúncios e não usamos rastreadores de outras empresas.</li>
        <li>Suas perguntas, leituras e anotações são suas. Quem administra o Arcana vê números e pedidos, e o painel não mostra perguntas nem diário.</li>
        <li>Você pode excluir a conta sem pedir a ninguém, em Minha conta.</li>
      </ul>
    </section>
    <section id="dados"><h2>O que guardamos, e por quê</h2>
      <ul class="slips">
        @for (t of treated(); track t.name) {
          <li><h3>{{ t.name }}</h3>
            <dl><dt>O quê</dt><dd>{{ t.what }}</dd><dt>Para quê</dt><dd>{{ t.why }}</dd><dt>Base legal</dt><dd>{{ t.base }}</dd><dt>Até quando</dt><dd>{{ t.until }}</dd></dl>
          </li>
        }
      </ul>
      <p>A cidade é sempre a que você escolhe na lista. Não pedimos a localização do seu aparelho. Do relógio dele usamos só o fuso horário, para saber quando a noite acaba.</p>
    </section>
    <section id="sensivel"><h2>Cuidado com o que é muito íntimo</h2>
      <p>O Arcana não precisa de informações sobre sua saúde, religião, vida sexual ou opinião política, e não usa nada disso para classificar você. Se puder, faça a pergunta sem esses detalhes, e sem o nome completo de outras pessoas.</p>
    </section>
    <section id="ia"><h2>Inteligência artificial</h2>
      <p>Quando as leituras com inteligência artificial estão ligadas, enviamos à <strong>OpenAI</strong>, nos Estados Unidos:</p>
      <ul>
        <li>a sua pergunta e, em uma conversa, as últimas perguntas e respostas daquela leitura;</li>
        <li>as cartas sorteadas ou as posições do mapa já calculado;</li>
        <li>no retrato final, o que você escreveu sobre cada carta encontrada.</li>
      </ul>
      <p><strong>Não enviamos</strong> seu nome, e-mail, data, hora ou cidade de nascimento, a menos que isso esteja no texto da sua pergunta.</p>
      <p>A mesma empresa verifica antes se a pergunta pede ajuda de uma pessoa, e não uma carta. No salão, sem conta, essa pergunta é lida uma vez e não fica guardada com a gente. Segundo a <a href="https://developers.openai.com/api/docs/guides/your-data" target="_blank" rel="noopener">documentação da OpenAI</a>, o que chega pela API não treina os modelos dela e pode ficar até 30 dias em registros contra abuso.</p>
    </section>
    <section id="empresas"><h2>Quem trabalha com a gente</h2>
      <p>Estas empresas recebem só o necessário para a parte delas. Algumas guardam dados fora do Brasil, principalmente nos Estados Unidos.</p>
      <ul class="slips">
        @for (c of companies; track c.name) { <li><h3>{{ c.name }}</h3><dl><dt>Faz</dt><dd>{{ c.does }}</dd><dt>Recebe</dt><dd>{{ c.gets }}</dd></dl></li> }
      </ul>
      <p>Também podemos ter que entregar dados por ordem de uma autoridade, dentro da lei.</p>
    </section>
    <section id="excluir"><h2>Excluir sua conta</h2>
      <p>Em <a routerLink="/app/conta">Minha conta</a>, com a sua senha. Na hora, apagamos do banco a conta, as leituras, conversas, mapas, anotações, cartas encontradas e aceites.</p>
      <p>Ficam de fora:</p>
      <ul>
        <li><strong>os pedidos pagos</strong>, porque uma venda precisa de registro. Para tratar deles, escreva para o contato abaixo;</li>
        <li><strong>as somas do dia</strong>, como "12 leituras hoje", que não dizem de quem foram;</li>
        <li><strong>as cópias de segurança</strong>, até serem substituídas.</li>
      </ul>
    </section>
    <section id="direitos"><h2>Seus direitos</h2>
      <p>A Lei Geral de Proteção de Dados garante que você possa confirmar se tratamos seus dados, ver, corrigir e receber uma cópia deles, pedir que sejam apagados ou anonimizados, saber com quem foram compartilhados, se opor a um uso e retirar um consentimento.</p>
      <p>Escreva para o contato abaixo. Podemos pedir uma confirmação de que é você, e respondemos em até 15 dias. Se a resposta não resolver, você pode procurar a <a href="https://www.gov.br/anpd" target="_blank" rel="noopener">ANPD</a>.</p>
      <arcana-controller />
    </section>
    <section id="seguranca"><h2>Como protegemos</h2>
      <p>A senha fica guardada de um jeito que nem nós conseguimos ler. A conexão é cifrada, os links de compra vencem, e a administração exige um segundo código além da senha. Nenhum sistema é perfeito: se algo sério acontecer com os seus dados, avisamos você e a ANPD.</p>
      <p>O que fica no seu navegador está em <a routerLink="/cookies">Cookies e navegador</a>.</p>
    </section>
  `,
  styleUrl: "./editorial.css",
})
export class PrivacyTextComponent {
  private readonly legal = inject(LegalService);
  readonly companies = [
    { name: "Railway", does: "Hospeda o servidor e o banco de dados.", gets: "Tudo o que o Arcana guarda, além do endereço IP de cada acesso." },
    { name: "Vercel", does: "Entrega as páginas do site.", gets: "O endereço IP e os dados técnicos do navegador. Não recebe sua conta nem suas leituras." },
    { name: "Resend", does: "Envia os e-mails.", gets: "Seu e-mail e o texto da mensagem. O registro de abertura e de cliques está desligado." },
    { name: "Cloudflare", does: "Verifica que não é um robô, no cadastro, na entrada, na recuperação de senha e na compra.", gets: "O endereço IP e sinais técnicos do navegador." },
    { name: "OpenAI", does: "Escreve e confere as leituras, quando a inteligência artificial está ligada.", gets: "O que está descrito acima, sem seu nome nem e-mail." },
    { name: "Bancos do Pix", does: "Fazem o pagamento.", gets: "O que o seu banco informa em qualquer Pix. O Arcana não vê sua senha nem guarda os dados da sua conta bancária." },
  ];
  treated(): Treated[] {
    const d = this.legal.facts()?.days, days = (n?: number) => (n === undefined ? "alguns dias" : n === 1 ? "1 dia" : n + " dias");
    const mine = "Até você excluir a conta.", contract = "Para prestar o serviço que você pediu (LGPD, art. 7º, V).", safe = "Interesse legítimo em proteger o serviço (art. 7º, IX).";
    return [
      { name: "Sua conta", what: "Nome, e-mail, senha cifrada, se o e-mail foi confirmado e a versão dos termos que você aceitou.", why: "Abrir seu diário e falar com você sobre ele.", base: contract, until: mine },
      { name: "Perguntas, leituras e diário", what: "O que você pergunta, as cartas, as respostas, as conversas, suas anotações e favoritas.", why: "Fazer a leitura e guardar tudo para você voltar.", base: contract, until: mine },
      { name: "Mapa natal", what: "Data, hora e cidade de nascimento que você informa, e o mapa calculado.", why: "Calcular e desenhar o mapa. O cálculo é feito no nosso servidor.", base: contract, until: mine },
      { name: "Pedidos", what: "E-mail, título, nomes, data, hora e cidade do quadro, preço e situação.", why: "Cobrar, entregar, trocar ou devolver.", base: contract + " Depois da venda, também para cumprir obrigações legais (art. 7º, II).", until: `Sem pagamento: ${days(d?.abandoned)}. Pagos: prazo em definição, que será informado aqui.` },
      { name: "Prévia de um quadro", what: "Os dados que você preenche antes de comprar.", why: "Desenhar a prévia.", base: contract, until: "Não guardamos." },
      { name: "Mensagens enviadas", what: "Seu e-mail e o texto de cada aviso.", why: "Entregar o e-mail, e tentar de novo se falhar.", base: contract, until: `Até ${days(d?.mail)} depois do envio.` },
      { name: "Uso e segurança", what: "Quantas consultas você fez por dia, as etapas de cada leitura e contadores de tentativas, com o IP transformado em um código.", why: "Cumprir os limites e impedir abuso.", base: safe, until: `Consultas: ${days(d?.usage)}. Etapas: ${days(d?.events)}. Tentativas: pouco mais de um dia.` },
      { name: "Números do dia", what: "Somas, como visitas e leituras, sem dizer de quem.", why: "Saber se o Arcana está indo bem.", base: "São números sem ligação com você. A contagem de visitas pode ser desligada em Cookies e navegador.", until: "Sem prazo." },
    ];
  }
}
