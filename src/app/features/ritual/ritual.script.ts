import type { Mood } from "../../shared/host/host.service";

/** Spoken lines and choices. Cards, positions and interpretations always come from the API. */
export interface Theme {
  label: string;
  reply: string;
  mood: Mood;
  /** What the turned card says about it, among the texts of the API. */
  reads: "love" | "work" | "meaning";
  questions: string[];
}
export const GREETING = [
  "Você veio. Confesso que deixei o chá esfriar duas vezes, só para ter o que fazer enquanto esperava.",
  "Sente-se perto de mim. Aqui ninguém recebe resposta pronta, mas as cartas adoram uma boa conversa. E eu também.",
  "Então me conte: o que trouxe você até mim esta noite?",
];
export const THEMES: Theme[] = [
  {
    label: "O coração",
    reply: "O coração... e você me diz isso olhando assim? Prometo guardar segredo. O que ele quer saber?",
    mood: "surprised",
    reads: "love",
    questions: [
      "O que eu preciso enxergar nesta relação?",
      "O que eu quero viver no amor?",
      "O que ainda me prende a quem já foi?",
    ],
  },
  {
    label: "O trabalho",
    reply: "Alguém anda trabalhando demais. Descanse as mãos, eu cuido do chá. Qual é a pergunta?",
    mood: "thoughtful",
    reads: "work",
    questions: [
      "O que merece minha atenção no trabalho agora?",
      "Que passo eu estou adiando na minha carreira?",
      "Como transformar o que eu crio em caminho?",
    ],
  },
  {
    label: "Eu",
    reply: "Você. Meu assunto preferido da noite. Por onde quer começar?",
    mood: "smile",
    reads: "meaning",
    questions: [
      "O que estou evitando olhar em mim?",
      "Que parte de mim está pedindo espaço?",
      "O que eu posso soltar para seguir mais leve?",
    ],
  },
];
export const OWN_QUESTION = "Quero dizer com as minhas palavras";
export const TO_THEMES = "Mudar de assunto";
export const TO_QUESTIONS = "Ver as perguntas prontas";
export const TO_OTHER = "Mudar a pergunta";
export const ASK_OWN = "Então diga, do seu jeito. Tenho a noite inteira para ouvir você.";
/** The card of who has no account yet: one for each night. */
export const ONE_CARD = "Antes de mais nada, uma carta. Tirei agora, com a sua pergunta na mesa. Quer virar?";
export const TURN = "Virar a carta";
export const TURNED = (name: string, number: string) => `Veja quem veio: ${name}, o arcano ${number}.`;
export const SEEN = (name: string, number: string) => `A sua carta desta noite já está virada: ${name}, o arcano ${number}. Vamos olhar para ela com a sua pergunta.`;
export const ASKS = (question: string) => `E ela devolve uma pergunta a você: ${question}`;
export const KEEP = [
  "Esta carta já é sua. Posso guardar a noite num diário, e de lá nós continuamos a tiragem com a sua pergunta.",
  "O diário é a sua conta aqui no Arcana. Vá sem pressa: a carta e a pergunta esperam por você na mesa.",
];
/** Back from signing in, with the same card on the table. */
export const KEPT = (name: string) => `Pronto, ${name} já está guardada no seu diário. E a sua pergunta continua aqui.`;
export const STILL_HERE = (name: string) => `Voltamos à mesa. ${name} continua aqui, e a sua pergunta também.`;
export const MORE_CARDS = "Quantas cartas eu tiro agora para você?";
export const LAST_ONE = (renews: string) => `Esta é a última consulta de hoje. Elas voltam ${renews}, e eu também.`;
export const SPENT = (renews: string) => `Por hoje, as cartas descansam. Você já fez todas as consultas do dia, e elas voltam ${renews}. Espero você aqui.`;
export const SHUFFLING = "Um instante. Estou embaralhando com todo o cuidado que você merece.";
export const DEALT = "Aqui estão, e são só suas. Posso virar a primeira para você?";
export const NEXT_CARD = "Ainda tem mais. Vamos à próxima?";
export const LISTENING = "Todas na mesa. Fique mais um pouco comigo, estou ouvindo o que elas dizem juntas.";
export const GO_ON = "Seguir para a carta";
export const NO_READER = "As cartas estão aqui e ficam guardadas no seu diário, mas hoje a minha voz não alcança a leitura completa.";
export const FAILED = "Algo turvou a leitura. Suas cartas continuam guardadas no seu diário.";
export const FAREWELL = "É o que elas tinham a dizer. O próximo passo é seu, e eu vou adorar saber como foi. Você volta?";
