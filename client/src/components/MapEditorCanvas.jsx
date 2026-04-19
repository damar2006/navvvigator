import { useState } from 'react'

const MapEditorCanvas = ({
  floor,
  mode,
  points,
  walls,
  doorways,
  nodes,
  edges,
  onAddByClick,
  showGrid,
  gridSize,
  snapToGrid
}) => {
  const [pendingStart, setPendingStart] = useState(null)
  const [pendingEdgeNode, setPendingEdgeNode] = useState(null)

  if (!floor) {
    return <div className="map-editor-empty">Выберите этаж для редактирования</div>
  }

  const toCanvasCoords = (event) => {
    const rect = event.currentTarget.getBoundingClientRect()
    let x = Math.round(((event.clientX - rect.left) / rect.width) * floor.width)
    let y = Math.round(((event.clientY - rect.top) / rect.height) * floor.height)
    if (snapToGrid) {
      x = Math.round(x / gridSize) * gridSize
      y = Math.round(y / gridSize) * gridSize
    }
    return { x, y }
  }

  const findNearestNode = ({ x, y }) => {
    if (!nodes.length) return null
    const sorted = [...nodes].sort((a, b) => {
      const da = Math.hypot(a.x - x, a.y - y)
      const db = Math.hypot(b.x - x, b.y - y)
      return da - db
    })
    return sorted[0]
  }

  const handleClick = (event) => {
    const coords = toCanvasCoords(event)
    if (mode === 'point' || mode === 'doorway' || mode === 'graph-node') {
      onAddByClick(mode, coords)
      return
    }
    if (mode === 'wall') {
      if (!pendingStart) {
        setPendingStart(coords)
        return
      }
      onAddByClick(mode, { from: pendingStart, to: coords })
      setPendingStart(null)
      return
    }
    if (mode === 'graph-edge') {
      const nearestNode = findNearestNode(coords)
      if (!nearestNode) return
      if (!pendingEdgeNode) {
        setPendingEdgeNode(nearestNode)
        return
      }
      if (pendingEdgeNode.id !== nearestNode.id) {
        onAddByClick(mode, { from: pendingEdgeNode.id, to: nearestNode.id })
      }
      setPendingEdgeNode(null)
    }
  }

  const nodeById = new Map(nodes.map((node) => [node.id, node]))
  const gridLines = []
  if (showGrid && floor.width && floor.height && gridSize > 0) {
    for (let x = gridSize; x < floor.width; x += gridSize) {
      gridLines.push(<line key={`gx-${x}`} x1={x} y1={0} x2={x} y2={floor.height} className="editor-grid-line" />)
    }
    for (let y = gridSize; y < floor.height; y += gridSize) {
      gridLines.push(<line key={`gy-${y}`} x1={0} y1={y} x2={floor.width} y2={y} className="editor-grid-line" />)
    }
  }

  return (
    <div className="map-editor-canvas-wrap">
      <div className="map-editor-hint">
        Режим: <strong>{mode}</strong> · Ctrl+Z назад · Ctrl+Y вперед
      </div>
      <div className="map-editor-canvas" onClick={handleClick}>
        {floor.map_path ? (
          <img src={floor.map_path} alt={`Карта этажа ${floor.floor_number}`} />
        ) : (
          <div className="map-editor-no-map">Для этого этажа пока не загружена карта</div>
        )}
        <svg viewBox={`0 0 ${floor.width} ${floor.height}`} preserveAspectRatio="none">
          {gridLines}
          {walls.map((wall) => (
            <line
              key={`wall-${wall.id}`}
              x1={wall.from_x}
              y1={wall.from_y}
              x2={wall.to_x}
              y2={wall.to_y}
              className="editor-wall"
            />
          ))}
          {edges.map((edge) => {
            const from = nodeById.get(edge.from)
            const to = nodeById.get(edge.to)
            if (!from || !to) return null
            return (
              <line
                key={`edge-${edge.id}`}
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                className="editor-edge"
              />
            )
          })}
          {doorways.map((doorway) => (
            <circle key={`door-${doorway.id}`} cx={doorway.x} cy={doorway.y} r={doorway.radius / 4} className="editor-doorway" />
          ))}
          {nodes.map((node) => (
            <circle key={`node-${node.id}`} cx={node.x} cy={node.y} r="7" className="editor-node" />
          ))}
          {points.map((point) => (
            <g key={`point-${point.id}`}>
              <circle cx={point.x} cy={point.y} r="8" className="editor-point" />
              <text x={point.x + 10} y={point.y - 8} className="editor-point-label">
                {point.name_ru}
              </text>
            </g>
          ))}
          {pendingStart && mode === 'wall' && (
            <circle cx={pendingStart.x} cy={pendingStart.y} r="8" className="editor-pending" />
          )}
          {pendingEdgeNode && mode === 'graph-edge' && (
            <circle cx={pendingEdgeNode.x} cy={pendingEdgeNode.y} r="9" className="editor-pending" />
          )}
        </svg>
      </div>
    </div>
  )
}

export default MapEditorCanvas
