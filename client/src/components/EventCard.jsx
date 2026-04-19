import { useState, useEffect } from 'react'
import { useAppContext } from '../context/AppContext.jsx'
import { translate } from '../utils/i18n.js'
import './EventCard.css'

const EventCard = ({ poi, onClose }) => {
  const { language } = useAppContext()
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const loadEvents = async () => {
      try {
        setLoading(true)
        const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api'
        
        // Приоритет: nodeId > id (без префикса poi_)
        let pointId = poi.nodeId
        if (!pointId && poi.id) {
          // Если id имеет формат "poi_10", используем "poi_10" или "10"
          if (poi.id.startsWith('poi_')) {
            pointId = poi.id // Используем полный ID с префиксом
          } else {
            pointId = poi.id
          }
        }
        
        console.log('🔍 Загрузка мероприятий для точки:', {
          pointId,
          nodeId: poi.nodeId,
          id: poi.id,
          fullPoi: poi
        })
        
        if (!pointId) {
          console.error('❌ Не удалось определить ID точки')
          setEvents([])
          return
        }
        
        const response = await fetch(`${API_BASE_URL}/points/${encodeURIComponent(pointId)}/events`)
        if (response.ok) {
          const data = await response.json()
          console.log('✅ Получено мероприятий:', data.length, data)
          setEvents(data)
        } else {
          const errorText = await response.text()
          console.error('❌ Ошибка ответа:', response.status, errorText)
          setEvents([])
        }
      } catch (error) {
        console.error('❌ Ошибка загрузки мероприятий:', error)
        setEvents([])
      } finally {
        setLoading(false)
      }
    }

    if (poi) {
      loadEvents()
    } else {
      setEvents([])
      setLoading(false)
    }
  }, [poi])

  if (!poi) return null

  const formatDateTime = (dateTimeStr) => {
    try {
      const date = new Date(dateTimeStr)
      return date.toLocaleString(language === 'ru' ? 'ru-RU' : 'en-US', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })
    } catch {
      return dateTimeStr
    }
  }

  const formatDuration = (minutes) => {
    if (!minutes) return ''
    const hours = Math.floor(minutes / 60)
    const mins = minutes % 60
    if (hours > 0) {
      return `${hours} ${language === 'ru' ? 'ч' : 'h'} ${mins > 0 ? `${mins} ${language === 'ru' ? 'мин' : 'min'}` : ''}`
    }
    return `${minutes} ${language === 'ru' ? 'мин' : 'min'}`
  }

  return (
    <div className="event-card-overlay" onClick={onClose}>
      <div className="event-card" onClick={(e) => e.stopPropagation()}>
        <div className="event-card-header">
          <h3>{poi.name?.[language] ?? poi.id}</h3>
          <button className="event-card-close" onClick={onClose}>×</button>
        </div>
        
        <div className="event-card-content">
          {loading ? (
            <div className="event-card-loading">{translate(language, 'loading')}...</div>
          ) : events.length === 0 ? (
            <div className="event-card-empty">
              {language === 'ru' 
                ? 'В этом месте нет запланированных мероприятий' 
                : 'No events scheduled at this location'}
            </div>
          ) : (
            <div className="event-card-list">
              {events.map((event) => (
                <div key={event.id} className="event-item">
                  <div className="event-item-header">
                    <h4>{event.name}</h4>
                    {event.category && (
                      <span className="event-category">{event.category}</span>
                    )}
                  </div>
                  {event.description && (
                    <p className="event-description">{event.description}</p>
                  )}
                  <div className="event-details">
                    <div className="event-detail">
                      <span className="event-detail-label">
                        {language === 'ru' ? 'Начало:' : 'Start:'}
                      </span>
                      <span>{formatDateTime(event.start_datetime)}</span>
                    </div>
                    {event.duration_minutes && (
                      <div className="event-detail">
                        <span className="event-detail-label">
                          {language === 'ru' ? 'Длительность:' : 'Duration:'}
                        </span>
                        <span>{formatDuration(event.duration_minutes)}</span>
                      </div>
                    )}
                    {event.organizer && (
                      <div className="event-detail">
                        <span className="event-detail-label">
                          {language === 'ru' ? 'Организатор:' : 'Organizer:'}
                        </span>
                        <span>{event.organizer}</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default EventCard

