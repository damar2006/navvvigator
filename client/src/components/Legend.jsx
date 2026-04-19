import { translate } from '../utils/i18n.js'
import { useAppContext } from '../context/AppContext.jsx'

const Legend = () => {
  const { language } = useAppContext()
  return (
    <div className="legend">
      <span>
        <i style={{ background: '#3b82f6' }} />
        {translate(language, 'legendRoute')}
      </span>
      <span>
        <i style={{ background: '#22c55e' }} />
        {translate(language, 'legendStart')}
      </span>
      <span>
        <i style={{ background: '#ef4444' }} />
        {translate(language, 'legendEnd')}
      </span>
    </div>
  )
}

export default Legend

