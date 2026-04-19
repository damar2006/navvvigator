import { useMemo, Fragment, useState } from 'react'
import { MapContainer, ImageOverlay, Polyline, CircleMarker, Tooltip, Marker, Popup } from 'react-leaflet'
import { CRS, divIcon } from 'leaflet'
import { useAppContext } from '../context/AppContext.jsx'
import { toLeafletPoint } from '../utils/routeFormatting.js'
import EventCard from './EventCard.jsx'

const colors = {
  route: '#3b82f6',
  start: '#22c55e',
  end: '#ef4444'
}

const MapView = () => {
  const { selectedFloor, data, route, startPoint, endPoint, language, setStartPoint, setEndPoint, selectedCompetency } = useAppContext()
  const [selectedPoi, setSelectedPoi] = useState(null)

  const floor = data.floorMap?.[selectedFloor]
  const points = data.points.filter((poi) => poi.floorId === selectedFloor)

  const bounds = useMemo(() => {
    if (!floor) {
      return [
        [0, 0],
        [100, 100]
      ]
    }
    return [
      [0, 0],
      [floor.height, floor.width]
    ]
  }, [floor])

  const pathForFloor = useMemo(() => {
    if (!route?.nodes?.length || !floor) {
      return []
    }
    const coords = []
    for (let i = 0; i < route.nodes.length - 1; i += 1) {
      const current = route.nodes[i]
      const next = route.nodes[i + 1]
      if (current.floorId === floor.id && next.floorId === floor.id) {
        coords.push([toLeafletPoint(current), toLeafletPoint(next)])
      }
    }
    return coords
  }, [floor, route])

  if (!floor) {
    return null
  }

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
    <MapContainer
      key={floor.id}
      crs={CRS.Simple}
      bounds={bounds}
      minZoom={-1}
      scrollWheelZoom
      style={{ width: '100%', height: '100%' }}
      attributionControl={false}
      zoomSnap={0.25}
    >
      <ImageOverlay url={floor.mapImage} bounds={bounds} />

      {(floor.walls ?? []).map((wall, index) => (
        <Polyline
          key={`wall-${floor.id}-${index}`}
          positions={[
            [wall.from.y, wall.from.x],
            [wall.to.y, wall.to.x]
          ]}
          pathOptions={{
            color: 'rgba(15, 23, 42, 0.45)',
            weight: 6,
            opacity: 0.9
          }}
        />
      ))}

      {points.map((poi) => {
        const isStart = startPoint?.id === poi.id
        const isEnd = endPoint?.id === poi.id
        const label = poi.name?.[language] ?? poi.id
        const normalizedLabel = label.toLowerCase()
        const roomCode = selectedCompetency?.room?.toLowerCase()
        const isCompetencyRoom = !!roomCode && (
          normalizedLabel.includes(`кабинет ${roomCode}`) ||
          normalizedLabel.includes(`аудитория ${roomCode}`) ||
          normalizedLabel.includes(` ${roomCode}`) ||
          poi.id.toLowerCase().includes(roomCode)
        )
        const markerColor = isStart
          ? colors.start
          : isEnd
            ? colors.end
            : isCompetencyRoom
              ? '#4cbf26'
              : '#0f172a'
        const markerRadius = isStart || isEnd ? 10 : isCompetencyRoom ? 9 : 6
        
        return (
          <Fragment key={poi.id}>
            <CircleMarker
              center={[
                poi.coordinates.y,
                poi.coordinates.x
              ]}
              radius={markerRadius}
              pathOptions={{
                color: markerColor,
                weight: isStart || isEnd || isCompetencyRoom ? 3 : 1,
                fillColor: isStart || isEnd || isCompetencyRoom ? markerColor : '#ffffff',
                fillOpacity: isStart || isEnd ? 0.4 : isCompetencyRoom ? 0.55 : 0.9
              }}
              eventHandlers={{
                click: (e) => {
                  e.originalEvent.stopPropagation()
                  // При клике на точку - переключаем между стартом и финишем
                  if (isStart) {
                    // Если это старт, делаем финишем
                    setEndPoint(poi)
                  } else if (isEnd) {
                    // Если это финиш, делаем стартом
                    setStartPoint(poi)
                  } else {
                    // Если точка не выбрана, делаем её финишем (если старт уже есть) или стартом
                    if (startPoint && !endPoint) {
                      setEndPoint(poi)
                    } else if (!startPoint) {
                      setStartPoint(poi)
                    } else {
                      // Если обе точки выбраны, заменяем финиш
                      setEndPoint(poi)
                    }
                  }
                },
                dblclick: (e) => {
                  e.originalEvent.stopPropagation()
                  // При двойном клике показываем карточку с мероприятиями
                  setSelectedPoi(poi)
                }
              }}
            >
              <Tooltip direction="top" offset={[0, -6]} opacity={0.9} sticky>
                {label}
              </Tooltip>
            </CircleMarker>
            <Marker
              position={[poi.coordinates.y, poi.coordinates.x]}
              icon={divIcon({
                className: 'poi-label',
                html: `<div class="poi-label-text ${isCompetencyRoom ? 'poi-label-text--highlight' : ''}">${label}</div>`,
                iconSize: [120, 20],
                iconAnchor: [60, 25]
              })}
              interactive={false}
            />
          </Fragment>
        )
      })}


      {pathForFloor.map((segment, index) => (
        <Polyline
          key={`segment-${floor.id}-${index}`}
          positions={segment}
          pathOptions={{
            color: colors.route,
            weight: 6,
            opacity: 0.85,
            lineCap: 'round',
            lineJoin: 'round'
          }}
        />
      ))}
    </MapContainer>
    
    {selectedPoi && (
      <EventCard poi={selectedPoi} onClose={() => setSelectedPoi(null)} />
    )}
  </div>
  )
}

export default MapView

