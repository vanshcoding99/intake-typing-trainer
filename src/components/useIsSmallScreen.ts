import { useEffect, useState } from 'react'

export function useIsSmallScreen(maxWidth = 767): boolean {
  const q = `(max-width: ${maxWidth}px)`
  const [small, setSmall] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(q).matches,
  )
  useEffect(() => {
    const mq = window.matchMedia(q)
    const on = () => setSmall(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [q])
  return small
}
