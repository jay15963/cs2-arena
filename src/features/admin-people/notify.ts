import type { Result } from '@/domain/result'
import { useApp } from '@/store/useApp'

/** Converte o Result de uma ação do store em toast. Retorna `true` em caso de sucesso. */
export function notifyResult<T>(result: Result<T>, successTitle: string, successDescription?: string): boolean {
  const { toast } = useApp.getState()
  if (result.ok) {
    toast({ kind: 'success', title: successTitle, description: successDescription })
    return true
  }
  toast({ kind: 'error', title: 'Não foi possível concluir', description: result.error })
  return false
}

/** Tamanho aproximado em bytes de uma string guardada no localStorage (UTF-16). */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} KB`
  return `${(bytes / (1024 * 1024)).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} MB`
}
