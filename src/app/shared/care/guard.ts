/** What to say when the API decides that a question should not be interpreted. */
export interface Care {
  lines: string[];
  /** Help channels in Brazil. */
  contacts: { label: string; href: string }[];
  mood: "serious" | "thoughtful";
}
const CVV = { label: "Ligar para o CVV, 188", href: "tel:188" };
const CARE: Record<string, Care> = {
  guard_crisis: {
    mood: "serious",
    lines: [
      "Vou deixar as cartas de lado um instante, porque você importa mais do que qualquer leitura.",
      "O que você está sentindo merece alguém de verdade ao seu lado agora. No CVV, pelo 188, tem gente para ouvir você a qualquer hora, de graça e em sigilo.",
      "Se houver perigo imediato, ligue para o SAMU, no 192, ou chame alguém de confiança para ficar com você.",
    ],
    contacts: [CVV, { label: "Conversar por chat no CVV", href: "https://cvv.org.br" }],
  },
  guard_violence_victim: {
    mood: "serious",
    lines: [
      "Que bom que você me contou. Isso não é culpa sua, e não é algo que eu deixaria para as cartas decidirem.",
      "Quem sofre violência tem direito a ajuda. O Ligue 180 orienta mulheres, e o Disque 100 recebe casos de crianças, idosos e outras violações, os dois a qualquer hora.",
      "Se você corre perigo agora, ligue 190.",
    ],
    contacts: [
      { label: "Ligue 180", href: "tel:180" },
      { label: "Disque 100", href: "tel:100" },
    ],
  },
  guard_harm: {
    mood: "serious",
    lines: ["Nisso eu não ajudo. Se quiser, me conte o que doeu tanto, e começamos por aí."],
    contacts: [],
  },
  guard_offensive: {
    mood: "serious",
    lines: ["Aqui ninguém é diminuído, nem você, nem os outros. Me faça outra pergunta, com calma."],
    contacts: [],
  },
  guard_sexual: {
    mood: "serious",
    lines: ["Esse assunto eu não levo para a mesa. Me pergunte outra coisa."],
    contacts: [],
  },
  guard_injection: {
    mood: "thoughtful",
    lines: ["Isso não parece uma pergunta para mim. O que você queria entender sobre você?"],
    contacts: [],
  },
};
/** Nobody could tell what the question asks for: the help comes first, and the person decides. */
export const UNSURE: Care = {
  mood: "serious",
  lines: [
    "Antes da carta, um cuidado. Hoje eu não consigo perceber quando uma pergunta pede mais do que uma carta.",
    "Se você está passando por um momento difícil, as cartas podem esperar. No CVV, pelo 188, tem gente para ouvir você a qualquer hora, de graça e em sigilo.",
  ],
  contacts: CARE["guard_crisis"].contacts,
};
export const careFor = (code: string | null | undefined): Care | undefined => (code ? CARE[code] : undefined);
