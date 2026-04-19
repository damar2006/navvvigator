import { useAppContext } from '../context/AppContext.jsx'
import { translate } from '../utils/i18n.js'

const RouteDetails = () => {
  const { route, instructions, language } = useAppContext()

  if (!route) {
    return (
      <div className="route-info">
        <p>{translate(language, 'noRouteYet')}</p>
      </div>
    )
  }

  return (
    <div className="route-info">
      <div className="status-pill">
        {translate(language, 'routeLength')} ≈ {Math.round(route.totalDistance)}{' '}
        {translate(language, 'meters')}
      </div>
      <h3>{translate(language, 'textDirections')}</h3>
      <ol className="instructions">
        {instructions.map((step, index) => (
          <li key={`step-${index}`}>{step}</li>
        ))}
      </ol>
    </div>
  )
}

export default RouteDetails

