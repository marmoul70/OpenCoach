import { UserRound } from 'lucide-react'

import { initials } from './identity'

/** Photo de profil, ou initiales sur fond cobalt. */
export function Avatar({ firstName, lastName, avatar, size }: { firstName: string, lastName: string, avatar?: string, size: number }) {
  const style = { width: size, height: size }
  if (avatar) {
    return <img src={avatar} alt="Ta photo de profil" style={style} className="shrink-0 rounded-full object-cover ring-[3px] ring-white/15" />
  }
  const letters = initials(firstName, lastName)
  return (
    <span aria-hidden="true" style={{ ...style, fontSize: size * 0.36 }} className="grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#5b83ff] to-[var(--oc-accent)] font-extrabold text-white ring-[3px] ring-white/15">
      {letters || <UserRound style={{ width: size * 0.4, height: size * 0.4 }} />}
    </span>
  )
}
