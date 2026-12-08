/**
 * Motor de chaves (SPEC "Motor de chaves"): geradores por formato, classificação, avanço,
 * colocações, validação do plano de estágios e aplicação de resultados.
 */
export * from './seeding'
export * from './labels'
export * from './lobby'
export * from './factory'
export * from './progression'
export * from './singleElim'
export * from './doubleElim'
export * from './roundRobin'
export * from './swiss'
export * from './gsl'
export * from './standings'
export * from './advancement'
export * from './placements'
export * from './validate'
export { applyMatchResult, finalizeMatch, checkResultEditable, type MatchResultInput } from '../engine/matches'
export { updateElo } from '../elo'
