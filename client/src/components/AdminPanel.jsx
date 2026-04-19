import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import './AdminPanel.css'
import brandLogo from '../assets/brand-logo.png'
import MapEditorToolbar from './MapEditorToolbar.jsx'
import MapEditorSidebar from './MapEditorSidebar.jsx'
import MapEditorCanvas from './MapEditorCanvas.jsx'

const AdminPanel = () => {
  const { signOut, isAuthenticated } = useAuth()
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState('users')
  const [data, setData] = useState({
    users: [],
    buildings: [],
    floors: [],
    points: [],
    events: [],
    logs: []
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [eventModalOpen, setEventModalOpen] = useState(false)
  const [editingEvent, setEditingEvent] = useState(null)
  const [points, setPoints] = useState([])
  const [eventForm, setEventForm] = useState({
    name: '',
    description: '',
    location_point_id: '',
    start_datetime: '',
    duration_minutes: '',
    organizer: '',
    category: ''
  })
  const [editorMode, setEditorMode] = useState('select')
  const [mapEditorData, setMapEditorData] = useState({
    floors: [],
    points: [],
    walls: [],
    doorways: [],
    nodes: [],
    edges: []
  })
  const [selectedEditorFloorId, setSelectedEditorFloorId] = useState(null)
  const [selectedEditorBuildingId, setSelectedEditorBuildingId] = useState(null)
  const [floorForm, setFloorForm] = useState({
    building_id: '',
    floor_number: '',
    name_ru: '',
    width: '2000',
    height: '1400'
  })
  const [pointForm, setPointForm] = useState({
    name_ru: '',
    type_code: 'room',
    node_id: ''
  })
  const [undoStack, setUndoStack] = useState([])
  const [redoStack, setRedoStack] = useState([])
  const [showGrid, setShowGrid] = useState(true)
  const [snapToGrid, setSnapToGrid] = useState(true)
  const [gridSize, setGridSize] = useState(25)

  const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api'

  const loadData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      // Проверяем доступность API
      const healthCheck = await fetch(`${API_BASE_URL.replace('/api', '')}/api/health`).catch(() => null)
      if (!healthCheck || !healthCheck.ok) {
        throw new Error('Backend сервер не запущен. Запустите: cd server && npm start')
      }
      
      // Загружаем данные из реальной БД через API
      const [usersRes, buildingsRes, floorsRes, pointsRes, eventsRes, logsRes] = await Promise.all([
        fetch(`${API_BASE_URL}/admin/users`).then(res => {
          if (!res.ok) throw new Error(`Ошибка загрузки пользователей: ${res.status}`)
          return res.json()
        }),
        fetch(`${API_BASE_URL}/admin/buildings`).then(res => {
          if (!res.ok) throw new Error(`Ошибка загрузки зданий: ${res.status}`)
          return res.json()
        }),
        fetch(`${API_BASE_URL}/admin/floors`).then(res => {
          if (!res.ok) throw new Error(`Ошибка загрузки этажей: ${res.status}`)
          return res.json()
        }),
        fetch(`${API_BASE_URL}/admin/points`).then(res => {
          if (!res.ok) throw new Error(`Ошибка загрузки точек: ${res.status}`)
          return res.json()
        }),
        fetch(`${API_BASE_URL}/admin/events`).then(res => {
          if (!res.ok) throw new Error(`Ошибка загрузки мероприятий: ${res.status}`)
          return res.json()
        }),
        fetch(`${API_BASE_URL}/admin/logs?limit=100`).then(res => {
          if (!res.ok) throw new Error(`Ошибка загрузки логов: ${res.status}`)
          return res.json()
        })
      ])

      setData({
        users: usersRes,
        buildings: buildingsRes,
        floors: floorsRes,
        points: pointsRes,
        events: eventsRes,
        logs: logsRes
      })
    } catch (error) {
      console.error('Ошибка загрузки данных:', error)
      console.error('API URL:', API_BASE_URL)
      // Показываем сообщение об ошибке
      setError(`Не удалось загрузить данные: ${error.message}. Убедитесь, что backend сервер запущен на порту 3000.`)
      // В случае ошибки показываем пустые данные
      setData({
        users: [],
        buildings: [],
        floors: [],
        points: [],
        events: [],
        logs: []
      })
    } finally {
      setLoading(false)
    }
  }, [API_BASE_URL])

  const loadMapEditorData = useCallback(async () => {
    try {
      const fetchMapEditorEndpoint = async (path) => {
        const response = await fetch(`${API_BASE_URL}${path}`)
        if (!response.ok) {
          const bodyText = await response.text()
          throw new Error(`MapEditor API ${path}: ${response.status} ${bodyText.slice(0, 120)}`)
        }
        return response.json()
      }

      const [floorsRes, pointsRes, wallsRes, doorwaysRes, nodesRes, edgesRes] = await Promise.all([
        fetchMapEditorEndpoint('/admin/map-editor/floors'),
        fetchMapEditorEndpoint('/admin/map-editor/points'),
        fetchMapEditorEndpoint('/admin/map-editor/walls'),
        fetchMapEditorEndpoint('/admin/map-editor/doorways'),
        fetchMapEditorEndpoint('/admin/map-editor/graph/nodes'),
        fetchMapEditorEndpoint('/admin/map-editor/graph/edges')
      ])
      setMapEditorData({
        floors: floorsRes,
        points: pointsRes,
        walls: wallsRes,
        doorways: doorwaysRes,
        nodes: nodesRes,
        edges: edgesRes
      })
      if (!selectedEditorFloorId && floorsRes.length > 0) {
        setSelectedEditorFloorId(floorsRes[0].id)
        setSelectedEditorBuildingId(floorsRes[0].building_id)
      } else if (selectedEditorFloorId) {
        const current = floorsRes.find((floor) => floor.id === selectedEditorFloorId)
        if (current) {
          setSelectedEditorBuildingId(current.building_id)
        }
      }
    } catch (mapError) {
      console.error('Ошибка загрузки данных редактора карты:', mapError)
      setError(`Ошибка редактора карты: ${mapError.message}. Перезапустите backend.`)
    }
  }, [API_BASE_URL, selectedEditorFloorId])

  const mapEditorRequest = useCallback(async (path, options = {}) => {
    const response = await fetch(`${API_BASE_URL}${path}`, options)
    const text = await response.text()
    let payload = null
    try {
      payload = text ? JSON.parse(text) : null
    } catch (parseError) {
      payload = null
    }
    if (!response.ok) {
      const errorMessage = payload?.error || text || `Ошибка запроса ${path}`
      throw new Error(errorMessage)
    }
    return payload
  }, [API_BASE_URL])

  const pushHistory = useCallback((entry) => {
    setUndoStack((prev) => [...prev, entry])
    setRedoStack([])
  }, [])

  const handleUndo = useCallback(async () => {
    const entry = undoStack[undoStack.length - 1]
    if (!entry) return
    try {
      await entry.undo()
      setUndoStack((prev) => prev.slice(0, -1))
      setRedoStack((prev) => [...prev, entry])
      await loadMapEditorData()
      await loadData()
    } catch (undoError) {
      alert(`Не удалось отменить: ${undoError.message}`)
    }
  }, [undoStack, loadMapEditorData, loadData])

  const handleRedo = useCallback(async () => {
    const entry = redoStack[redoStack.length - 1]
    if (!entry) return
    try {
      await entry.redo()
      setRedoStack((prev) => prev.slice(0, -1))
      setUndoStack((prev) => [...prev, entry])
      await loadMapEditorData()
      await loadData()
    } catch (redoError) {
      alert(`Не удалось повторить: ${redoError.message}`)
    }
  }, [redoStack, loadMapEditorData, loadData])

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/admin/login')
      return
    }
    loadData()
  }, [isAuthenticated, navigate, loadData])

  useEffect(() => {
    if (activeTab === 'map-editor') {
      loadMapEditorData()
    }
  }, [activeTab, loadMapEditorData])

  useEffect(() => {
    if (activeTab !== 'map-editor') return undefined
    const onKeyDown = (event) => {
      if (!event.ctrlKey) return
      if (event.key.toLowerCase() === 'z') {
        event.preventDefault()
        handleUndo()
      } else if (event.key.toLowerCase() === 'y') {
        event.preventDefault()
        handleRedo()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [activeTab, handleUndo, handleRedo])

  const handleLogout = () => {
    signOut()
    navigate('/admin/login')
  }

  const handleClearLogs = async () => {
    if (!confirm('Вы уверены, что хотите очистить все логи навигации?')) {
      return
    }
    
    try {
      const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api'
      const response = await fetch(`${API_BASE_URL}/admin/logs/clear`, {
        method: 'DELETE'
      })
      
      if (response.ok) {
        // Перезагружаем данные
        loadData()
        alert('Логи успешно очищены')
      } else {
        alert('Ошибка при очистке логов')
      }
    } catch (error) {
      console.error('Ошибка очистки логов:', error)
      alert('Ошибка при очистке логов')
    }
  }

  // Загрузка точек интереса для выбора локации
  const loadPoints = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/admin/points`)
      if (response.ok) {
        const pointsData = await response.json()
        setPoints(pointsData)
      }
    } catch (error) {
      console.error('Ошибка загрузки точек:', error)
    }
  }, [API_BASE_URL])

  useEffect(() => {
    if (activeTab === 'events') {
      loadPoints()
    }
  }, [activeTab, loadPoints])

  // Открыть форму редактирования мероприятия
  const handleEditEvent = async (eventId) => {
    try {
      const response = await fetch(`${API_BASE_URL}/admin/events/${eventId}`)
      if (response.ok) {
        const event = await response.json()
        setEditingEvent(event)
        // Форматируем дату для input[type="datetime-local"]
        const dateTime = new Date(event.start_datetime)
        const formattedDate = dateTime.toISOString().slice(0, 16)
        setEventForm({
          name: event.name || '',
          description: event.description || '',
          location_point_id: event.location_point_id || '',
          start_datetime: formattedDate,
          duration_minutes: event.duration_minutes || '',
          organizer: event.organizer || '',
          category: event.category || ''
        })
        setEventModalOpen(true)
      } else {
        alert('Ошибка загрузки мероприятия')
      }
    } catch (error) {
      console.error('Ошибка:', error)
      alert('Ошибка загрузки мероприятия')
    }
  }

  // Открыть форму создания мероприятия
  const handleCreateEvent = () => {
    setEditingEvent(null)
    setEventForm({
      name: '',
      description: '',
      location_point_id: '',
      start_datetime: '',
      duration_minutes: '',
      organizer: '',
      category: ''
    })
    setEventModalOpen(true)
  }

  // Сохранить мероприятие (создание или редактирование)
  const handleSaveEvent = async (e) => {
    e.preventDefault()
    
    try {
      const locationId = parseInt(eventForm.location_point_id, 10)
      if (Number.isNaN(locationId)) {
        alert('Пожалуйста, выберите место проведения')
        return
      }

      if (!eventForm.start_datetime) {
        alert('Укажите дату и время начала мероприятия')
        return
      }

      const payload = {
        ...eventForm,
        location_point_id: locationId,
        start_datetime: eventForm.start_datetime.replace('T', ' '),
        duration_minutes: eventForm.duration_minutes
          ? parseInt(eventForm.duration_minutes, 10)
          : null
      }

      const url = editingEvent 
        ? `${API_BASE_URL}/admin/events/${editingEvent.id}`
        : `${API_BASE_URL}/admin/events`
      
      const method = editingEvent ? 'PUT' : 'POST'
      
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      })
      
      if (response.ok) {
        setEventModalOpen(false)
        loadData()
        alert(editingEvent ? 'Мероприятие успешно обновлено' : 'Мероприятие успешно создано')
      } else {
        const error = await response.json().catch(() => null)
        alert(`Ошибка: ${error?.error || 'Не удалось сохранить мероприятие'}`)
      }
    } catch (error) {
      console.error('Ошибка:', error)
      alert('Ошибка при сохранении мероприятия')
    }
  }

  // Удалить мероприятие
  const handleDeleteEvent = async (eventId, eventName) => {
    if (!confirm(`Вы уверены, что хотите удалить мероприятие "${eventName}"?`)) {
      return
    }
    
    try {
      const response = await fetch(`${API_BASE_URL}/admin/events/${eventId}`, {
        method: 'DELETE'
      })
      
      if (response.ok) {
        loadData()
        alert('Мероприятие успешно удалено')
      } else {
        alert('Ошибка при удалении мероприятия')
      }
    } catch (error) {
      console.error('Ошибка:', error)
      alert('Ошибка при удалении мероприятия')
    }
  }

  const selectedEditorFloor = mapEditorData.floors.find((floor) => floor.id === selectedEditorFloorId) || null
  const filteredEditorFloors = selectedEditorBuildingId
    ? mapEditorData.floors.filter((floor) => floor.building_id === selectedEditorBuildingId)
    : mapEditorData.floors
  const pointsForFloor = mapEditorData.points.filter((point) => point.floor_id === selectedEditorFloorId)
  const wallsForFloor = mapEditorData.walls.filter((wall) => wall.floor_id === selectedEditorFloorId)
  const doorwaysForFloor = mapEditorData.doorways.filter((doorway) => doorway.floor_id === selectedEditorFloorId)
  const nodesForFloor = mapEditorData.nodes.filter((node) => node.floor_id === selectedEditorFloorId)

  const handleCreateFloor = async () => {
    try {
      const requestBody = {
        building_id: Number.parseInt(floorForm.building_id, 10),
        floor_number: Number.parseInt(floorForm.floor_number, 10),
        name_ru: floorForm.name_ru,
        name_en: floorForm.name_ru,
        width: Number.parseInt(floorForm.width, 10),
        height: Number.parseInt(floorForm.height, 10)
      }
      const result = await mapEditorRequest('/admin/map-editor/floors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody)
      })
      pushHistory({
        undo: () => mapEditorRequest(`/admin/map-editor/floors/${result.id}`, { method: 'DELETE' }),
        redo: () => mapEditorRequest('/admin/map-editor/floors', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody)
        })
      })
      setSelectedEditorFloorId(result.id)
      loadMapEditorData()
      loadData()
      alert('Этаж добавлен')
    } catch (createError) {
      console.error('Ошибка добавления этажа', createError)
      alert(`Ошибка добавления этажа: ${createError.message}`)
    }
  }

  const handleSelectEditorBuilding = (buildingId) => {
    setSelectedEditorBuildingId(buildingId)
    if (!buildingId) {
      return
    }
    const firstFloor = mapEditorData.floors.find((floor) => floor.building_id === buildingId)
    if (firstFloor) {
      setSelectedEditorFloorId(firstFloor.id)
      setFloorForm((prev) => ({
        ...prev,
        building_id: String(buildingId),
        floor_number: String(firstFloor.floor_number),
        name_ru: firstFloor.name_ru || '',
        width: String(firstFloor.width || 2000),
        height: String(firstFloor.height || 1400)
      }))
    } else {
      setSelectedEditorFloorId(null)
      setFloorForm((prev) => ({
        ...prev,
        building_id: String(buildingId),
        floor_number: '',
        name_ru: '',
        width: '2000',
        height: '1400'
      }))
    }
  }

  const handleSelectEditorFloor = (floorId) => {
    setSelectedEditorFloorId(floorId)
    const floor = mapEditorData.floors.find((item) => item.id === floorId)
    if (!floor) return
    setSelectedEditorBuildingId(floor.building_id)
    setFloorForm((prev) => ({
      ...prev,
      building_id: String(floor.building_id),
      floor_number: String(floor.floor_number),
      name_ru: floor.name_ru || '',
      width: String(floor.width || 2000),
      height: String(floor.height || 1400)
    }))
  }

  const handleUpdateSelectedFloor = async () => {
    if (!selectedEditorFloorId || !selectedEditorFloor) {
      alert('Сначала выберите этаж')
      return
    }
    try {
      const previousFloor = { ...selectedEditorFloor }
      const updateBody = {
        ...selectedEditorFloor,
        building_id: Number.parseInt(floorForm.building_id || selectedEditorFloor.building_id, 10),
        floor_number: Number.parseInt(floorForm.floor_number || selectedEditorFloor.floor_number, 10),
        name_ru: floorForm.name_ru || selectedEditorFloor.name_ru,
        name_en: floorForm.name_ru || selectedEditorFloor.name_en,
        width: Number.parseInt(floorForm.width || selectedEditorFloor.width, 10),
        height: Number.parseInt(floorForm.height || selectedEditorFloor.height, 10)
      }
      await mapEditorRequest(`/admin/map-editor/floors/${selectedEditorFloorId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updateBody)
      })
      pushHistory({
        undo: () => mapEditorRequest(`/admin/map-editor/floors/${selectedEditorFloorId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(previousFloor)
        }),
        redo: () => mapEditorRequest(`/admin/map-editor/floors/${selectedEditorFloorId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updateBody)
        })
      })
      await loadMapEditorData()
      await loadData()
      alert('Этаж обновлен')
    } catch (updateError) {
      console.error('Ошибка обновления этажа', updateError)
    }
  }

  const handleUploadFloorMap = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    if (!selectedEditorFloorId) {
      alert('Сначала выберите этаж (например СП-4 -> этаж)')
      return
    }
    try {
      const formData = new FormData()
      formData.append('mapImage', file)
      const uploadData = await mapEditorRequest('/admin/map-editor/upload', {
        method: 'POST',
        body: formData
      })
      const floor = mapEditorData.floors.find((item) => item.id === selectedEditorFloorId)
      if (!floor) return
      await mapEditorRequest(`/admin/map-editor/floors/${selectedEditorFloorId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...floor,
          map_path: uploadData.mapPath
        })
      })
      pushHistory({
        undo: () => mapEditorRequest(`/admin/map-editor/floors/${selectedEditorFloorId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...floor, map_path: floor.map_path || '' })
        }),
        redo: () => mapEditorRequest(`/admin/map-editor/floors/${selectedEditorFloorId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...floor, map_path: uploadData.mapPath })
        })
      })
      loadMapEditorData()
      loadData()
      alert('Карта этажа загружена')
    } catch (uploadError) {
      console.error('Ошибка загрузки карты этажа', uploadError)
      alert(`Ошибка загрузки карты: ${uploadError.message}`)
    }
  }

  const handleCreatePoint = async () => {
    if (!selectedEditorFloor) return
    try {
      const requestBody = {
        floor_id: selectedEditorFloor.id,
        name_ru: pointForm.name_ru || 'Новая точка',
        name_en: pointForm.name_ru || 'New point',
        type_code: pointForm.type_code || 'room',
        node_id: pointForm.node_id || `n_${Date.now()}`,
        x: Math.round(selectedEditorFloor.width / 2),
        y: Math.round(selectedEditorFloor.height / 2),
        tags: []
      }
      const payload = await mapEditorRequest('/admin/map-editor/points', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody)
      })
      pushHistory({
        undo: () => mapEditorRequest(`/admin/map-editor/points/${payload.id}`, { method: 'DELETE' }),
        redo: () => mapEditorRequest('/admin/map-editor/points', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody)
        })
      })
      loadMapEditorData()
      loadData()
    } catch (createError) {
      console.error('Ошибка создания точки', createError)
      alert(`Ошибка создания точки: ${createError.message}`)
    }
  }

  const handleAddByClick = async (mode, payload) => {
    if (!selectedEditorFloorId) return
    try {
      if (mode === 'point') {
        const requestBody = {
          floor_id: selectedEditorFloorId,
          type_code: 'room',
          name_ru: `Кабинет ${Date.now().toString().slice(-3)}`,
          name_en: 'Room',
          x: payload.x,
          y: payload.y,
          node_id: `n${Date.now()}`,
          tags: []
        }
        const created = await mapEditorRequest('/admin/map-editor/points', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody)
        })
        pushHistory({
          undo: () => mapEditorRequest(`/admin/map-editor/points/${created.id}`, { method: 'DELETE' }),
          redo: () => mapEditorRequest('/admin/map-editor/points', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(requestBody)
          })
        })
      } else if (mode === 'doorway') {
        const requestBody = {
          floor_id: selectedEditorFloorId,
          x: payload.x,
          y: payload.y,
          radius: 50
        }
        const created = await mapEditorRequest('/admin/map-editor/doorways', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody)
        })
        pushHistory({
          undo: () => mapEditorRequest(`/admin/map-editor/doorways/${created.id}`, { method: 'DELETE' }),
          redo: () => mapEditorRequest('/admin/map-editor/doorways', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(requestBody)
          })
        })
      } else if (mode === 'graph-node') {
        const requestBody = {
          id: `n${Date.now()}`,
          floor_id: selectedEditorFloorId,
          x: payload.x,
          y: payload.y,
          type: 'path'
        }
        const created = await mapEditorRequest('/admin/map-editor/graph/nodes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody)
        })
        pushHistory({
          undo: () => mapEditorRequest(`/admin/map-editor/graph/nodes/${created.id}`, { method: 'DELETE' }),
          redo: () => mapEditorRequest('/admin/map-editor/graph/nodes', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(requestBody)
          })
        })
      } else if (mode === 'wall') {
        const requestBody = {
          floor_id: selectedEditorFloorId,
          from_x: payload.from.x,
          from_y: payload.from.y,
          to_x: payload.to.x,
          to_y: payload.to.y
        }
        const created = await mapEditorRequest('/admin/map-editor/walls', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody)
        })
        pushHistory({
          undo: () => mapEditorRequest(`/admin/map-editor/walls/${created.id}`, { method: 'DELETE' }),
          redo: () => mapEditorRequest('/admin/map-editor/walls', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(requestBody)
          })
        })
      } else if (mode === 'graph-edge') {
        const requestBody = {
          from: payload.from,
          to: payload.to,
          weight: 1
        }
        const created = await mapEditorRequest('/admin/map-editor/graph/edges', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody)
        })
        pushHistory({
          undo: () => mapEditorRequest(`/admin/map-editor/graph/edges/${created.id}`, { method: 'DELETE' }),
          redo: () => mapEditorRequest('/admin/map-editor/graph/edges', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(requestBody)
          })
        })
      }
      await loadMapEditorData()
      await loadData()
    } catch (editorError) {
      console.error('Ошибка интерактивного добавления', editorError)
      alert(`Ошибка действия в редакторе: ${editorError.message}`)
    }
  }

  const tabs = [
    { id: 'users', label: 'Пользователи', icon: '👥' },
    { id: 'buildings', label: 'Здания', icon: '🏢' },
    { id: 'floors', label: 'Этажи', icon: '📐' },
    { id: 'points', label: 'Точки интереса', icon: '📍' },
    { id: 'events', label: 'Мероприятия', icon: '📅' },
    { id: 'logs', label: 'Логи навигации', icon: '📊' },
    { id: 'map-editor', label: 'Редактор карты', icon: '🗺️' }
  ]

  const renderTable = () => {
    if (loading) {
      return <div className="loading">Загрузка данных...</div>
    }

    switch (activeTab) {
      case 'users':
        return (
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Логин</th>
                <th>Имя</th>
                <th>Email</th>
                <th>Роль</th>
              </tr>
            </thead>
            <tbody>
              {data.users.map((user) => (
                <tr key={user.id}>
                  <td>{user.id}</td>
                  <td>{user.login}</td>
                  <td>{user.name || '-'}</td>
                  <td>{user.email || '-'}</td>
                  <td>{user.role_code || user.role_description || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )

      case 'buildings':
        return (
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Название</th>
                <th>Адрес</th>
              </tr>
            </thead>
            <tbody>
              {data.buildings.map((building) => (
                <tr key={building.id}>
                  <td>{building.id}</td>
                  <td>{building.name}</td>
                  <td>{building.address}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )

      case 'floors':
        return (
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Здание</th>
                <th>Номер этажа</th>
                <th>Путь к карте</th>
              </tr>
            </thead>
            <tbody>
              {data.floors.map((floor) => (
                <tr key={floor.id}>
                  <td>{floor.id}</td>
                  <td>{floor.building_name || `ID: ${floor.building_id}`}</td>
                  <td>{floor.floor_number}</td>
                  <td>{floor.map_path || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )

      case 'points':
        return (
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Этаж</th>
                <th>Тип</th>
                <th>Название</th>
                <th>X</th>
                <th>Y</th>
                <th>Доступна</th>
              </tr>
            </thead>
            <tbody>
              {data.points.map((point) => (
                <tr key={point.id}>
                  <td>{point.id}</td>
                  <td>{point.floor_number || `ID: ${point.floor_id}`}</td>
                  <td>{point.type_name || point.type_code}</td>
                  <td>{point.name}</td>
                  <td>{point.x}</td>
                  <td>{point.y}</td>
                  <td>{point.is_accessible ? '✓' : '✗'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )

      case 'events':
        return (
          <div>
            <div className="table-toolbar table-toolbar--right">
              <button
                onClick={handleCreateEvent}
                className="action-button action-button--primary"
              >
                ➕ Создать мероприятие
              </button>
            </div>
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Название</th>
                  <th>Описание</th>
                  <th>Место</th>
                  <th>Этаж</th>
                  <th>Начало</th>
                  <th>Длительность (мин)</th>
                  <th>Организатор</th>
                  <th>Действия</th>
                </tr>
              </thead>
              <tbody>
                {data.events.map((event) => (
                  <tr key={event.id}>
                    <td>{event.id}</td>
                    <td>{event.name}</td>
                    <td>{event.description || '-'}</td>
                    <td>{event.location_name}</td>
                    <td>{event.floor_number || '-'}</td>
                    <td>{new Date(event.start_datetime).toLocaleString('ru-RU')}</td>
                    <td>{event.duration_minutes || '-'}</td>
                    <td>{event.organizer || '-'}</td>
                    <td>
                      <button
                        onClick={() => handleEditEvent(event.id)}
                        className="action-button action-button--edit"
                      >
                        ✏️ Редактировать
                      </button>
                      <button
                        onClick={() => handleDeleteEvent(event.id, event.name)}
                        className="action-button action-button--danger"
                      >
                        🗑️ Удалить
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )

      case 'logs':
        return (
          <div>
            <div className="table-toolbar table-toolbar--between">
              <div>
                <strong>Всего записей: {data.logs.length}</strong>
              </div>
              {data.logs.length > 0 && (
                <button
                  onClick={handleClearLogs}
                  className="action-button action-button--danger"
                >
                  Очистить логи
                </button>
              )}
            </div>
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Пользователь</th>
                  <th>Откуда</th>
                  <th>Куда</th>
                  <th>Время запроса</th>
                  <th>Сессия</th>
                </tr>
              </thead>
              <tbody>
                {data.logs.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="empty-state-cell">
                      Логи навигации отсутствуют
                    </td>
                  </tr>
                ) : (
                  data.logs.map((log) => (
                    <tr key={log.id}>
                      <td>{log.id}</td>
                      <td>{log.user_name || log.user_login || 'Гость'}</td>
                      <td>{log.from_point}</td>
                      <td>{log.to_point}</td>
                      <td>{new Date(log.request_time).toLocaleString('ru-RU')}</td>
                      <td>{log.session_id || '-'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )

      case 'map-editor':
        return (
          <div className="map-editor-layout">
            <MapEditorSidebar
              floors={filteredEditorFloors}
              buildings={data.buildings}
              selectedBuildingId={selectedEditorBuildingId}
              onSelectBuilding={handleSelectEditorBuilding}
              selectedFloorId={selectedEditorFloorId}
              onSelectFloor={handleSelectEditorFloor}
              selectedFloor={selectedEditorFloor}
              floorForm={floorForm}
              setFloorForm={setFloorForm}
              onCreateFloor={handleCreateFloor}
              onUpdateSelectedFloor={handleUpdateSelectedFloor}
              onUploadFloorMap={handleUploadFloorMap}
              pointForm={pointForm}
              setPointForm={setPointForm}
              onCreatePoint={handleCreatePoint}
            />
            <div className="map-editor-main">
              <MapEditorToolbar
                mode={editorMode}
                setMode={setEditorMode}
                onUndo={handleUndo}
                onRedo={handleRedo}
                canUndo={undoStack.length > 0}
                canRedo={redoStack.length > 0}
                showGrid={showGrid}
                setShowGrid={setShowGrid}
                snapToGrid={snapToGrid}
                setSnapToGrid={setSnapToGrid}
                gridSize={gridSize}
                setGridSize={setGridSize}
              />
              <MapEditorCanvas
                floor={selectedEditorFloor}
                mode={editorMode}
                points={pointsForFloor}
                walls={wallsForFloor}
                doorways={doorwaysForFloor}
                nodes={nodesForFloor}
                edges={mapEditorData.edges}
                onAddByClick={handleAddByClick}
                showGrid={showGrid}
                gridSize={gridSize}
                snapToGrid={snapToGrid}
              />
            </div>
          </div>
        )

      default:
        return <div>Выберите раздел</div>
    }
  }

  return (
    <div className="admin-panel">
      <header className="admin-header">
        <div className="brand-block">
          <img src={brandLogo} alt="Логотип Профессионалы" className="brand-logo" />
          <div>
            <h1>Админ-панель</h1>
            <p className="brand-subtitle">Система управления навигацией</p>
          </div>
        </div>
        <button onClick={handleLogout} className="logout-button">
          Выйти
        </button>
      </header>

      <div className="admin-content">
        <nav className="admin-nav">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              className={`nav-tab ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <span className="tab-icon">{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          ))}
        </nav>

        <main className="admin-main">
          {error && (
            <div className="error-banner">
              {error}
            </div>
          )}
          <div className="table-container">
            {renderTable()}
          </div>
        </main>
      </div>

      {/* Модальное окно для редактирования/создания мероприятия */}
      {eventModalOpen && (
        <div className="modal-overlay" onClick={() => setEventModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{editingEvent ? 'Редактировать мероприятие' : 'Создать мероприятие'}</h2>
              <button 
                className="modal-close"
                onClick={() => setEventModalOpen(false)}
              >
                ×
              </button>
            </div>
            <form onSubmit={handleSaveEvent} className="modal-form">
              <div className="form-group">
                <label>Название *</label>
                <input
                  type="text"
                  value={eventForm.name}
                  onChange={(e) => setEventForm({...eventForm, name: e.target.value})}
                  required
                />
              </div>
              
              <div className="form-group">
                <label>Описание</label>
                <textarea
                  value={eventForm.description}
                  onChange={(e) => setEventForm({...eventForm, description: e.target.value})}
                  rows="3"
                />
              </div>
              
              <div className="form-group">
                <label>Место проведения *</label>
                <select
                  value={eventForm.location_point_id}
                  onChange={(e) => setEventForm({...eventForm, location_point_id: e.target.value})}
                  required
                >
                  <option value="">Выберите место</option>
                  {points.map((point) => (
                    <option key={point.id} value={point.id}>
                      {point.name} (Этаж {point.floor_number})
                    </option>
                  ))}
                </select>
              </div>
              
              <div className="form-group">
                <label>Дата и время начала *</label>
                <input
                  type="datetime-local"
                  value={eventForm.start_datetime}
                  onChange={(e) => setEventForm({...eventForm, start_datetime: e.target.value})}
                  required
                />
              </div>
              
              <div className="form-group">
                <label>Длительность (минуты)</label>
                <input
                  type="number"
                  value={eventForm.duration_minutes}
                  onChange={(e) => setEventForm({...eventForm, duration_minutes: e.target.value})}
                  min="1"
                />
              </div>
              
              <div className="form-group">
                <label>Организатор</label>
                <input
                  type="text"
                  value={eventForm.organizer}
                  onChange={(e) => setEventForm({...eventForm, organizer: e.target.value})}
                />
              </div>
              
              <div className="form-group">
                <label>Категория</label>
                <input
                  type="text"
                  value={eventForm.category}
                  onChange={(e) => setEventForm({...eventForm, category: e.target.value})}
                  placeholder="Например: Конференция, Семинар, Лекция"
                />
              </div>
              
              <div className="form-actions">
                <button type="button" onClick={() => setEventModalOpen(false)} className="action-button action-button--secondary">
                  Отмена
                </button>
                <button type="submit" className="action-button action-button--primary">
                  {editingEvent ? 'Сохранить' : 'Создать'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default AdminPanel

