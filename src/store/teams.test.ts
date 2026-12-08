import { describe, expect, it } from 'vitest'
import { fixtureDb } from '@/domain/testing/fixtures'
import {
  getFormerMembers,
  getNotifications,
  getTeamInvites,
  getTeamJoinRequests,
  getUserInvites,
  getUserJoinRequests,
} from './queries'
import { addFreeAgent, createTestStore } from './testing/storeFixture'

function setup() {
  const { db } = fixtureDb(2)
  for (const id of ['u_fa', 'u_fb', 'u_fc', 'u_fd', 'u_fe']) addFreeAgent(db, id)
  return createTestStore(db)
}

describe('times', () => {
  it('cria time com validação de nome, tag e cor', () => {
    const t = setup()
    const fc = () => t.as('u_fc')
    expect(fc().createTeam({ name: 'Time 01', tag: 'NOVO', color: '#123456' })).toMatchObject({
      ok: false,
      error: 'Já existe um time com esse nome.',
    })
    expect(fc().createTeam({ name: 'Time Novo', tag: 't01', color: '#123456' })).toMatchObject({
      ok: false,
      error: 'Essa tag já é usada por outro time.',
    })
    expect(fc().createTeam({ name: 'Time Novo', tag: 'N V', color: '#123456' }).ok).toBe(false)
    expect(fc().createTeam({ name: 'Time Novo', tag: 'NV', color: 'azul' }).ok).toBe(false)

    const created = fc().createTeam({ name: '  Time   Novo ', tag: 'nv1', color: '#12ab56', state: 'sp' })
    expect(created.ok).toBe(true)
    const team = t.db().teams[created.ok ? created.value : '']
    expect(team).toMatchObject({ name: 'Time Novo', tag: 'NV1', color: '#12AB56', state: 'SP', captainId: 'u_fc' })
    expect(t.db().users.u_fc?.teamId).toBe(team?.id)
    expect(fc().createTeam({ name: 'Outro Time', tag: 'OT', color: '#123456' }).ok).toBe(false)
  })

  it('convites: enviar, recusar duplicados, aceitar e cancelar pendências', () => {
    const t = setup()
    expect(t.as('u_01_2').inviteToTeam('t_01', 'u_fa')).toMatchObject({ ok: false, error: 'Apenas o capitão do time pode fazer isso.' })
    expect(t.as('u_01_1').inviteToTeam('t_01', 'u_02_1')).toMatchObject({ ok: false, error: expect.stringContaining('outro time') })
    expect(t.as('u_01_1').inviteToTeam('t_01', 'u_fa', 'Vem jogar com a gente!')).toMatchObject({ ok: true })
    expect(t.as('u_01_1').inviteToTeam('t_01', 'u_fa')).toMatchObject({ ok: false, error: expect.stringContaining('convite pendente') })
    expect(getTeamInvites(t.db(), 't_01')).toHaveLength(1)
    const [invite] = getUserInvites(t.db(), 'u_fa')
    expect(invite).toMatchObject({ teamId: 't_01', status: 'pending', message: 'Vem jogar com a gente!' })
    expect(getNotifications(t.db(), 'u_fa').some((n) => n.title === 'Convite para Time 01')).toBe(true)

    // pedido de entrada em outro time, que é cancelado ao aceitar o convite
    expect(t.as('u_fa').requestToJoin('t_02', 'Jogo de entry.')).toMatchObject({ ok: true })
    expect(getTeamJoinRequests(t.db(), 't_02')).toHaveLength(1)
    expect(getNotifications(t.db(), 'u_02_1').some((n) => n.title === 'Pedido de entrada')).toBe(true)

    expect(t.as('u_fb').respondInvite(invite!.id, true)).toMatchObject({ ok: false, error: 'Convite não encontrado.' })
    expect(t.as('u_fa').respondInvite(invite!.id, true)).toMatchObject({ ok: true })
    const team = t.db().teams.t_01!
    expect(team.members.find((m) => m.userId === 'u_fa')).toMatchObject({ slot: 'reserve' })
    expect(t.db().users.u_fa?.teamId).toBe('t_01')
    expect(t.db().memberships.filter((r) => r.userId === 'u_fa' && r.leftAt === null)).toHaveLength(1)
    expect(t.db().invites[invite!.id]?.status).toBe('accepted')
    expect(getUserJoinRequests(t.db(), 'u_fa', false).map((r) => r.status)).toEqual(['cancelled'])
    expect(getNotifications(t.db(), 'u_01_1').some((n) => n.title === 'Convite aceito')).toBe(true)
    expect(t.as('u_fa').respondInvite(invite!.id, true).ok).toBe(false)

    // capitão cancela um convite; o convidado não consegue mais aceitar
    expect(t.as('u_01_1').inviteToTeam('t_01', 'u_fd')).toMatchObject({ ok: true })
    const pending = getUserInvites(t.db(), 'u_fd')[0]!
    expect(t.as('u_01_1').cancelInvite(pending.id)).toMatchObject({ ok: true })
    expect(t.as('u_fd').respondInvite(pending.id, true)).toMatchObject({
      ok: false,
      error: 'Este convite já foi respondido ou cancelado.',
    })

    // recusar convite avisa o capitão
    expect(t.as('u_01_1').inviteToTeam('t_01', 'u_fe')).toMatchObject({ ok: true })
    expect(t.as('u_fe').respondInvite(getUserInvites(t.db(), 'u_fe')[0]!.id, false)).toMatchObject({ ok: true })
    expect(getNotifications(t.db(), 'u_01_1').some((n) => n.title === 'Convite recusado')).toBe(true)

    // elenco completo (5 titulares + 2 reservas)
    expect(t.as('u_01_1').inviteToTeam('t_01', 'u_fd')).toMatchObject({ ok: true })
    expect(t.as('u_fd').respondInvite(getUserInvites(t.db(), 'u_fd')[0]!.id, true)).toMatchObject({ ok: true })
    expect(t.db().teams.t_01?.members).toHaveLength(7)
    expect(t.as('u_01_1').inviteToTeam('t_01', 'u_fe')).toMatchObject({ ok: false, error: expect.stringContaining('elenco está completo') })
  })

  it('pedidos de entrada: recusar, cancelar e aceitar', () => {
    const t = setup()
    expect(t.as('u_01_2').requestToJoin('t_02')).toMatchObject({ ok: false, error: expect.stringContaining('já faz parte de um time') })
    expect(t.as('u_fb').requestToJoin('t_02', 'Sou suporte.')).toMatchObject({ ok: true })
    expect(t.as('u_fb').requestToJoin('t_02')).toMatchObject({ ok: false, error: expect.stringContaining('já pediu') })
    const first = getTeamJoinRequests(t.db(), 't_02')[0]!

    expect(t.as('u_01_1').respondJoinRequest(first.id, true)).toMatchObject({ ok: false, error: 'Apenas o capitão do time pode fazer isso.' })
    expect(t.as('u_02_1').respondJoinRequest(first.id, false)).toMatchObject({ ok: true })
    expect(t.db().joinRequests[first.id]?.status).toBe('declined')
    expect(getNotifications(t.db(), 'u_fb').some((n) => n.title === 'Pedido recusado')).toBe(true)

    expect(t.as('u_fb').requestToJoin('t_02')).toMatchObject({ ok: true })
    const second = getUserJoinRequests(t.db(), 'u_fb')[0]!
    expect(t.as('u_fb').cancelJoinRequest(second.id)).toMatchObject({ ok: true })
    expect(t.as('u_02_1').respondJoinRequest(second.id, true).ok).toBe(false)

    expect(t.as('u_fb').requestToJoin('t_02')).toMatchObject({ ok: true })
    const third = getUserJoinRequests(t.db(), 'u_fb')[0]!
    expect(t.as('u_02_1').respondJoinRequest(third.id, true)).toMatchObject({ ok: true })
    expect(t.db().users.u_fb?.teamId).toBe('t_02')
    expect(getNotifications(t.db(), 'u_fb').some((n) => n.title === 'Pedido aceito')).toBe(true)
  })

  it('saída, remoção, capitania e histórico de membros', () => {
    const t = setup()
    expect(t.as('u_01_1').leaveTeam()).toMatchObject({ ok: false, error: expect.stringContaining('transfira a capitania') })
    expect(t.as('u_01_1').removeMember('t_01', 'u_01_1').ok).toBe(false)
    expect(t.as('u_01_1').removeMember('t_01', 'u_01_5')).toMatchObject({ ok: true })
    expect(t.db().users.u_01_5?.teamId).toBeNull()
    expect(getNotifications(t.db(), 'u_01_5').some((n) => n.title === 'Você saiu do elenco')).toBe(true)

    expect(t.as('u_01_4').leaveTeam()).toMatchObject({ ok: true })
    expect(getFormerMembers(t.db(), 't_01').map((e) => e.record.userId).sort()).toEqual(['u_01_4', 'u_01_5'])

    expect(t.as('u_01_1').transferCaptain('t_01', 'u_02_2').ok).toBe(false)
    expect(t.as('u_01_1').transferCaptain('t_01', 'u_01_2')).toMatchObject({ ok: true })
    expect(t.db().teams.t_01?.captainId).toBe('u_01_2')
    expect(t.as('u_01_1').leaveTeam()).toMatchObject({ ok: true })

    // o último membro a sair dissolve o time
    expect(t.as('u_01_3').leaveTeam()).toMatchObject({ ok: true })
    expect(t.as('u_01_2').leaveTeam()).toMatchObject({ ok: true })
    expect(t.db().teams.t_01?.disbandedAt).toBeTruthy()
    expect(t.db().teams.t_01?.members).toEqual([])
  })
})
