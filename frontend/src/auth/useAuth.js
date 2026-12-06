import { createContext, useContext } from 'react'

export const AuthContext = createContext(null)

export function useAuth() {
  const sesion = useContext(AuthContext)
  if (!sesion) throw new Error('useAuth requiere AuthProvider.')
  return sesion
}
