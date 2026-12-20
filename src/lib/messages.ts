/** Messages bienveillants, jamais culpabilisants. */
export const MOTIVATION = [
  'Chaque mouvement compte, même les plus petits.',
  'Votre rythme est le bon rythme.',
  'Prendre soin de soi est déjà une victoire.',
  'Aujourd’hui, écoutez votre corps : il sait ce dont il a besoin.',
  'La régularité douce l’emporte toujours sur la perfection.',
  'Un jour de repos fait aussi partie du programme.',
  'Vous n’avez rien à prouver, seulement à vous sentir bien.',
  'Bouger un peu, c’est déjà beaucoup.',
  'Votre corps vous remercie pour ce moment.',
  'La force se construit pas à pas, sans se presser.',
  'Respirez, souriez, avancez à votre façon.',
  'Une séance courte est une vraie séance.',
]

export const REST_MESSAGES = [
  'Respirez profondément',
  'Relâchez les épaules',
  'Buvez une gorgée d’eau',
  'Vous faites du très bon travail',
  'Prenez le temps qu’il vous faut',
]

export function dailyMessage(d = new Date()): string {
  const k = d.getFullYear() * 400 + d.getMonth() * 31 + d.getDate()
  return MOTIVATION[k % MOTIVATION.length]
}

export function weekMessage(done: number, goal: number): string {
  if (done === 0) return 'Une nouvelle semaine commence, sans aucune pression.'
  if (done >= goal) return 'Objectif de la semaine atteint, bravo ! Le reste est du bonus.'
  if (done === 1) return 'Belle première séance cette semaine.'
  return `Déjà ${done} séances cette semaine, c’est très bien.`
}
