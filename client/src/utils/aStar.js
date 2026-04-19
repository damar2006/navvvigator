const buildAdjacency = (graph) => {
  return graph.edges.reduce((acc, edge) => {
    if (!acc[edge.from]) {
      acc[edge.from] = []
    }
    acc[edge.from].push({ id: edge.to, weight: edge.weight })
    return acc
  }, {})
}

const reconstructPath = (cameFrom, current) => {
  const totalPath = [current]
  let cursor = current
  while (cameFrom[cursor]) {
    cursor = cameFrom[cursor]
    totalPath.unshift(cursor)
  }
  return totalPath
}

const orientation = (p, q, r) => {
  const val = (q.y - p.y) * (r.x - q.x) - (q.x - p.x) * (r.y - q.y)
  if (val === 0) return 0
  return val > 0 ? 1 : 2
}

const onSegment = (p, q, r) => {
  return (
    q.x <= Math.max(p.x, r.x) &&
    q.x >= Math.min(p.x, r.x) &&
    q.y <= Math.max(p.y, r.y) &&
    q.y >= Math.min(p.y, r.y)
  )
}

const segmentsIntersect = (p1, p2, p3, p4) => {
  const o1 = orientation(p1, p2, p3)
  const o2 = orientation(p1, p2, p4)
  const o3 = orientation(p3, p4, p1)
  const o4 = orientation(p3, p4, p2)

  if (o1 !== o2 && o3 !== o4) {
    return true
  }

  if (o1 === 0 && onSegment(p1, p3, p2)) return true
  if (o2 === 0 && onSegment(p1, p4, p2)) return true
  if (o3 === 0 && onSegment(p3, p1, p4)) return true
  if (o4 === 0 && onSegment(p3, p2, p4)) return true

  return false
}

const samePoint = (p, q, tolerance = 10) => Math.hypot(p.x - q.x, p.y - q.y) <= tolerance

const segmentIntersectionPoint = (p1, p2, p3, p4) => {
  const denominator = (p1.x - p2.x) * (p3.y - p4.y) - (p1.y - p2.y) * (p3.x - p4.x)
  if (denominator === 0) {
    return null
  }
  const x =
    ((p1.x * p2.y - p1.y * p2.x) * (p3.x - p4.x) -
      (p1.x - p2.x) * (p3.x * p4.y - p3.y * p4.x)) /
    denominator
  const y =
    ((p1.x * p2.y - p1.y * p2.x) * (p3.y - p4.y) -
      (p1.y - p2.y) * (p3.x * p4.y - p3.y * p4.x)) /
    denominator
  if (
    x < Math.min(p1.x, p2.x) - 0.01 ||
    x > Math.max(p1.x, p2.x) + 0.01 ||
    x < Math.min(p3.x, p4.x) - 0.01 ||
    x > Math.max(p3.x, p4.x) + 0.01
  ) {
    return null
  }
  if (
    y < Math.min(p1.y, p2.y) - 0.01 ||
    y > Math.max(p1.y, p2.y) + 0.01 ||
    y < Math.min(p3.y, p4.y) - 0.01 ||
    y > Math.max(p3.y, p4.y) + 0.01
  ) {
    return null
  }
  return { x, y }
}

const crossesWall = (nodeA, nodeB, wallsByFloor, doorwaysByFloor) => {
  if (nodeA.floorId !== nodeB.floorId) {
    return false
  }
  const walls = wallsByFloor[nodeA.floorId] ?? []
  const doorways = doorwaysByFloor[nodeA.floorId] ?? []
  return walls.some((wall) =>
    segmentBlockedByWall(nodeA, nodeB, wall, doorways)
  )
}

const segmentBlockedByWall = (nodeA, nodeB, wall, doorways) => {
  const start = wall.from ?? wall.start
  const end = wall.to ?? wall.end
  if (!start || !end) {
    return false
  }
  
  // Если узел находится на конце стены, это не блокировка
  if (
    samePoint(nodeA, start, 15) ||
    samePoint(nodeA, end, 15) ||
    samePoint(nodeB, start, 15) ||
    samePoint(nodeB, end, 15)
  ) {
    return false
  }
  
  // Проверяем, пересекаются ли сегменты
  if (!segmentsIntersect(nodeA, nodeB, start, end)) {
    return false
  }

  // Находим точку пересечения
  const intersection = segmentIntersectionPoint(nodeA, nodeB, start, end)
  if (!intersection) {
    // Если нет точки пересечения, но segmentsIntersect вернул true, 
    // значит сегменты коллинеарны - это блокировка
    return true
  }

  // Проверяем, находится ли точка пересечения в дверном проёме
  // Увеличиваем радиус проверки для большей надёжности
  const isDoorway = doorways.some((door) => {
    const radius = (door.radius ?? 35) + 10 // Добавляем запас
    const dist = Math.hypot((door.x ?? 0) - intersection.x, (door.y ?? 0) - intersection.y)
    return dist <= radius
  })
  
  // Если точка пересечения в дверном проёме, стена не блокирует
  if (isDoorway) {
    return false
  }

  // Иначе стена блокирует путь
  return true
}

export const runAStar = (
  graph,
  startId,
  goalId,
  { walls: wallsByFloor = {}, doorways: doorwaysByFloor = {} } = {}
) => {
  if (!graph?.nodes?.length) {
    return null
  }

  if (startId === goalId) {
    return {
      nodeIds: [startId],
      totalDistance: 0
    }
  }

  const nodes = new Map(graph.nodes.map((node) => [node.id, node]))
  const adjacency = buildAdjacency(graph)

  const heuristic = (nodeA, nodeB) => {
    if (!nodeA || !nodeB) return Infinity
    const dx = nodeA.x - nodeB.x
    const dy = nodeA.y - nodeB.y
    const floorPenalty = nodeA.floorId === nodeB.floorId ? 0 : 100
    return Math.hypot(dx, dy) + floorPenalty
  }

  const openSet = new Set([startId])
  const cameFrom = {}

  const gScore = new Map(graph.nodes.map((node) => [node.id, Infinity]))
  gScore.set(startId, 0)

  const fScore = new Map(graph.nodes.map((node) => [node.id, Infinity]))
  fScore.set(startId, heuristic(nodes.get(startId), nodes.get(goalId)))

  while (openSet.size) {
    let current = null
    let lowestScore = Infinity
    openSet.forEach((nodeId) => {
      const score = fScore.get(nodeId) ?? Infinity
      if (score < lowestScore) {
        lowestScore = score
        current = nodeId
      }
    })

    if (current === goalId) {
      return {
        nodeIds: reconstructPath(cameFrom, current),
        totalDistance: gScore.get(current) ?? 0
      }
    }

    openSet.delete(current)

    const neighbors = adjacency[current] ?? []
    const currentNode = nodes.get(current)
    neighbors.forEach((neighbor) => {
      const neighborNode = nodes.get(neighbor.id)
      if (!neighborNode) {
        return
      }
      if (
        currentNode &&
        crossesWall(currentNode, neighborNode, wallsByFloor, doorwaysByFloor)
      ) {
        // Блокируем ребро, которое пересекает стену
        return
      }
      const tentativeScore = (gScore.get(current) ?? Infinity) + neighbor.weight
      if (tentativeScore < (gScore.get(neighbor.id) ?? Infinity)) {
        cameFrom[neighbor.id] = current
        gScore.set(neighbor.id, tentativeScore)
        fScore.set(
          neighbor.id,
          tentativeScore + heuristic(nodes.get(neighbor.id), nodes.get(goalId))
        )
        openSet.add(neighbor.id)
      }
    })
  }

  return null
}

