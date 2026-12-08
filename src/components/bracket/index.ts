/**
 * Visualização de estágios e chaves (DESIGN §5.9–§5.11).
 * Componentes só de apresentação e derivação: recebem estágio, partidas e times por props.
 */

/* componentes principais */
export { StageView, type StageViewProps } from './StageView'
export { Bracket, type BracketProps } from './Bracket'
export { GroupTable, type GroupTableProps } from './GroupTable'
export { SwissBoard, type SwissBoardProps, type SwissView } from './SwissBoard'
export { GslGroup, gslPhase, type GslGroupProps, type GslPhaseKey } from './GslGroup'
export { StageStepper, buildStageSteps, type StageStepperProps, type StageStep, type StepState } from './StageStepper'
export { StageSummary, type StageSummaryProps } from './StageSummary'

/* peças reutilizáveis */
export { BracketTree, type BracketTreeProps, type ScrollRequest } from './BracketTree'
export { BracketRounds, type BracketRoundsProps, type BracketZoneTab } from './BracketRounds'
export { BracketMatchCard, type BracketMatchCardProps, type MatchCardVariant } from './BracketMatchCard'
export { MatchRow, type MatchRowProps } from './MatchRow'

/* derivação (sem React) */
export {
  buildBracketModel,
  currentNodeFor,
  edgeKey,
  isTraveled,
  slotInfo,
  teamPath,
  zoneOfMatch,
  type BracketModel,
  type BracketNode,
  type BracketRound,
  type BracketZone,
  type SlotFeed,
  type SlotInfo,
  type TeamPath,
} from './model'
export {
  GEOMETRY_COMPACT,
  GEOMETRY_REGULAR,
  GEOMETRY_WIDE,
  cardHeight,
  elbowPath,
  layoutTree,
  midY,
  type CollapsedSections,
  type ColumnLabel,
  type PlacedConnector,
  type PlacedNode,
  type PlacedSection,
  type TreeGeometry,
  type TreeLayout,
} from './layout'
export {
  buildSwissData,
  swissGoal,
  type SwissData,
  type SwissFinish,
  type SwissPool,
  type SwissRecordPair,
  type SwissRoundView,
} from './swiss'
export {
  GRAND_FINAL_NAME,
  GRAND_FINAL_RESET_NAME,
  THIRD_PLACE_NAME,
  fitRoundName,
  isResetConfirmed,
  matchStatusPhrase,
  resetNote,
  roundNameByMatches,
  stageAdvanceText,
  stageSummaryParts,
  stageSummaryText,
  stageTeamCount,
  type RoundName,
  type StageSummaryOptions,
  type StageSummaryPart,
} from './labels'

/* dados fictícios para o kitchen sink */
export { createBracketDemo, type BracketDemo, type BracketDemoKey, type BracketDemoStages } from './demo'
