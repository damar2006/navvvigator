const MapEditorToolbar = ({
  mode,
  setMode,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  showGrid,
  setShowGrid,
  snapToGrid,
  setSnapToGrid,
  gridSize,
  setGridSize
}) => {
  const tools = [
    { id: 'select', label: 'Выбор' },
    { id: 'point', label: 'Точка' },
    { id: 'wall', label: 'Стена' },
    { id: 'doorway', label: 'Проем' },
    { id: 'graph-node', label: 'Узел' },
    { id: 'graph-edge', label: 'Ребро' }
  ]

  return (
    <div className="map-editor-toolbar">
      <button type="button" className="map-editor-tool" onClick={onUndo} disabled={!canUndo}>
        Назад
      </button>
      <button type="button" className="map-editor-tool" onClick={onRedo} disabled={!canRedo}>
        Вперед
      </button>
      {tools.map((tool) => (
        <button
          key={tool.id}
          type="button"
          className={mode === tool.id ? 'map-editor-tool active' : 'map-editor-tool'}
          onClick={() => setMode(tool.id)}
        >
          {tool.label}
        </button>
      ))}
      <label className="map-editor-toggle">
        <input type="checkbox" checked={showGrid} onChange={(e) => setShowGrid(e.target.checked)} />
        Сетка
      </label>
      <label className="map-editor-toggle">
        <input type="checkbox" checked={snapToGrid} onChange={(e) => setSnapToGrid(e.target.checked)} />
        Привязка
      </label>
      <select value={gridSize} onChange={(e) => setGridSize(Number.parseInt(e.target.value, 10))} className="map-editor-grid-size">
        <option value={20}>Сетка 20</option>
        <option value={25}>Сетка 25</option>
        <option value={40}>Сетка 40</option>
        <option value={50}>Сетка 50</option>
      </select>
    </div>
  )
}

export default MapEditorToolbar
