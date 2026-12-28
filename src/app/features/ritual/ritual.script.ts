/** Spoken lines and choices. Cards, positions and interpretations always come from the API. */
export interface Theme {
  label: string;
  reply: string;
  mood: Mood;
  questions: string[];
}
/** Each expression is an illustration in public/images/ritual/host-<mood>.webp. */
export type Mood = "smile" | "surprised" | "thoughtful";
export const HOST_NAME = "O Anfitrião";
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
    questions: [
      "O que estou evitando olhar em mim?",
      "Que parte de mim está pedindo espaço?",
      "O que eu posso soltar para seguir mais leve?",
    ],
  },
];
export const OWN_QUESTION = "Quero dizer com as minhas palavras";
export const ASK_OWN = "Então diga, do seu jeito. Tenho a noite inteira para ouvir você.";
export const ASK_SPREAD = "Que pergunta bonita. Quantas cartas eu tiro para você?";
export const ASK_NAME = "Quero guardar esta noite num diário só seu. Vá sem pressa, eu fico aqui com a sua pergunta.";
export const SHUFFLING = "Um instante. Estou embaralhando com todo o cuidado que você merece.";
export const DEALT = "Aqui estão, e são só suas. Posso virar a primeira para você?";
export const NEXT_CARD = "Ainda tem mais. Vamos à próxima?";
export const LISTENING = "Todas na mesa. Fique mais um pouco comigo, estou ouvindo o que elas dizem juntas.";
export const NO_READER = "As cartas estão aqui e ficam guardadas no seu diário, mas hoje a minha voz não alcança a leitura completa.";
export const FAILED = "Algo turvou a leitura. Suas cartas continuam guardadas no seu diário.";
export const FAREWELL = "É o que elas tinham a dizer. O próximo passo é seu, e eu vou adorar saber como foi. Você volta?";
