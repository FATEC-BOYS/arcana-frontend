import type { Mood } from "../../shared/host/host.service";
import { SCENE } from "../ritual/observatory.script";

/** What the host writes in the diary. Cards, names, meanings and counts always come from the API. */
export interface Place {
  name: string;
  image: string;
  /** Part of the painting seen in the frame of the film. */
  focus: string;
  mood: Mood;
  line: string;
  enter: string;
  path: string;
  /** Where it leads who already has a diary, when it is another place. */
  inside?: string;
  query?: Record<string, string>;
}
export const PLACES: Place[] = [
  {
    name: "Observatório",
    image: "images/ritual/observatory.webp",
    focus: "62% 50%",
    mood: "thoughtful",
    line: "O céu da noite em que você nasceu ainda está lá em cima. Quer que eu procure?",
    enter: "Subir ao observatório",
    path: "/ritual",
    query: { cena: SCENE },
  },
  {
    name: "A mesa",
    image: "images/ritual/table.webp",
    focus: "2% 50%",
    mood: "smile",
    line: "Traga uma pergunta. Eu cuido das cartas, das velas e do chá.",
    enter: "Sentar à mesa",
    path: "/ritual",
    inside: "/app/leitura",
  },
  {
    name: "Diário",
    image: "images/diary/window.webp",
    focus: "50% 50%",
    mood: "surprised",
    line: "Guardei todas as nossas noites. As anotações que você deixou lá são só suas.",
    enter: "Abrir o diário",
    path: "/app/diario",
  },
  {
    name: "Baralho",
    image: "images/ui/card-back.webp",
    focus: "50% 50%",
    mood: "thoughtful",
    line: "Todas as cartas moram aqui. Só uma ainda não tem nome.",
    enter: "Ver o baralho",
    path: "/biblioteca",
  },
];

export const TITLE = "Arcana";
export const SUBTITLE = "A carta sem nome";

export const FIRST = "Esta carta nunca teve desenho. Toda noite ela vira outra. Quero saber o que ela vira para você.";
export const AGAIN = "Você voltou. E a carta ficou em branco outra vez, acho que é de propósito.";
export const SEEN = (time: string) => `A de hoje já apareceu. A carta volta a ficar em branco às ${time}, e eu também volto.`;
export const TURNING = "Segure a respiração um instante...";
export const REVEALED = (name: string) => `${name}... Ela escolheu esse rosto para você. Eu não esperava por isso.`;
export const REVIEW = (name: string) => `${name}. Lembro desta noite.`;
export const ASK_WORDS = "Em uma linha: onde essa carta aparece em você?";
export const WORDS_USE = "O que você escrever aqui será lido para compor o seu retrato, no fim do caminho. Pode deixar em branco.";
export const ASK_DIARY = "Quer que eu guarde? É o primeiro traço de um desenho, e ele só aparece para quem volta.";
export const KEPT = (left: number) =>
  `Guardada. E ela voltou a ficar em branco. ${left === 1 ? "Falta uma." : `Faltam ${left}.`} Você volta?`;
export const CLAIMED = (name: string) => `${name}: a carta está guardada no seu diário. Eu disse que cuidava dela.`;
export const COMPLETE = "Todos eles. Agora olhe de novo para a carta em branco. Ela está olhando para você.";
export const PORTRAIT = (name: string) => `${name}. Era você o tempo todo.`;
export const WRITING = "Espere. Estou lendo tudo o que você deixou aqui, na ordem em que deixou.";
export const PORTRAIT_NO_READER = "O seu desenho está pronto e é só seu. As palavras ainda não: hoje a minha voz não alcança o retrato.";
export const PORTRAIT_FAILED = "O seu desenho está pronto, mas algo turvou as palavras. Ele fica guardado no seu diário, e lá você pode pedir de novo.";
export const REWRITE = "Se quiser mudar o que escreveu, toque em um dos seus selos.";
export const FAREWELL = "É o que a carta tinha a dizer. Ela não fica mais em branco.";
