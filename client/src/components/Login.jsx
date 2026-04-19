import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import './Login.css'

const Login = () => {
  const [login, setLogin] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const { signIn } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (!login || !password) {
      setError('Введите логин и пароль')
      return
    }

    const success = await signIn(login, password)
    if (success) {
      navigate('/admin')
    } else {
      setError('Неверный логин или пароль')
    }
  }

  return (
    <div className="login-container">
      <div className="login-box">
        <h1>Админ-панель</h1>
        <p className="login-subtitle">Войдите для доступа к управлению</p>
        
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="login">Логин</label>
            <input
              id="login"
              type="text"
              value={login}
              onChange={(e) => setLogin(e.target.value)}
              placeholder="Введите логин"
              autoComplete="username"
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Пароль</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Введите пароль"
              autoComplete="current-password"
            />
          </div>

          {error && <div className="error-message">{error}</div>}

          <button type="submit" className="login-button">
            Войти
          </button>
        </form>

        <div className="login-footer">
          <a href="/" className="back-link">← Вернуться к навигации</a>
        </div>
      </div>
    </div>
  )
}

export default Login

