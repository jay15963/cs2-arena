import { Crown } from 'lucide-react'
import type { User } from '@/domain/types'
import { Avatar } from '@/components/ui/Avatar'
import { cn } from '@/lib/cn'

export type PlayerAvatarUser = Pick<User, 'nickname'> & Partial<Pick<User, 'avatarUrl' | 'avatarHue'>>

export interface PlayerAvatarProps {
  user: PlayerAvatarUser
  /** px: 16 · 20 · 24 · 32 · 40 · 56 · 72 · 96. */
  size?: number
  /** Coroa dourada de capitão no canto. */
  captain?: boolean
  /** Anel âmbar (seu perfil, rota ativa). */
  ring?: boolean
  /** Nome acessível próprio; padrão decorativo (o nick aparece ao lado). */
  label?: boolean | string
  className?: string
}

/** Avatar de jogador (DESIGN §5.5) com a sobreposição de capitão. */
export function PlayerAvatar({ user, size = 40, captain, ring, label, className }: PlayerAvatarProps) {
  const alt = label ? (typeof label === 'string' ? label : `Avatar de ${user.nickname}`) : ''
  return (
    <Avatar name={user.nickname} hue={user.avatarHue} src={user.avatarUrl} size={size} alt={alt} ring={ring} className={className}>
      {captain && (
        <span
          title="Capitão"
          className={cn(
            'absolute -right-0.5 -bottom-0.5 grid place-items-center rounded-full bg-gold text-gold-ink ring-2 ring-surface-2',
            size >= 56 ? 'size-5' : 'size-4',
          )}
        >
          <Crown className={size >= 56 ? 'size-3' : 'size-2.5'} strokeWidth={2.5} aria-hidden />
          <span className="sr-only">Capitão</span>
        </span>
      )}
    </Avatar>
  )
}
