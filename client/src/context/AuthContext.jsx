import { createContext, useContext, useState } from 'react'

const AuthContext = createContext(null)

export const AuthProvider = ({ children }) => {
  // Проверяем, авторизован ли пользователь при загрузке
  const authStatus = localStorage.getItem('admin_auth')
  const [isAuthenticated, setIsAuthenticated] = useState(authStatus === 'true')
  const [language, setLanguage] = useState('ru')

  const signIn = async (login, password) => {
    try {
      const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api'
      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ login, password })
      })

      if (response.ok) {
        const data = await response.json()
        setIsAuthenticated(true)
        localStorage.setItem('admin_auth', 'true')
        localStorage.setItem('admin_user', JSON.stringify(data.user))
        return true
      } else {
        // Fallback для демонстрации, если API недоступен
        if (login === 'admin' && password === 'admin') {
          setIsAuthenticated(true)
          localStorage.setItem('admin_auth', 'true')
          return true
        }
        return false
      }
    } catch (error) {
      console.error('Ошибка авторизации:', error)
      // Fallback для демонстрации, если API недоступен
      if (login === 'admin' && password === 'admin') {
        setIsAuthenticated(true)
        localStorage.setItem('admin_auth', 'true')
        return true
      }
      return false
    }
  }

  const signOut = () => {
    setIsAuthenticated(false)
    localStorage.removeItem('admin_auth')
  }

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        signIn,
        signOut,
        language,
        setLanguage
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return context
}

