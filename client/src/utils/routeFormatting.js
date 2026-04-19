import { translate } from './i18n.js'

export const toLeafletPoint = (node) => [node.y, node.x]

const directionKey = (dx, dy) => {
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI
  const normalized = (angle + 360) % 360
  if (normalized >= 337.5 || normalized < 22.5) return 'e'
  if (normalized >= 22.5 && normalized < 67.5) return 'ne'
  if (normalized >= 67.5 && normalized < 112.5) return 'n'
  if (normalized >= 112.5 && normalized < 157.5) return 'nw'
  if (normalized >= 157.5 && normalized < 202.5) return 'w'
  if (normalized >= 202.5 && normalized < 247.5) return 'sw'
  if (normalized >= 247.5 && normalized < 292.5) return 's'
  return 'se'
}

export const buildInstructions = (nodes, floorMap, language) => {
  if (!nodes?.length) {
    return []
  }

  const steps = []
  for (let i = 0; i < nodes.length - 1; i += 1) {
    const current = nodes[i]
    const next = nodes[i + 1]
    if (!current || !next) {
      continue
    }

    if (current.floorId !== next.floorId) {
      const floorName =
        floorMap[next.floorId]?.name?.[language] ??
        floorMap[next.floorId]?.name?.ru ??
        `Floor ${next.floorId}`
      steps.push(
        translate(language, 'instructionFloor', {
          floor: floorName
        })
      )
      continue
    }

    const dx = next.x - current.x
    const dy = current.y - next.y
    const distance = Math.round(Math.hypot(dx, dy))
    const direction = translate(language, `direction_${directionKey(dx, dy)}`)
    steps.push(
      translate(language, 'instructionMove', {
        direction,
        distance
      })
    )
  }

  const destination = nodes.at(-1)
  if (destination) {
    steps.push(
      translate(language, 'instructionArrive', {
        destination: destination.name?.[language] ?? destination.id
      })
    )
  }

  return steps
}

