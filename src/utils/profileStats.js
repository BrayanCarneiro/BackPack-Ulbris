export function getCareerStats(journeys) {
  const stats = { journeys: 0, conquered: 0, battles: 0, wins: 0, losses: 0, draws: 0,
    winRate: 0, bestWins: 0, bestRound: 0, endless: 0, latestJourney: null, classes: [] };
  const classes = new Map();
  for (const journey of journeys) {
    stats.journeys++;
    stats.wins += journey.wins;
    stats.losses += journey.losses;
    stats.draws += journey.draws ?? 0;
    if (journey.wins >= 10) stats.conquered++;
    if (journey.endless) stats.endless++;
    stats.bestWins = Math.max(stats.bestWins, journey.wins);
    stats.bestRound = Math.max(stats.bestRound, journey.rounds);
    const latest = stats.latestJourney;
    if (!latest || (journey.completedAt ?? journey.recordedAt) > (latest.completedAt ?? latest.recordedAt)) {
      stats.latestJourney = journey;
    }
    const entry = classes.get(journey.classId) ?? { classId: journey.classId, journeys: 0, conquered: 0 };
    entry.journeys++;
    if (journey.wins >= 10) entry.conquered++;
    classes.set(journey.classId, entry);
  }
  stats.battles = stats.wins + stats.losses + stats.draws;
  stats.winRate = stats.battles ? Math.round(stats.wins / stats.battles * 100) : 0;
  stats.classes = [...classes.values()];
  return stats;
}
