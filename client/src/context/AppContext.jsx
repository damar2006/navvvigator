/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { runAStar } from '../utils/aStar'
import { buildInstructions } from '../utils/routeFormatting'
import { translate } from '../utils/i18n'

const AppContext = createContext(null)

const loadJson = async (path) => {
  const response = await fetch(path)
  if (!response.ok) {
    throw new Error(`Failed to load ${path}`)
  }
  return response.json()
}

export const AppProvider = ({ children }) => {
  const [language, setLanguage] = useState('ru')
  const [selectedFloor, setSelectedFloor] = useState(null)
  const [startPoint, setStartPoint] = useState(null)
  const [endPoint, setEndPoint] = useState(null)
  const [selectedCompetency, setSelectedCompetency] = useState(null)
  const [route, setRoute] = useState(null)
  const [instructions, setInstructions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [data, setData] = useState({
    config: null,
    building: null,
    floors: [],
    floorMap: {},
    points: [],
    graph: null
  })

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true)
        setError(null)
        
        const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api'
        
        console.log('📡 Загрузка данных из БД через API:', API_BASE_URL)
        
        // Загружаем данные из БД через API
        const [configRes, buildingRes, pointsRes, graphRes] = await Promise.all([
          fetch(`${API_BASE_URL}/config`).then(r => {
            if (!r.ok) throw new Error(`Config: ${r.status}`)
            return r.json()
          }),
          fetch(`${API_BASE_URL}/building`).then(r => {
            if (!r.ok) throw new Error(`Building: ${r.status}`)
            return r.json()
          }),
          fetch(`${API_BASE_URL}/points`).then(r => {
            if (!r.ok) throw new Error(`Points: ${r.status}`)
            return r.json()
          }),
          fetch(`${API_BASE_URL}/graph`).then(r => {
            if (!r.ok) throw new Error(`Graph: ${r.status}`)
            return r.json()
          })
        ])
        
        console.log('✅ Данные загружены из БД:', {
          points: pointsRes.length,
          nodes: graphRes.nodes?.length,
          edges: graphRes.edges?.length
        })

        // Формируем конфигурацию
        const config = {
          appName: configRes.appName || 'Навигация',
          defaultLanguage: configRes.defaultLanguage || 'ru',
          languages: configRes.languages || ['ru', 'en']
        }

        // Загружаем данные этажей
        const floorPayloads = await Promise.all(
          buildingRes.floorOrder.map((floorId) => 
            fetch(`${API_BASE_URL}/floors/${floorId}`).then(r => r.json())
          )
        )

        const mapById = floorPayloads.reduce((acc, curr) => {
          acc[curr.id] = curr
          return acc
        }, {})

        setData({
          config,
          building: buildingRes,
          floors: floorPayloads,
          floorMap: mapById,
          points: pointsRes,
          graph: graphRes
        })
        setLanguage(config.defaultLanguage ?? 'ru')
        setSelectedFloor(buildingRes.floorOrder[0])
        
        // Устанавливаем точку по умолчанию (Точка A)
        const defaultStartPoint = pointsRes.find((poi) => poi.tags?.includes('default-start'))
        if (defaultStartPoint) {
          setStartPoint(defaultStartPoint)
        }
      } catch (err) {
        console.error('❌ Ошибка загрузки данных из БД:', err)
        console.warn('⚠️ Используется fallback на JSON файлы')
        // Fallback на JSON файлы если API недоступен
        try {
          const [config, building, points, graph] = await Promise.all([
            loadJson('/data/config.json'),
            loadJson('/data/building.json'),
            loadJson('/data/pointsOfInterest.json'),
            loadJson('/data/navigation_graph.json')
          ])

          const floorPayloads = await Promise.all(
            building.floorOrder.map((floorId) => loadJson(`/data/floors/floor_${floorId}.json`))
          )

          const mapById = floorPayloads.reduce((acc, curr) => {
            acc[curr.id] = curr
            return acc
          }, {})

          setData({
            config,
            building,
            floors: floorPayloads,
            floorMap: mapById,
            points,
            graph
          })
          setLanguage(config?.defaultLanguage ?? 'ru')
          setSelectedFloor(building.floorOrder[0])
          
          const defaultStartPoint = points.find((poi) => poi.tags?.includes('default-start'))
          if (defaultStartPoint) {
            setStartPoint(defaultStartPoint)
          }
        } catch (fallbackErr) {
          setError(fallbackErr.message ?? 'Unable to load configuration')
        }
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [])

  const nodeById = useMemo(() => {
    if (!data.graph?.nodes) {
      return new Map()
    }
    return new Map(data.graph.nodes.map((node) => [node.id, node]))
  }, [data.graph])

  const environmentByFloor = useMemo(() => {
    return data.floors.reduce(
      (acc, floor) => {
        acc.walls[floor.id] = floor.walls ?? []
        acc.doorways[floor.id] = floor.doorways ?? []
        return acc
      },
      { walls: {}, doorways: {} }
    )
  }, [data.floors])

  // Функция логирования маршрута в БД
  const logRouteToDatabase = useCallback(async (fromPoint, toPoint) => {
    try {
      if (!fromPoint || !toPoint || !data.points) {
        console.log('⚠️ Логирование пропущено: нет данных о точках', { fromPoint, toPoint, hasPoints: !!data.points })
        return
      }
      
      const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api'
      
      console.log('🔍 Поиск точек для логирования:', {
        fromNodeId: fromPoint.nodeId,
        toNodeId: toPoint.nodeId,
        fromId: fromPoint.id,
        toId: toPoint.id
      })
      
      // Находим реальные ID точек в БД по nodeId
      const fromPointData = data.points.find(p => p.nodeId === fromPoint.nodeId || p.id === fromPoint.id)
      const toPointData = data.points.find(p => p.nodeId === toPoint.nodeId || p.id === toPoint.id)
      
      if (!fromPointData || !toPointData) {
        console.log('⚠️ Логирование пропущено: точки не найдены в данных', {
          fromNodeId: fromPoint.nodeId,
          toNodeId: toPoint.nodeId,
          fromId: fromPoint.id,
          toId: toPoint.id,
          availablePoints: data.points.map(p => ({ id: p.id, nodeId: p.nodeId }))
        })
        return
      }
      
      // Извлекаем числовой ID из формата "poi_10" или используем напрямую
      let fromDbId = fromPointData.id
      let toDbId = toPointData.id
      
      if (fromDbId?.startsWith('poi_')) {
        fromDbId = fromDbId.replace('poi_', '')
      }
      if (toDbId?.startsWith('poi_')) {
        toDbId = toDbId.replace('poi_', '')
      }
      
      const fromDbIdNum = parseInt(fromDbId)
      const toDbIdNum = parseInt(toDbId)
      
      if (isNaN(fromDbIdNum) || isNaN(toDbIdNum)) {
        console.log('⚠️ Логирование пропущено: не удалось получить числовые ID точек', {
          fromDbId,
          toDbId,
          fromPointData,
          toPointData
        })
        return
      }
      
      console.log('📝 Отправка лога маршрута:', fromDbIdNum, '→', toDbIdNum)
      
      const response = await fetch(`${API_BASE_URL}/routes/log`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from_point_id: fromDbIdNum,
          to_point_id: toDbIdNum,
          session_id: `session_${Date.now()}`
        })
      })
      
      if (response.ok) {
        const result = await response.json()
        console.log('✅ Маршрут залогирован:', fromDbIdNum, '→', toDbIdNum, result)
      } else {
        const errorText = await response.text()
        console.error('❌ Ошибка логирования маршрута:', response.status, errorText)
      }
    } catch (error) {
      console.error('❌ Ошибка логирования маршрута:', error)
      // Не показываем ошибку пользователю, это фоновый процесс
    }
  }, [data.points])

  const buildRoute = useCallback(() => {
    if (!startPoint?.nodeId || !endPoint?.nodeId || !data.graph) {
      return
    }

    const result = runAStar(data.graph, startPoint.nodeId, endPoint.nodeId, environmentByFloor)
    if (!result) {
      setRoute(null)
      setInstructions([
        translate(language, 'routeNotFound')
      ])
      return
    }

    const orderedNodes = result.nodeIds
      .map((nodeId) => nodeById.get(nodeId))
      .filter(Boolean)

    const perFloor = orderedNodes.reduce((acc, node) => {
      if (!acc[node.floorId]) {
        acc[node.floorId] = []
      }
      acc[node.floorId].push(node)
      return acc
    }, {})

    setRoute({
      ...result,
      nodes: orderedNodes,
      perFloor
    })

    const firstFloor = orderedNodes[0]?.floorId
    if (firstFloor) {
      setSelectedFloor(firstFloor)
    }

    setInstructions(buildInstructions(orderedNodes, data.floorMap, language))
    
    // Логируем маршрут в БД
    logRouteToDatabase(startPoint, endPoint)
  }, [data.graph, data.floorMap, endPoint, language, nodeById, startPoint, environmentByFloor, logRouteToDatabase])

  useEffect(() => {
    if (route?.nodes?.length) {
      setInstructions(buildInstructions(route.nodes, data.floorMap, language))
    }
  }, [language, route, data.floorMap])

  const clearRoute = useCallback(() => {
    setRoute(null)
    setInstructions([])
  }, [])

  const value = {
    language,
    setLanguage,
    selectedFloor,
    setSelectedFloor,
    startPoint,
    setStartPoint,
    endPoint,
    setEndPoint,
    selectedCompetency,
    setSelectedCompetency,
    route,
    clearRoute,
    buildRoute,
    instructions,
    data,
    loading,
    error,
    points: data.points
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export const useAppContext = () => {
  const context = useContext(AppContext)
  if (!context) {
    throw new Error('useAppContext must be used within AppProvider')
  }
  return context
}

