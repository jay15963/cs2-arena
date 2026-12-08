import { createIdFactory, type IdFactory } from '../ids'
import type { ID } from '../types'

/** Contexto das operações do motor sobre o banco: relógio, gerador de ids, ator e notificações. */
export interface EngineContext {
  now: Date
  ids: IdFactory
  /** Usuário que executa a ação (eventos/auditoria). */
  actorId?: ID
  /** Gera notificações para os usuários afetados (o seed desliga para não inflar o histórico). */
  notify: boolean
}

export function createEngineContext(partial: Partial<EngineContext> = {}): EngineContext {
  const ctx: EngineContext = {
    now: partial.now ?? new Date(),
    ids: partial.ids ?? createIdFactory(),
    notify: partial.notify ?? true,
  }
  if (partial.actorId) ctx.actorId = partial.actorId
  return ctx
}
