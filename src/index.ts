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
export { Torneio, type Folga, type OpcoesDeTorneio, type ResultadoPartida } from "./torneio.js";
export {
    Chaveamento, nomeDaRodada,
    type Confronto, type FolgaDaRodada, type OpcoesDeChaveamento,
    type ResultadoDeConfronto, type RodadaDaChave, type SlotDeConfronto,
} from "./chaveamento.js";
export { Elenco, CLASSES, type ClasseDePersonagem } from "./models/Elenco.js";
export { JogadorDuplicadoError, JogadorNaoEncontradoError } from "./erros.js";
export {
    Luta, LutadorEmCampo, ARENA, SEQUENCIA_DE_FINALIZACAO, entradaVazia,
    type EntradaLuta, type EstadoDoLutador, type EventoLuta, type FaseDaLuta, type Indice,
    type OpcoesDeLuta, type Projetil, type ComboAtual, type Desfecho, type Fatalidade,
} from "./luta.js";
export { PERFIS, perfilDe, nomeDoGolpe, type Golpe, type IdGolpe, type PerfilDeLuta, type TipoProjetil, type ZonaDoGolpe } from "./luta_golpes.js";
export { ControladorCPU, DIFICULDADES, simularLuta, type Dificuldade, type ResultadoDeSimulacao } from "./luta_ia.js";
