import { useAppContext } from '../context/AppContext.jsx'
import { translate } from '../utils/i18n.js'

const FloorSwitcher = () => {
  const { data, selectedFloor, setSelectedFloor, language, route } = useAppContext()

  if (!data?.building?.floorOrder?.length) {
    return null
  }

  return (
    <div className="selector-group">
      <label>{translate(language, 'floorLabel')}</label>
      <div className="quick-select">
        {data.building.floorOrder.map((floorId) => {
          const label = data.building.floorNames?.[floorId]?.[language] ?? `${floorId}F`
          const hasRouteSegment = route?.perFloor?.[floorId]
          return (
            <button
              key={floorId}
              type="button"
              className={selectedFloor === floorId ? 'poi-item active' : 'poi-item'}
              onClick={() => setSelectedFloor(floorId)}
            >
              <span>
                {label}
                {hasRouteSegment && <small>{translate(language, 'routePassesHere')}</small>}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

export default FloorSwitcher

