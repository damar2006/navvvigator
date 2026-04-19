import { useState } from 'react'
import ErrorBanner from './ErrorBanner.jsx'
import FloorSwitcher from './FloorSwitcher.jsx'
import LanguageToggle from './LanguageToggle.jsx'
import Legend from './Legend.jsx'
import LoadingState from './LoadingState.jsx'
import MapView from './MapView.jsx'
import PointSelector from './PointSelector.jsx'
import RouteDetails from './RouteDetails.jsx'
import { useAppContext } from '../context/AppContext.jsx'
import { translate } from '../utils/i18n.js'
import brandLogo from '../assets/brand-logo.png'
import venueSp4 from '../assets/venue-sp4.png'
import venueSp5 from '../assets/venue-sp5.png'
import venueSp1 from '../assets/venue-sp1.png'
import introHero from '../assets/intro-hero.png'

const AppShell = () => {
  const {
    data,
    loading,
    error,
    startPoint,
    endPoint,
    buildRoute,
    clearRoute,
    language,
    selectedCompetency,
    setSelectedCompetency,
    setSelectedFloor
  } = useAppContext()
  const [view, setView] = useState('intro')
  const [selectedVenueCode, setSelectedVenueCode] = useState(null)

  const competencyOptions = [
    { id: 'comp-web', title: 'Веб-разработка', room: '205' },
    { id: 'comp-design', title: 'Графический дизайн', room: '312' },
    { id: 'comp-network', title: 'Сетевое и системное администрирование', room: '118' }
  ]

  const buildings = data?.buildings ?? []
  const venueOptions = [
    { code: 'sp4', label: 'СП-4', hint: translate(language, 'venueSp4Hint'), image: venueSp4 },
    { code: 'sp5', label: 'СП-5', hint: translate(language, 'venueSp5Hint'), image: venueSp5 },
    { code: 'sp1', label: 'СП-1', hint: translate(language, 'venueSp1Hint'), image: venueSp1 }
  ]
  const selectedVenue = venueOptions.find((venue) => venue.code === selectedVenueCode) ?? null
  const matchedBuilding = selectedVenue
    ? buildings.find((building) => {
        const name = (building.name || '').toLowerCase()
        return name.includes(selectedVenue.label.toLowerCase())
      }) ?? null
    : null
  const selectedVenueMapLink = matchedBuilding
    ? `https://yandex.ru/maps/?text=${encodeURIComponent(matchedBuilding.address || matchedBuilding.name)}`
    : ''
  const isInteractiveView = view === 'interactive'

  const handleCompetencySelect = (item) => {
    setSelectedCompetency(item)
    const roomCode = item.room.toLowerCase()
    const matchedPoint = data.points.find((poi) => {
      const ruLabel = poi.name?.ru?.toLowerCase() ?? ''
      const enLabel = poi.name?.en?.toLowerCase() ?? ''
      const idValue = poi.id?.toLowerCase?.() ?? ''
      return (
        ruLabel.includes(`кабинет ${roomCode}`) ||
        ruLabel.includes(`аудитория ${roomCode}`) ||
        ruLabel.includes(` ${roomCode}`) ||
        enLabel.includes(`room ${roomCode}`) ||
        enLabel.includes(`auditorium ${roomCode}`) ||
        enLabel.includes(` ${roomCode}`) ||
        idValue.includes(roomCode)
      )
    })

    if (matchedPoint?.floorId) {
      setSelectedFloor(matchedPoint.floorId)
    }
  }

  if (loading) {
    return (
      <div className="app-shell">
        <LoadingState
          title={translate(language, 'loadingTitle')}
          message={translate(language, 'loadingMessage')}
        />
      </div>
    )
  }

  if (error) {
    return (
      <div className="app-shell">
        <ErrorBanner message={error} />
      </div>
    )
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-brand">
          <img src={brandLogo} alt="Логотип Профессионалы" className="header-logo" />
          <div>
          <h1>{data?.config?.appName ?? 'Navigation'}</h1>
          <small>{translate(language, 'appSubtitle')}</small>
          </div>
        </div>
        <LanguageToggle />
      </header>

      <main className={`app-content ${isInteractiveView ? '' : 'app-content--menu'}`.trim()}>
        {view === 'intro' && (
          <section className="control-panel scenario-panel">
            <div className="intro-hero">
              <img src={introHero} alt="Профессионалы. Создаем будущее" />
            </div>
            <h2>{translate(language, 'welcomeTitle')}</h2>
            <p className="scenario-text">{translate(language, 'welcomeDescription')}</p>
            <div className="action-buttons">
              <button className="primary-btn" onClick={() => setView('venues')}>
                {translate(language, 'startButton')}
              </button>
            </div>
          </section>
        )}

        {view === 'venues' && (
          <section className="control-panel scenario-panel">
            <h2>{translate(language, 'chooseVenueTitle')}</h2>
            <p className="scenario-text">{translate(language, 'chooseVenueHint')}</p>
            <ul className="scenario-list">
              {venueOptions.map((venue) => (
                <li key={venue.code}>
                  <button
                    className="venue-item-btn"
                    onClick={() => {
                      setSelectedVenueCode(venue.code)
                      setView('interactive')
                    }}
                  >
                    <img src={venue.image} alt={`Фото корпуса ${venue.label}`} className="venue-image" />
                    <span className="venue-item-content">
                      <strong>{venue.label}</strong>
                      <small>{venue.hint}</small>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="action-buttons">
              <button className="secondary-btn" onClick={() => setView('intro')}>
                {translate(language, 'backToStart')}
              </button>
            </div>
          </section>
        )}

        {view === 'interactive' && (
          <section className="control-panel">
            <h2>{translate(language, 'navigatorTitle')}</h2>
            <p className="scenario-text">
              {translate(language, 'selectedVenuePrefix')} {selectedVenue?.label || '-'}
            </p>

            <div className="contact-card">
              <p>
                <strong>{translate(language, 'helpTitle')}</strong>
              </p>
              <p>{translate(language, 'helpHint')}</p>
              <p>
                <a href="tel:+73462000000">+7 (3462) 000-000</a>
              </p>
              {selectedVenueMapLink && (
                <p>
                  <a href={selectedVenueMapLink} target="_blank" rel="noopener noreferrer">
                    {translate(language, 'openVenueOnMap')}
                  </a>
                </p>
              )}
            </div>

            <div className="selector-group">
              <div className="competency-block">
                <label className="competency-title">
                  Компетенция
                  <small>Выберите компетенцию, чтобы подсветить кабинет на карте</small>
                </label>
                <div className="competency-list">
                  {competencyOptions.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={selectedCompetency?.id === item.id ? 'competency-btn active' : 'competency-btn'}
                      onClick={() => handleCompetencySelect(item)}
                    >
                      <span>{item.title}</span>
                      <small>Аудитория {item.room}</small>
                    </button>
                  ))}
                  {selectedCompetency && (
                    <button
                      type="button"
                      className="competency-btn competency-btn--clear"
                      onClick={() => setSelectedCompetency(null)}
                    >
                      Сбросить выбор компетенции
                    </button>
                  )}
                </div>
              </div>
              <PointSelector type="start" />
              <PointSelector type="end" />
            </div>

            <div className="action-buttons">
              <button
                className="primary-btn"
                onClick={buildRoute}
                disabled={!startPoint || !endPoint}
              >
                {translate(language, 'buildRoute')}
              </button>
              <button className="secondary-btn" onClick={clearRoute}>
                {translate(language, 'clearRoute')}
              </button>
              <button className="secondary-btn" onClick={() => setView('intro')}>
                {translate(language, 'backToStart')}
              </button>
              <button className="secondary-btn" onClick={() => setView('venues')}>
                {translate(language, 'changeVenue')}
              </button>
            </div>

            <RouteDetails />
          </section>
        )}

        {isInteractiveView && (
          <section className="map-panel">
            <FloorSwitcher />
            <div className="map-container">
              <MapView />
            </div>
            <Legend />
          </section>
        )}
      </main>
    </div>
  )
}

export default AppShell

