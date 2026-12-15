import { useCallback, useEffect, useState } from 'react'

export type Tema = 'oscuro' | 'claro'

/** Modo oscuro por defecto; la elección se guarda en localStorage. */
export function useTema() {
  const [tema, setTema] = useState<Tema>(() =>
    document.documentElement.classList.contains('dark') ? 'oscuro' : 'claro',
  )

  useEffect(() => {
    document.documentElement.classList.toggle('dark', tema === 'oscuro')
    try {
      localStorage.setItem('tema', tema)
    } catch {
      /* almacenamiento no disponible */
    }
  }, [tema])

  const alternar = useCallback(() => setTema(t => (t === 'oscuro' ? 'claro' : 'oscuro')), [])
  return { tema, alternar }
}
