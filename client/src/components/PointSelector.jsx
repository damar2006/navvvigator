import { useMemo, useState } from 'react'
import { useAppContext } from '../context/AppContext.jsx'
import { translate } from '../utils/i18n.js'

const PointSelector = ({ type }) => {
  const {
    language,
    points,
    startPoint,
    endPoint,
    setStartPoint,
    setEndPoint
  } = useAppContext()

  const [query, setQuery] = useState('')

  const selectedPoint = type === 'start' ? startPoint : endPoint
  const handleSelection = (poi) => {
    if (type === 'start') {
      setStartPoint(poi)
    } else {
      setEndPoint(poi)
    }
  }

  const quickSelect = useMemo(
    () => points.filter((poi) => poi.tags?.includes('panel-default')).slice(0, 4),
    [points]
  )

  const filtered = useMemo(() => {
    if (!query.trim()) {
      return points.slice(0, 8)
    }
    const normalized = query.toLowerCase()
    return points
      .filter((poi) => {
        const localizedName = poi.name?.[language]?.toLowerCase() ?? ''
        return localizedName.includes(normalized) || poi.id.toLowerCase().includes(normalized)
      })
      .slice(0, 8)
  }, [language, points, query])

  return (
    <div className="selector-group">
      <label>
        {type === 'start'
          ? translate(language, 'startLabel')
          : translate(language, 'endLabel')}
        <small>
          {type === 'start'
            ? translate(language, 'startHint')
            : translate(language, 'endHint')}
        </small>
      </label>

      <input
        className="search-input"
        placeholder={translate(language, 'searchPlaceholder')}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />

      {quickSelect.length > 0 && (
        <div className="quick-select">
          {quickSelect.map((poi) => (
            <button key={poi.id} type="button" onClick={() => handleSelection(poi)}>
              {poi.name?.[language] ?? poi.id}
            </button>
          ))}
        </div>
      )}

      <div className="poi-list">
        {filtered.map((poi) => {
          const label = poi.name?.[language] ?? poi.id
          const isActive = selectedPoint?.id === poi.id
          return (
            <button
              key={poi.id}
              type="button"
              className={isActive ? 'poi-item active' : 'poi-item'}
              onClick={() => handleSelection(poi)}
            >
              <span>{label}</span>
              <small>{translate(language, poi.type) ?? poi.type}</small>
            </button>
          )
        })}
      </div>
    </div>
  )
}

export default PointSelector

