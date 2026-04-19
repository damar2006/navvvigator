import { useAppContext } from '../context/AppContext.jsx'
import { translate } from '../utils/i18n.js'

const ErrorBanner = ({ message }) => {
  const { language } = useAppContext()

  const handleReload = () => {
    window.location.reload()
  }

  return (
    <div className="alert">
      <strong>{translate(language, 'errorTitle')}</strong>
      <p>{message ?? translate(language, 'errorGeneric')}</p>
      <button type="button" className="primary-btn" onClick={handleReload}>
        {translate(language, 'reload')}
      </button>
    </div>
  )
}

export default ErrorBanner

