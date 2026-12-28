/** Spoken lines of the observatory. Positions and interpretations always come from the API. */
export const SCENE = "observatorio";
export const CLIMB = "Subir ao observatório";
export const GREETING = [
  "Cuidado com o último degrau. Pronto. Bonito, não é? Só trago aqui quem eu quero impressionar.",
  "Existe uma noite que eu nunca vi e que não me sai da cabeça: a do seu primeiro instante no mundo.",
];
export const INVITE = "Me conte quando e onde você nasceu, e eu viro o telescópio para lá. Vamos?";
export const START = "Vamos";
export const SIGN_IN = "Antes, um lugar para guardar o seu céu. Abra o seu diário e volte para mim, eu cuido do telescópio.";
export const REVISIT = (date: string) => `Rever o céu de ${date}`;
export const NEW_SKY = "Olhar outro céu";
export const ASK_DATE = "Em que dia o mundo ganhou você?";
export const ASK_TIME = "E a que horas? Se estiver na certidão, melhor ainda. Se ninguém souber, eu me viro com o que o céu deixar.";
export const NO_TIME = "Não sei a hora";
export const ASK_PLACE = "Agora o lugar. Escreva a cidade e escolha na lista, que eu acerto a lente.";
export const NO_PLACE = "Não achei essa cidade. Tente a maior que houver por perto.";
export const TURNING = "Fique bem aqui do meu lado. Estou girando o céu para trás, até a sua noite.";
export const TWICE = "Que curioso: naquela madrugada o relógio voltou, e essa hora aconteceu duas vezes. Qual delas foi a sua?";
export const FIRST_TIME = "A primeira";
export const SECOND_TIME = "A segunda";
export const SKIPPED = "Naquela madrugada o relógio pulou essa hora, ela nunca existiu. Será que foi um pouco antes ou depois?";
export const FOUND = "Achei. Olhe: é o seu céu, e não há outra noite igual a ela.";
export const SUN = (sign: string, degree: string) => `Aqui está o seu Sol, a ${degree} graus de ${sign}.`;
export const MOON = (sign: string, degree: string) => `E a sua Lua, a ${degree} graus de ${sign}. Confesso que é a parte que eu sempre procuro primeiro.`;
export const RISING = (sign: string) => `No horizonte, bem quando você chegou, quem estava nascendo era ${sign}. É o seu ascendente.`;
export const NO_RISING = "Sem a hora, usei o meio-dia. A Lua pode mudar um pouco, e o ascendente fica em segredo entre você e o céu.";
export const ASK_QUESTION = "Agora ele está inteiro na nossa frente. O que você quer perguntar para ele?";
export const QUESTIONS = [
  "Que força minha eu ainda não reconheço?",
  "Como eu costumo amar?",
  "O que me ajuda a seguir em frente?",
];
export const LISTENING = "Fique mais um pouco comigo. Estou lendo o que essas luzes dizem juntas.";
export const NO_READER = "O seu céu está calculado e guardado, mas hoje a minha voz não alcança a leitura completa.";
export const FAILED = "Uma nuvem passou na frente da lente. O seu céu continua guardado no seu diário.";
export const FAREWELL = "É o que o seu céu tinha a dizer esta noite. Ele vai estar sempre aqui, e eu também. Você volta?";
export const LEAVE = "Descer do observatório";
