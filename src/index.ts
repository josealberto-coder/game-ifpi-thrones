// Ponto de entrada da mecânica: a interface importa tudo daqui.
export { Jogador } from "./models/Jogador";
export {
    causarDanoIgnorandoDefesa,
    type ComHabilidade,
    type GeradorAleatorio,
    type Personagem,
} from "./models/habilidades";
export { Guerreiro } from "./models/personagens/Guerreiro";
export { Mago } from "./models/personagens/Mago";
export { Arqueiro } from "./models/personagens/Arqueiro";
export { Assassino } from "./models/personagens/Assassino";
export { Vampiro } from "./models/personagens/Vampiro";
export { executarAcao, type ResultadoTurno, type TipoAcao } from "./turno";
export { Batalha, duelar, type RelatorioDuelo } from "./batalha";
export { BatalhaEmEquipe, duelarEmEquipe, type Equipe, type RelatorioEquipes } from "./batalha_equipe";
export { Torneio, type Folga, type ResultadoPartida } from "./torneio";
