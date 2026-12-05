// Ponto de entrada da mecânica: a interface importa tudo daqui.
export { Jogador } from "./models/Jogador.js";
export {
    causarDanoIgnorandoDefesa,
    type ComHabilidade,
    type GeradorAleatorio,
    type Personagem,
} from "./models/habilidades.js";
export { Guerreiro } from "./models/personagens/Guerreiro.js";
export { Mago } from "./models/personagens/Mago.js";
export { Arqueiro } from "./models/personagens/Arqueiro.js";
export { Assassino } from "./models/personagens/Assassino.js";
export { Vampiro } from "./models/personagens/Vampiro.js";
export { executarAcao, type ResultadoTurno, type TipoAcao } from "./turno.js";
export { Batalha, duelar, type RelatorioDuelo } from "./batalha.js";
export { BatalhaEmEquipe, duelarEmEquipe, type Equipe, type RelatorioEquipes } from "./batalha_equipe.js";
export { Torneio, type Folga, type ResultadoPartida } from "./torneio.js";
export { Elenco, CLASSES, type ClasseDePersonagem } from "./models/Elenco.js";
export { JogadorDuplicadoError, JogadorNaoEncontradoError } from "./erros.js";
