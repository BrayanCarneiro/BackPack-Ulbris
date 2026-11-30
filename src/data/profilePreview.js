// Fixtures for the profile preview only. Never saved as account progression.
export const profileJourneys = [
  { id: 'J06', date: '28 nov', mode: 'Infinito', wins: 16, losses: 5, rounds: 21, gold: 19, weapon: 'Excalibur', items: ['Excalibur', 'Escudo de ferro', 'Poção de vida'], result: 'Conquistada' },
  { id: 'J05', date: '27 nov', mode: 'Jornada', wins: 10, losses: 2, rounds: 12, gold: 12, weapon: 'Espada de ferro', items: ['Espada de ferro', 'Escudo de ferro', 'Cristal Dourado'], result: 'Conquistada' },
  { id: 'J04', date: '26 nov', mode: 'Jornada', wins: 6, losses: 5, rounds: 11, gold: 3, weapon: 'Lança', items: ['Lança', 'Escudo de madeira', 'Poção de vida'], result: 'Encerrada' },
  { id: 'J03', date: '25 nov', mode: 'Jornada', wins: 10, losses: 3, rounds: 13, gold: 8, weapon: 'Espada de ferro', items: ['Espada de ferro', 'Escudo de madeira', 'Poção de vida'], result: 'Conquistada' },
  { id: 'J02', date: '24 nov', mode: 'Jornada', wins: 3, losses: 5, rounds: 8, gold: 2, weapon: 'Espada de treino', items: ['Espada de treino', 'Escudo de madeira'], result: 'Encerrada' },
  { id: 'J01', date: '23 nov', mode: 'Jornada', wins: 1, losses: 5, rounds: 6, gold: 1, weapon: 'Espada de treino', items: ['Espada de treino', 'Poção de vida'], result: 'Encerrada' },
];

export const profileAchievements = [
  { id: 'first-battle', icon: '⚔', name: 'Primeiro triunfo', description: 'Vença sua primeira batalha.', category: 'Combate', current: 46, target: 1, date: '23 nov' },
  { id: 'first-journey', icon: '⚑', name: 'Uma jornada de glória', description: 'Alcance 10 vitórias em uma jornada.', category: 'Jornadas', current: 3, target: 1, date: '25 nov' },
  { id: 'arthur', icon: '♜', name: 'Pelo juramento', description: 'Conquiste uma jornada com Arthur.', category: 'Jornadas', current: 3, target: 1, date: '25 nov' },
  { id: 'excalibur', icon: '✦', name: 'A espada da lenda', description: 'Crie Excalibur por fusão.', category: 'Coleção', current: 1, target: 1, date: '28 nov' },
  { id: 'battles', icon: '⚔', name: 'Veterano da arena', description: 'Vença 100 batalhas.', category: 'Combate', current: 46, target: 100 },
  { id: 'journeys', icon: '⚑', name: 'Dez coroas', description: 'Conquiste 10 jornadas.', category: 'Jornadas', current: 3, target: 10 },
  { id: 'endless', icon: '∞', name: 'Além dos limites', description: 'Alcance 20 vitórias em uma jornada.', category: 'Jornadas', current: 16, target: 20 },
  { id: 'weapons', icon: '✧', name: 'Arsenal em construção', description: 'Use 8 armas diferentes em jornadas.', category: 'Coleção', current: 4, target: 8 },
];

export function getProfileStats(journeys = profileJourneys) {
  const wins = journeys.reduce((sum, journey) => sum + journey.wins, 0);
  const losses = journeys.reduce((sum, journey) => sum + journey.losses, 0);
  return { wins, losses, battles: wins + losses, journeys: journeys.length,
    conquered: journeys.filter(journey => journey.wins >= 10).length,
    winRate: wins + losses ? Math.round(wins / (wins + losses) * 100) : 0,
    bestWins: Math.max(0, ...journeys.map(journey => journey.wins)),
    bestRound: Math.max(0, ...journeys.map(journey => journey.rounds)) };
}
