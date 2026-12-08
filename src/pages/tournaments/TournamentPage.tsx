import { useMemo, useState } from 'react'
import { useParams, useSearchParams } from 'react-router'
import { SearchX } from 'lucide-react'
import type { ID } from '@/domain/types'
import { ButtonLink, EmptyState, TabPanel, Tabs } from '@/components/ui'
import { StageStepper } from '@/components/bracket'
import { usePageMeta } from '@/components/layout'
import { TournamentMark } from '@/components/shared'
import {
  useClock,
  useCurrentStage,
  useCurrentUser,
  useIsAdmin,
  useIsCaptain,
  useMatchesOf,
  useMyTeam,
  useRegistrations,
  useStagesOf,
  useTeamRegistration,
  useTeamsById,
  useTournament,
  useTournamentSlots,
  useUsersById,
} from '@/store/selectors'
import { TournamentHero } from '@/features/tournament/TournamentHero'
import { BracketsTab, MatchesTab, OverviewTab, RulesTab, TeamsTab } from '@/features/tournament/TournamentSections'

type TabKey = 'overview' | 'brackets' | 'matches' | 'teams' | 'rules'

/** `?aba=` (links externos, ex.: sala da partida → `?aba=chaves`). */
const TAB_FROM_QUERY: Record<string, TabKey> = { visao: 'overview', chaves: 'brackets', partidas: 'matches', times: 'teams', regras: 'rules' }
const DONE = ['finished', 'walkover', 'cancelled']

export default function TournamentPage() {
  const { id } = useParams()
  const tournament = useTournament(id)
  const isAdmin = useIsAdmin()
  const visible = !!tournament && (tournament.status !== 'draft' || isAdmin)

  usePageMeta({
    title: visible ? tournament.name : 'Campeonato não encontrado',
    back: '/campeonatos',
    hero: visible,
    avatar: visible ? <TournamentMark tournament={tournament} size={36} /> : undefined,
  })

  if (!visible) {
    return (
      <EmptyState
        variant="page"
        titleAs="h1"
        icon={SearchX}
        title="Campeonato não encontrado"
        description="O link pode estar incorreto ou o campeonato ainda não foi publicado."
        actions={
          <ButtonLink to="/campeonatos" variant="primary">
            Ver campeonatos
          </ButtonLink>
        }
      />
    )
  }
  return <TournamentDetail id={tournament.id} />
}

function TournamentDetail({ id }: { id: ID }) {
  const t = useTournament(id)!
  const now = useClock()
  const isAdmin = useIsAdmin()
  const user = useCurrentUser()
  const myTeam = useMyTeam()
  const isCaptain = useIsCaptain(myTeam?.id)
  const registration = useTeamRegistration(id)
  const slots = useTournamentSlots(id)
  const stages = useStagesOf(id)
  const currentStage = useCurrentStage(id)
  const matches = useMatchesOf({ tournamentId: id, sort: 'bracket' })
  const registrations = useRegistrations(id)
  const teams = useTeamsById()
  const users = useUsersById()
  const archived = !!t.deletedAt
  const myTeamId = myTeam?.id ?? null

  const [searchParams] = useSearchParams()
  const [tab, setTab] = useState<TabKey>(() => TAB_FROM_QUERY[searchParams.get('aba') ?? ''] ?? 'overview')
  const [stageId, setStageId] = useState<ID | null>(null)
  const selectedStageId = stageId ?? currentStage?.id ?? stages[0]?.id ?? null

  const nextMatch = useMemo(() => {
    if (!myTeamId) return undefined
    return matches
      .filter((m) => (m.teamAId === myTeamId || m.teamBId === myTeamId) && !DONE.includes(m.status))
      .sort((a, b) => (a.scheduledAt ?? '9').localeCompare(b.scheduledAt ?? '9'))[0]
  }, [matches, myTeamId])

  const showBracket = (sid?: ID) => {
    if (sid) setStageId(sid)
    setTab('brackets')
    requestAnimationFrame(() => document.getElementById('tp-tabs')?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  const activeRegs = registrations.filter((r) => r.registration.status !== 'withdrawn').length

  return (
    <div className="space-y-6">
      <TournamentHero
        tournament={t}
        archived={archived}
        slots={slots}
        myTeam={myTeam}
        isCaptain={isCaptain}
        isAdmin={isAdmin}
        loggedIn={!!user}
        registration={registration}
        nextMatch={nextMatch}
        onShowBracket={() => showBracket()}
      />

      {stages.length > 0 && (
        <div className="overflow-x-auto rounded-2xl bg-surface-2 p-4 shadow-card">
          <StageStepper
            stages={stages}
            tournament={t}
            matches={matches}
            teams={teams}
            selectedStageId={tab === 'brackets' ? selectedStageId : null}
            onSelect={(sid) => showBracket(sid)}
            label="Estágios do campeonato"
          />
        </div>
      )}

      <div id="tp-tabs" className="scroll-mt-20">
        <Tabs<TabKey>
          idPrefix="tp"
          label="Seções do campeonato"
          value={tab}
          onChange={setTab}
          items={[
            { value: 'overview', label: 'Visão geral' },
            { value: 'brackets', label: 'Chaves' },
            { value: 'matches', label: 'Partidas', count: matches.length || undefined },
            { value: 'teams', label: 'Times', count: activeRegs || undefined },
            { value: 'rules', label: 'Regras' },
          ]}
        />
        <div className="pt-5">
          <TabPanel idPrefix="tp" value="overview" active={tab === 'overview'}>
            <OverviewTab tournament={t} stages={stages} teams={teams} myTeamId={myTeamId} />
          </TabPanel>
          <TabPanel idPrefix="tp" value="brackets" active={tab === 'brackets'}>
            <BracketsTab
              stages={stages}
              matches={matches}
              teams={teams}
              myTeamId={myTeamId}
              now={now}
              stageId={selectedStageId}
              onStageChange={setStageId}
            />
          </TabPanel>
          <TabPanel idPrefix="tp" value="matches" active={tab === 'matches'}>
            <MatchesTab stages={stages} matches={matches} teams={teams} myTeamId={myTeamId} now={now} />
          </TabPanel>
          <TabPanel idPrefix="tp" value="teams" active={tab === 'teams'}>
            <TeamsTab entries={registrations} users={users} myTeamId={myTeamId} />
          </TabPanel>
          <TabPanel idPrefix="tp" value="rules" active={tab === 'rules'}>
            <RulesTab tournament={t} />
          </TabPanel>
        </div>
      </div>
    </div>
  )
}
