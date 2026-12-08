import { useEffect } from 'react'
import { APP_NAME } from '@/lib/labels'

/** Define `document.title = "{título} · CS2 Arena"` (sem título: só o nome do app). */
export function formatDocumentTitle(title?: string | null) {
  return title ? `${title} · ${APP_NAME}` : APP_NAME
}

export function useDocumentTitle(title?: string | null) {
  useEffect(() => {
    if (title == null) return
    document.title = formatDocumentTitle(title)
  }, [title])
}
