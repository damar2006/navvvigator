import { useAppContext } from '../context/AppContext.jsx'
import { translations } from '../utils/i18n.js'

const LanguageToggle = () => {
  const { language, setLanguage } = useAppContext()
  const available = Object.keys(translations)

  return (
    <div className="quick-select">
      {available.map((lang) => (
        <button
          key={lang}
          type="button"
          onClick={() => setLanguage(lang)}
          className={language === lang ? 'poi-item active' : 'poi-item'}
        >
          <strong>{lang.toUpperCase()}</strong>
        </button>
      ))}
    </div>
  )
}

export default LanguageToggle

