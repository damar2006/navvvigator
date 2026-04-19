import express from 'express'
import cors from 'cors'
import { getDatabase, initDatabase } from './db.js'
import bcrypt from 'bcrypt'
import multer from 'multer'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const app = express()
const PORT = process.env.PORT || 3000
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const MAPS_DIR = path.join(__dirname, '..', 'client', 'public', 'maps')

if (!fs.existsSync(MAPS_DIR)) {
  fs.mkdirSync(MAPS_DIR, { recursive: true })
}

const uploadStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, MAPS_DIR),
  filename: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase()
    const safeName = file.originalname
      .replace(extension, '')
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 40)
    cb(null, `${safeName}_${Date.now()}${extension}`)
  }
})

const upload = multer({
  storage: uploadStorage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['.png', '.jpg', '.jpeg', '.webp']
    const extension = path.extname(file.originalname).toLowerCase()
    if (!allowed.includes(extension)) {
      cb(new Error('Поддерживаются только изображения: png/jpg/jpeg/webp'))
      return
    }
    cb(null, true)
  }
})

app.use(cors())
app.use(express.json())

// Инициализация БД при запуске
await initDatabase()

const ensureColumn = async (db, tableName, columnName, definition) => {
  const columns = await db.all(`PRAGMA table_info("${tableName}")`)
  const exists = columns.some((column) => column.name === columnName)
  if (!exists) {
    await db.exec(`ALTER TABLE "${tableName}" ADD COLUMN "${columnName}" ${definition}`)
  }
}

const ensureMapEditorSchema = async () => {
  const db = await getDatabase()
  await ensureColumn(db, 'Floor', 'width', 'INTEGER NOT NULL DEFAULT 2000')
  await ensureColumn(db, 'Floor', 'height', 'INTEGER NOT NULL DEFAULT 1400')
  await ensureColumn(db, 'PointOfInterest', 'tags', 'TEXT DEFAULT \'[]\'')
  await ensureColumn(db, 'PointOfInterest', 'is_accessible', 'INTEGER NOT NULL DEFAULT 0')
}

await ensureMapEditorSchema()

const toInt = (value) => {
  const parsed = Number.parseInt(value, 10)
  return Number.isFinite(parsed) ? parsed : null
}

const parseTags = (tags) => {
  if (!tags) return '[]'
  if (Array.isArray(tags)) return JSON.stringify(tags)
  if (typeof tags === 'string') {
    try {
      JSON.parse(tags)
      return tags
    } catch (error) {
      return JSON.stringify([tags])
    }
  }
  return '[]'
}

const ensureFloorBounds = (x, y, floor) => x >= 0 && y >= 0 && x <= floor.width && y <= floor.height

// Проверка подключения к БД
app.get('/api/health', async (req, res) => {
  try {
    const db = await getDatabase()
    const result = await db.get("SELECT datetime('now') as now")
    res.json({ 
      status: 'ok', 
      database: 'connected',
      type: 'SQLite',
      timestamp: result.now
    })
  } catch (error) {
    res.status(500).json({ 
      status: 'error', 
      database: 'disconnected',
      error: error.message 
    })
  }
})

// Upload карты этажа
app.post('/api/admin/map-editor/upload', upload.single('mapImage'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Файл карты не передан' })
  }
  return res.status(201).json({
    mapPath: `/maps/${req.file.filename}`,
    fileName: req.file.filename
  })
})

// CRUD этажей
app.get('/api/admin/map-editor/floors', async (req, res) => {
  try {
    const db = await getDatabase()
    const rows = await db.all(
      `SELECT f.id, f.building_id, b.name as building_name, f.floor_number, f.name_ru, f.name_en, f.map_path,
              COALESCE(f.width, 2000) as width, COALESCE(f.height, 1400) as height
       FROM "Floor" f
       JOIN "Building" b ON b.id = f.building_id
       ORDER BY f.building_id, f.floor_number`
    )
    res.json(rows)
  } catch (error) {
    res.status(500).json({ error: 'Ошибка получения этажей' })
  }
})

app.post('/api/admin/map-editor/floors', async (req, res) => {
  try {
    const { building_id, floor_number, name_ru, name_en, map_path, width, height } = req.body
    const buildingId = toInt(building_id)
    const floorNumber = toInt(floor_number)
    const floorWidth = toInt(width)
    const floorHeight = toInt(height)
    if (!buildingId || floorNumber === null || !floorWidth || !floorHeight) {
      return res.status(400).json({ error: 'Обязательные поля: building_id, floor_number, width, height' })
    }

    const db = await getDatabase()
    const sameFloor = await db.get(
      'SELECT id FROM "Floor" WHERE "building_id" = ? AND "floor_number" = ?',
      [buildingId, floorNumber]
    )
    if (sameFloor) {
      return res.status(400).json({ error: 'Этаж с таким номером уже существует для здания' })
    }

    const result = await db.run(
      `INSERT INTO "Floor" ("building_id", "floor_number", "name_ru", "name_en", "map_path", "width", "height")
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [buildingId, floorNumber, name_ru || `Этаж ${floorNumber}`, name_en || `Floor ${floorNumber}`, map_path || '', floorWidth, floorHeight]
    )
    const created = await db.get('SELECT * FROM "Floor" WHERE id = ?', [result.lastID])
    res.status(201).json(created)
  } catch (error) {
    res.status(500).json({ error: 'Ошибка создания этажа' })
  }
})

app.put('/api/admin/map-editor/floors/:id', async (req, res) => {
  try {
    const floorId = toInt(req.params.id)
    const { building_id, floor_number, name_ru, name_en, map_path, width, height } = req.body
    const db = await getDatabase()
    const floor = await db.get('SELECT * FROM "Floor" WHERE "id" = ?', [floorId])
    if (!floor) return res.status(404).json({ error: 'Этаж не найден' })

    const buildingId = toInt(building_id ?? floor.building_id)
    const floorNumber = toInt(floor_number ?? floor.floor_number)
    const floorWidth = toInt(width ?? floor.width)
    const floorHeight = toInt(height ?? floor.height)
    const duplicate = await db.get(
      'SELECT id FROM "Floor" WHERE "building_id" = ? AND "floor_number" = ? AND "id" != ?',
      [buildingId, floorNumber, floorId]
    )
    if (duplicate) {
      return res.status(400).json({ error: 'Этаж с таким номером уже существует для здания' })
    }

    await db.run(
      `UPDATE "Floor"
       SET "building_id" = ?, "floor_number" = ?, "name_ru" = ?, "name_en" = ?, "map_path" = ?, "width" = ?, "height" = ?
       WHERE "id" = ?`,
      [buildingId, floorNumber, name_ru ?? floor.name_ru, name_en ?? floor.name_en, map_path ?? floor.map_path, floorWidth, floorHeight, floorId]
    )
    const updated = await db.get('SELECT * FROM "Floor" WHERE "id" = ?', [floorId])
    res.json(updated)
  } catch (error) {
    res.status(500).json({ error: 'Ошибка обновления этажа' })
  }
})

app.delete('/api/admin/map-editor/floors/:id', async (req, res) => {
  try {
    const floorId = toInt(req.params.id)
    const db = await getDatabase()
    const floor = await db.get('SELECT id FROM "Floor" WHERE "id" = ?', [floorId])
    if (!floor) return res.status(404).json({ error: 'Этаж не найден' })
    await db.run('DELETE FROM "Floor" WHERE "id" = ?', [floorId])
    res.json({ success: true })
  } catch (error) {
    res.status(500).json({ error: 'Ошибка удаления этажа' })
  }
})

// CRUD точек
app.get('/api/admin/map-editor/points', async (req, res) => {
  try {
    const db = await getDatabase()
    const rows = await db.all(
      `SELECT p.id, p.floor_id, p.type_code, p.name_ru, p.name_en, p.x, p.y, p.node_id, p.tags, p.is_accessible
       FROM "PointOfInterest" p
       ORDER BY p.floor_id, p.id`
    )
    res.json(rows.map((row) => ({ ...row, tags: row.tags ? JSON.parse(row.tags) : [] })))
  } catch (error) {
    res.status(500).json({ error: 'Ошибка получения точек' })
  }
})

app.post('/api/admin/map-editor/points', async (req, res) => {
  try {
    const { floor_id, type_code, name_ru, name_en, x, y, node_id, tags, is_accessible } = req.body
    const floorId = toInt(floor_id)
    const pointX = toInt(x)
    const pointY = toInt(y)
    if (!floorId || !type_code || pointX === null || pointY === null || !node_id) {
      return res.status(400).json({ error: 'Обязательные поля: floor_id, type_code, node_id, x, y' })
    }
    const db = await getDatabase()
    const floor = await db.get('SELECT id, width, height FROM "Floor" WHERE id = ?', [floorId])
    if (!floor) return res.status(404).json({ error: 'Этаж не найден' })
    if (!ensureFloorBounds(pointX, pointY, floor)) {
      return res.status(400).json({ error: 'Координаты точки выходят за границы карты этажа' })
    }
    const existingNode = await db.get('SELECT id FROM "PointOfInterest" WHERE node_id = ?', [node_id])
    if (existingNode) {
      return res.status(400).json({ error: 'Точка с таким node_id уже существует' })
    }
    const result = await db.run(
      `INSERT INTO "PointOfInterest" ("floor_id", "type_code", "name_ru", "name_en", "x", "y", "node_id", "tags", "is_accessible")
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [floorId, type_code, name_ru || 'Новая точка', name_en || 'New point', pointX, pointY, node_id, parseTags(tags), is_accessible ? 1 : 0]
    )
    const created = await db.get('SELECT * FROM "PointOfInterest" WHERE id = ?', [result.lastID])
    res.status(201).json({ ...created, tags: created.tags ? JSON.parse(created.tags) : [] })
  } catch (error) {
    res.status(500).json({ error: 'Ошибка создания точки' })
  }
})

app.put('/api/admin/map-editor/points/:id', async (req, res) => {
  try {
    const pointId = toInt(req.params.id)
    const db = await getDatabase()
    const point = await db.get('SELECT * FROM "PointOfInterest" WHERE id = ?', [pointId])
    if (!point) return res.status(404).json({ error: 'Точка не найдена' })
    const floorId = toInt(req.body.floor_id ?? point.floor_id)
    const pointX = toInt(req.body.x ?? point.x)
    const pointY = toInt(req.body.y ?? point.y)
    const nodeId = req.body.node_id ?? point.node_id
    const floor = await db.get('SELECT id, width, height FROM "Floor" WHERE id = ?', [floorId])
    if (!floor) return res.status(404).json({ error: 'Этаж не найден' })
    if (!ensureFloorBounds(pointX, pointY, floor)) {
      return res.status(400).json({ error: 'Координаты точки выходят за границы карты этажа' })
    }
    const duplicateNode = await db.get('SELECT id FROM "PointOfInterest" WHERE node_id = ? AND id != ?', [nodeId, pointId])
    if (duplicateNode) {
      return res.status(400).json({ error: 'Точка с таким node_id уже существует' })
    }
    await db.run(
      `UPDATE "PointOfInterest"
       SET "floor_id" = ?, "type_code" = ?, "name_ru" = ?, "name_en" = ?, "x" = ?, "y" = ?, "node_id" = ?, "tags" = ?, "is_accessible" = ?
       WHERE "id" = ?`,
      [
        floorId,
        req.body.type_code ?? point.type_code,
        req.body.name_ru ?? point.name_ru,
        req.body.name_en ?? point.name_en,
        pointX,
        pointY,
        nodeId,
        parseTags(req.body.tags ?? point.tags),
        req.body.is_accessible ?? point.is_accessible ? 1 : 0,
        pointId
      ]
    )
    const updated = await db.get('SELECT * FROM "PointOfInterest" WHERE id = ?', [pointId])
    res.json({ ...updated, tags: updated.tags ? JSON.parse(updated.tags) : [] })
  } catch (error) {
    res.status(500).json({ error: 'Ошибка обновления точки' })
  }
})

app.delete('/api/admin/map-editor/points/:id', async (req, res) => {
  try {
    const pointId = toInt(req.params.id)
    const db = await getDatabase()
    const point = await db.get('SELECT id, node_id FROM "PointOfInterest" WHERE id = ?', [pointId])
    if (!point) return res.status(404).json({ error: 'Точка не найдена' })
    const linked = await db.get(
      'SELECT id FROM "GraphNode" WHERE id = ?',
      [point.node_id]
    )
    if (linked) {
      return res.status(400).json({ error: 'Удалите или переназначьте узел графа перед удалением точки' })
    }
    await db.run('DELETE FROM "PointOfInterest" WHERE id = ?', [pointId])
    res.json({ success: true })
  } catch (error) {
    res.status(500).json({ error: 'Ошибка удаления точки' })
  }
})

// CRUD стен
app.get('/api/admin/map-editor/walls', async (req, res) => {
  try {
    const db = await getDatabase()
    const rows = await db.all('SELECT * FROM "Wall" ORDER BY "floor_id", "id"')
    res.json(rows)
  } catch (error) {
    res.status(500).json({ error: 'Ошибка получения стен' })
  }
})

app.post('/api/admin/map-editor/walls', async (req, res) => {
  try {
    const { floor_id, from_x, from_y, to_x, to_y } = req.body
    const floorId = toInt(floor_id)
    const fromX = toInt(from_x)
    const fromY = toInt(from_y)
    const toX = toInt(to_x)
    const toY = toInt(to_y)
    if (!floorId || fromX === null || fromY === null || toX === null || toY === null) {
      return res.status(400).json({ error: 'Некорректные данные стены' })
    }
    const db = await getDatabase()
    const floor = await db.get('SELECT id, width, height FROM "Floor" WHERE id = ?', [floorId])
    if (!floor) return res.status(404).json({ error: 'Этаж не найден' })
    if (!ensureFloorBounds(fromX, fromY, floor) || !ensureFloorBounds(toX, toY, floor)) {
      return res.status(400).json({ error: 'Координаты стены выходят за границы карты' })
    }
    const result = await db.run(
      `INSERT INTO "Wall" ("floor_id", "from_x", "from_y", "to_x", "to_y")
       VALUES (?, ?, ?, ?, ?)`,
      [floorId, fromX, fromY, toX, toY]
    )
    const created = await db.get('SELECT * FROM "Wall" WHERE id = ?', [result.lastID])
    res.status(201).json(created)
  } catch (error) {
    res.status(500).json({ error: 'Ошибка создания стены' })
  }
})

app.put('/api/admin/map-editor/walls/:id', async (req, res) => {
  try {
    const wallId = toInt(req.params.id)
    const db = await getDatabase()
    const wall = await db.get('SELECT * FROM "Wall" WHERE id = ?', [wallId])
    if (!wall) return res.status(404).json({ error: 'Стена не найдена' })
    const floorId = toInt(req.body.floor_id ?? wall.floor_id)
    const fromX = toInt(req.body.from_x ?? wall.from_x)
    const fromY = toInt(req.body.from_y ?? wall.from_y)
    const toX = toInt(req.body.to_x ?? wall.to_x)
    const toY = toInt(req.body.to_y ?? wall.to_y)
    const floor = await db.get('SELECT id, width, height FROM "Floor" WHERE id = ?', [floorId])
    if (!floor) return res.status(404).json({ error: 'Этаж не найден' })
    if (!ensureFloorBounds(fromX, fromY, floor) || !ensureFloorBounds(toX, toY, floor)) {
      return res.status(400).json({ error: 'Координаты стены выходят за границы карты' })
    }
    await db.run(
      `UPDATE "Wall" SET "floor_id" = ?, "from_x" = ?, "from_y" = ?, "to_x" = ?, "to_y" = ? WHERE "id" = ?`,
      [floorId, fromX, fromY, toX, toY, wallId]
    )
    const updated = await db.get('SELECT * FROM "Wall" WHERE id = ?', [wallId])
    res.json(updated)
  } catch (error) {
    res.status(500).json({ error: 'Ошибка обновления стены' })
  }
})

app.delete('/api/admin/map-editor/walls/:id', async (req, res) => {
  try {
    const wallId = toInt(req.params.id)
    const db = await getDatabase()
    await db.run('DELETE FROM "Wall" WHERE id = ?', [wallId])
    res.json({ success: true })
  } catch (error) {
    res.status(500).json({ error: 'Ошибка удаления стены' })
  }
})

// CRUD проемов
app.get('/api/admin/map-editor/doorways', async (req, res) => {
  try {
    const db = await getDatabase()
    const rows = await db.all('SELECT * FROM "Doorway" ORDER BY "floor_id", "id"')
    res.json(rows)
  } catch (error) {
    res.status(500).json({ error: 'Ошибка получения дверных проемов' })
  }
})

app.post('/api/admin/map-editor/doorways', async (req, res) => {
  try {
    const { floor_id, x, y, radius } = req.body
    const floorId = toInt(floor_id)
    const doorwayX = toInt(x)
    const doorwayY = toInt(y)
    const doorwayRadius = toInt(radius) || 50
    if (!floorId || doorwayX === null || doorwayY === null) {
      return res.status(400).json({ error: 'Некорректные данные проема' })
    }
    const db = await getDatabase()
    const floor = await db.get('SELECT id, width, height FROM "Floor" WHERE id = ?', [floorId])
    if (!floor) return res.status(404).json({ error: 'Этаж не найден' })
    if (!ensureFloorBounds(doorwayX, doorwayY, floor)) {
      return res.status(400).json({ error: 'Координаты проема выходят за границы карты' })
    }
    const result = await db.run(
      `INSERT INTO "Doorway" ("floor_id", "x", "y", "radius")
       VALUES (?, ?, ?, ?)`,
      [floorId, doorwayX, doorwayY, doorwayRadius]
    )
    const created = await db.get('SELECT * FROM "Doorway" WHERE id = ?', [result.lastID])
    res.status(201).json(created)
  } catch (error) {
    res.status(500).json({ error: 'Ошибка создания дверного проема' })
  }
})

app.put('/api/admin/map-editor/doorways/:id', async (req, res) => {
  try {
    const doorwayId = toInt(req.params.id)
    const db = await getDatabase()
    const doorway = await db.get('SELECT * FROM "Doorway" WHERE id = ?', [doorwayId])
    if (!doorway) return res.status(404).json({ error: 'Проем не найден' })
    const floorId = toInt(req.body.floor_id ?? doorway.floor_id)
    const doorwayX = toInt(req.body.x ?? doorway.x)
    const doorwayY = toInt(req.body.y ?? doorway.y)
    const doorwayRadius = toInt(req.body.radius ?? doorway.radius) || 50
    const floor = await db.get('SELECT id, width, height FROM "Floor" WHERE id = ?', [floorId])
    if (!floor) return res.status(404).json({ error: 'Этаж не найден' })
    if (!ensureFloorBounds(doorwayX, doorwayY, floor)) {
      return res.status(400).json({ error: 'Координаты проема выходят за границы карты' })
    }
    await db.run(
      `UPDATE "Doorway" SET "floor_id" = ?, "x" = ?, "y" = ?, "radius" = ? WHERE "id" = ?`,
      [floorId, doorwayX, doorwayY, doorwayRadius, doorwayId]
    )
    const updated = await db.get('SELECT * FROM "Doorway" WHERE id = ?', [doorwayId])
    res.json(updated)
  } catch (error) {
    res.status(500).json({ error: 'Ошибка обновления проема' })
  }
})

app.delete('/api/admin/map-editor/doorways/:id', async (req, res) => {
  try {
    const doorwayId = toInt(req.params.id)
    const db = await getDatabase()
    await db.run('DELETE FROM "Doorway" WHERE id = ?', [doorwayId])
    res.json({ success: true })
  } catch (error) {
    res.status(500).json({ error: 'Ошибка удаления проема' })
  }
})

// CRUD графа
app.get('/api/admin/map-editor/graph/nodes', async (req, res) => {
  try {
    const db = await getDatabase()
    const rows = await db.all('SELECT * FROM "GraphNode" ORDER BY "floor_id", "id"')
    res.json(rows)
  } catch (error) {
    res.status(500).json({ error: 'Ошибка получения узлов' })
  }
})

app.post('/api/admin/map-editor/graph/nodes', async (req, res) => {
  try {
    const { id, floor_id, x, y, type, name_ru, name_en } = req.body
    const floorId = toInt(floor_id)
    const nodeX = toInt(x)
    const nodeY = toInt(y)
    if (!id || !floorId || nodeX === null || nodeY === null || !type) {
      return res.status(400).json({ error: 'Некорректные данные узла' })
    }
    const db = await getDatabase()
    const floor = await db.get('SELECT id, width, height FROM "Floor" WHERE id = ?', [floorId])
    if (!floor) return res.status(404).json({ error: 'Этаж не найден' })
    if (!ensureFloorBounds(nodeX, nodeY, floor)) {
      return res.status(400).json({ error: 'Координаты узла выходят за границы карты' })
    }
    const duplicate = await db.get('SELECT id FROM "GraphNode" WHERE id = ?', [id])
    if (duplicate) return res.status(400).json({ error: 'Узел с таким id уже существует' })
    await db.run(
      `INSERT INTO "GraphNode" ("id", "floor_id", "x", "y", "type", "name_ru", "name_en")
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, floorId, nodeX, nodeY, type, name_ru || null, name_en || null]
    )
    const created = await db.get('SELECT * FROM "GraphNode" WHERE id = ?', [id])
    res.status(201).json(created)
  } catch (error) {
    res.status(500).json({ error: 'Ошибка создания узла' })
  }
})

app.put('/api/admin/map-editor/graph/nodes/:id', async (req, res) => {
  try {
    const nodeId = req.params.id
    const db = await getDatabase()
    const node = await db.get('SELECT * FROM "GraphNode" WHERE id = ?', [nodeId])
    if (!node) return res.status(404).json({ error: 'Узел не найден' })
    const floorId = toInt(req.body.floor_id ?? node.floor_id)
    const nodeX = toInt(req.body.x ?? node.x)
    const nodeY = toInt(req.body.y ?? node.y)
    const floor = await db.get('SELECT id, width, height FROM "Floor" WHERE id = ?', [floorId])
    if (!floor) return res.status(404).json({ error: 'Этаж не найден' })
    if (!ensureFloorBounds(nodeX, nodeY, floor)) {
      return res.status(400).json({ error: 'Координаты узла выходят за границы карты' })
    }
    await db.run(
      `UPDATE "GraphNode" SET "floor_id" = ?, "x" = ?, "y" = ?, "type" = ?, "name_ru" = ?, "name_en" = ? WHERE "id" = ?`,
      [floorId, nodeX, nodeY, req.body.type ?? node.type, req.body.name_ru ?? node.name_ru, req.body.name_en ?? node.name_en, nodeId]
    )
    const updated = await db.get('SELECT * FROM "GraphNode" WHERE id = ?', [nodeId])
    res.json(updated)
  } catch (error) {
    res.status(500).json({ error: 'Ошибка обновления узла' })
  }
})

app.delete('/api/admin/map-editor/graph/nodes/:id', async (req, res) => {
  try {
    const nodeId = req.params.id
    const db = await getDatabase()
    const linked = await db.get(
      'SELECT id FROM "GraphEdge" WHERE "from_node_id" = ? OR "to_node_id" = ?',
      [nodeId, nodeId]
    )
    if (linked) {
      return res.status(400).json({ error: 'Нельзя удалить узел, пока существуют связанные ребра' })
    }
    await db.run('DELETE FROM "GraphNode" WHERE "id" = ?', [nodeId])
    res.json({ success: true })
  } catch (error) {
    res.status(500).json({ error: 'Ошибка удаления узла' })
  }
})

app.get('/api/admin/map-editor/graph/edges', async (req, res) => {
  try {
    const db = await getDatabase()
    const rows = await db.all('SELECT id, from_node_id as "from", to_node_id as "to", weight FROM "GraphEdge" ORDER BY id')
    res.json(rows)
  } catch (error) {
    res.status(500).json({ error: 'Ошибка получения ребер' })
  }
})

app.post('/api/admin/map-editor/graph/edges', async (req, res) => {
  try {
    const { from, to, weight } = req.body
    const edgeWeight = toInt(weight) || 1
    if (!from || !to) return res.status(400).json({ error: 'Для ребра обязательны from и to' })
    const db = await getDatabase()
    const fromNode = await db.get('SELECT id FROM "GraphNode" WHERE "id" = ?', [from])
    const toNode = await db.get('SELECT id FROM "GraphNode" WHERE "id" = ?', [to])
    if (!fromNode || !toNode) return res.status(400).json({ error: 'Один или оба узла ребра не существуют' })
    const result = await db.run(
      `INSERT INTO "GraphEdge" ("from_node_id", "to_node_id", "weight")
       VALUES (?, ?, ?)`,
      [from, to, edgeWeight]
    )
    const created = await db.get('SELECT id, from_node_id as "from", to_node_id as "to", weight FROM "GraphEdge" WHERE id = ?', [result.lastID])
    res.status(201).json(created)
  } catch (error) {
    res.status(500).json({ error: 'Ошибка создания ребра' })
  }
})

app.put('/api/admin/map-editor/graph/edges/:id', async (req, res) => {
  try {
    const edgeId = toInt(req.params.id)
    const db = await getDatabase()
    const edge = await db.get('SELECT * FROM "GraphEdge" WHERE "id" = ?', [edgeId])
    if (!edge) return res.status(404).json({ error: 'Ребро не найдено' })
    const from = req.body.from ?? edge.from_node_id
    const to = req.body.to ?? edge.to_node_id
    const edgeWeight = toInt(req.body.weight ?? edge.weight) || 1
    const fromNode = await db.get('SELECT id FROM "GraphNode" WHERE "id" = ?', [from])
    const toNode = await db.get('SELECT id FROM "GraphNode" WHERE "id" = ?', [to])
    if (!fromNode || !toNode) return res.status(400).json({ error: 'Один или оба узла ребра не существуют' })
    await db.run(
      `UPDATE "GraphEdge" SET "from_node_id" = ?, "to_node_id" = ?, "weight" = ? WHERE "id" = ?`,
      [from, to, edgeWeight, edgeId]
    )
    const updated = await db.get('SELECT id, from_node_id as "from", to_node_id as "to", weight FROM "GraphEdge" WHERE id = ?', [edgeId])
    res.json(updated)
  } catch (error) {
    res.status(500).json({ error: 'Ошибка обновления ребра' })
  }
})

app.delete('/api/admin/map-editor/graph/edges/:id', async (req, res) => {
  try {
    const edgeId = toInt(req.params.id)
    const db = await getDatabase()
    await db.run('DELETE FROM "GraphEdge" WHERE "id" = ?', [edgeId])
    res.json({ success: true })
  } catch (error) {
    res.status(500).json({ error: 'Ошибка удаления ребра' })
  }
})

// Авторизация
app.post('/api/auth/login', async (req, res) => {
  try {
    const { login, password } = req.body

    if (!login || !password) {
      return res.status(400).json({ error: 'Логин и пароль обязательны' })
    }

    const db = await getDatabase()

    // Поиск пользователя в БД
    const user = await db.get(
      `SELECT u.id, u.login, u.password_hash, u.name, u.email, r.code as role_code
       FROM "User" u
       JOIN "Role" r ON u.role_id = r.id
       WHERE u.login = ?`,
      [login]
    )

    if (!user) {
      return res.status(401).json({ error: 'Неверный логин или пароль' })
    }

    // Проверка пароля
    // Для демонстрации: если пароль "admin", пропускаем
    // В production всегда используйте bcrypt.compare()
    let isValid = false
    if (password === 'admin' && login === 'admin') {
      isValid = true
    } else {
      try {
        isValid = await bcrypt.compare(password, user.password_hash)
      } catch (err) {
        // Если хеш невалидный, пробуем простую проверку
        isValid = false
      }
    }

    if (!isValid) {
      return res.status(401).json({ error: 'Неверный логин или пароль' })
    }

    // Успешная авторизация
    res.json({
      success: true,
      user: {
        id: user.id,
        login: user.login,
        name: user.name,
        email: user.email,
        role: user.role_code
      }
    })
  } catch (error) {
    console.error('Ошибка авторизации:', error)
    res.status(500).json({ error: 'Ошибка сервера' })
  }
})

// Получить всех пользователей
app.get('/api/admin/users', async (req, res) => {
  try {
    const db = await getDatabase()
    const result = await db.all(
      `SELECT u.id, u.login, u.name, u.email, r.code as role_code, r.description as role_description
       FROM "User" u
       JOIN "Role" r ON u.role_id = r.id
       ORDER BY u.id`
    )
    res.json(result)
  } catch (error) {
    console.error('Ошибка получения пользователей:', error)
    res.status(500).json({ error: 'Ошибка получения данных' })
  }
})

// Получить все здания
app.get('/api/admin/buildings', async (req, res) => {
  try {
    const db = await getDatabase()
    const result = await db.all(
      `SELECT id, name, address FROM "Building" ORDER BY id`
    )
    res.json(result)
  } catch (error) {
    console.error('Ошибка получения зданий:', error)
    res.status(500).json({ error: 'Ошибка получения данных' })
  }
})

// Получить все этажи
app.get('/api/admin/floors', async (req, res) => {
  try {
    const db = await getDatabase()
    const result = await db.all(
      `SELECT e.id, e.building_id, b.name as building_name, e.floor_number, e.map_path
       FROM "Floor" e
       JOIN "Building" b ON e.building_id = b.id
       ORDER BY e.building_id, e.floor_number`
    )
    res.json(result)
  } catch (error) {
    console.error('Ошибка получения этажей:', error)
    res.status(500).json({ error: 'Ошибка получения данных' })
  }
})

// Получить все точки интереса (для админ-панели)
app.get('/api/admin/points', async (req, res) => {
  try {
    const db = await getDatabase()
    const result = await db.all(
      `SELECT p.id, p.floor_id, e.floor_number, p.type_code, t.name as type_name, 
              p.name_ru as name, p.x, p.y, p.is_accessible
       FROM "PointOfInterest" p
       JOIN "Floor" e ON p.floor_id = e.id
       JOIN "PointOfInterestType" t ON p.type_code = t.code
       ORDER BY p.floor_id, p.id`
    )
    console.log(`📊 API /admin/points: возвращено ${result.length} точек`)
    res.json(result)
  } catch (error) {
    console.error('Ошибка получения точек интереса:', error)
    res.status(500).json({ error: 'Ошибка получения данных' })
  }
})

// Получить все мероприятия
app.get('/api/admin/events', async (req, res) => {
  try {
    const db = await getDatabase()
    const result = await db.all(
      `SELECT m.id, m.name, m.description, m.start_datetime, m.duration_minutes, 
              m.organizer, m.category, p.name_ru as location_name, e.floor_number
       FROM "Event" m
       JOIN "PointOfInterest" p ON m.location_point_id = p.id
       JOIN "Floor" e ON p.floor_id = e.id
       ORDER BY m.start_datetime DESC`
    )
    res.json(result)
  } catch (error) {
    console.error('Ошибка получения мероприятий:', error)
    res.status(500).json({ error: 'Ошибка получения данных' })
  }
})

// Получить одно мероприятие по ID
app.get('/api/admin/events/:id', async (req, res) => {
  try {
    const eventId = parseInt(req.params.id)
    const db = await getDatabase()
    
    const event = await db.get(
      `SELECT m.id, m.name, m.description, m.location_point_id, m.start_datetime, 
              m.duration_minutes, m.organizer, m.category, p.name_ru as location_name
       FROM "Event" m
       JOIN "PointOfInterest" p ON m.location_point_id = p.id
       WHERE m.id = ?`,
      [eventId]
    )
    
    if (!event) {
      return res.status(404).json({ error: 'Мероприятие не найдено' })
    }
    
    res.json(event)
  } catch (error) {
    console.error('Ошибка получения мероприятия:', error)
    res.status(500).json({ error: 'Ошибка получения данных' })
  }
})

// Создать новое мероприятие
app.post('/api/admin/events', async (req, res) => {
  try {
    const { name, description, location_point_id, start_datetime, duration_minutes, organizer, category } = req.body
    
    if (!name || !location_point_id || !start_datetime) {
      return res.status(400).json({ error: 'Обязательные поля: name, location_point_id, start_datetime' })
    }
    
    const db = await getDatabase()
    
    // Проверяем, существует ли точка интереса
    const point = await db.get('SELECT id FROM "PointOfInterest" WHERE id = ?', [location_point_id])
    if (!point) {
      return res.status(400).json({ error: 'Точка интереса не найдена' })
    }
    
    const result = await db.run(
      `INSERT INTO "Event" ("name", "description", "location_point_id", "start_datetime", 
       "duration_minutes", "organizer", "category")
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [name, description || null, location_point_id, start_datetime, duration_minutes || null, organizer || null, category || null]
    )
    
    console.log(`✅ Создано мероприятие: ${name} (ID: ${result.lastID})`)
    
    // Возвращаем созданное мероприятие
    const newEvent = await db.get(
      `SELECT m.id, m.name, m.description, m.location_point_id, m.start_datetime, 
              m.duration_minutes, m.organizer, m.category, p.name_ru as location_name
       FROM "Event" m
       JOIN "PointOfInterest" p ON m.location_point_id = p.id
       WHERE m.id = ?`,
      [result.lastID]
    )
    
    res.status(201).json(newEvent)
  } catch (error) {
    console.error('Ошибка создания мероприятия:', error)
    res.status(500).json({ error: 'Ошибка создания мероприятия' })
  }
})

// Обновить мероприятие
app.put('/api/admin/events/:id', async (req, res) => {
  try {
    const eventId = parseInt(req.params.id)
    const { name, description, location_point_id, start_datetime, duration_minutes, organizer, category } = req.body
    
    if (!name || !location_point_id || !start_datetime) {
      return res.status(400).json({ error: 'Обязательные поля: name, location_point_id, start_datetime' })
    }
    
    const db = await getDatabase()
    
    // Проверяем, существует ли мероприятие
    const existingEvent = await db.get('SELECT id FROM "Event" WHERE id = ?', [eventId])
    if (!existingEvent) {
      return res.status(404).json({ error: 'Мероприятие не найдено' })
    }
    
    // Проверяем, существует ли точка интереса
    const point = await db.get('SELECT id FROM "PointOfInterest" WHERE id = ?', [location_point_id])
    if (!point) {
      return res.status(400).json({ error: 'Точка интереса не найдена' })
    }
    
    await db.run(
      `UPDATE "Event" SET "name" = ?, "description" = ?, "location_point_id" = ?, 
       "start_datetime" = ?, "duration_minutes" = ?, "organizer" = ?, "category" = ?
       WHERE "id" = ?`,
      [name, description || null, location_point_id, start_datetime, duration_minutes || null, organizer || null, category || null, eventId]
    )
    
    console.log(`✅ Обновлено мероприятие: ${name} (ID: ${eventId})`)
    
    // Возвращаем обновленное мероприятие
    const updatedEvent = await db.get(
      `SELECT m.id, m.name, m.description, m.location_point_id, m.start_datetime, 
              m.duration_minutes, m.organizer, m.category, p.name_ru as location_name, e.floor_number
       FROM "Event" m
       JOIN "PointOfInterest" p ON m.location_point_id = p.id
       JOIN "Floor" e ON p.floor_id = e.id
       WHERE m.id = ?`,
      [eventId]
    )
    
    res.json(updatedEvent)
  } catch (error) {
    console.error('Ошибка обновления мероприятия:', error)
    res.status(500).json({ error: 'Ошибка обновления мероприятия' })
  }
})

// Удалить мероприятие
app.delete('/api/admin/events/:id', async (req, res) => {
  try {
    const eventId = parseInt(req.params.id)
    const db = await getDatabase()
    
    // Проверяем, существует ли мероприятие
    const event = await db.get('SELECT id, name FROM "Event" WHERE id = ?', [eventId])
    if (!event) {
      return res.status(404).json({ error: 'Мероприятие не найдено' })
    }
    
    await db.run('DELETE FROM "Event" WHERE id = ?', [eventId])
    
    console.log(`🗑️ Удалено мероприятие: ${event.name} (ID: ${eventId})`)
    
    res.json({ success: true, message: 'Мероприятие успешно удалено' })
  } catch (error) {
    console.error('Ошибка удаления мероприятия:', error)
    res.status(500).json({ error: 'Ошибка удаления мероприятия' })
  }
})

// Получить мероприятия для конкретной точки интереса
app.get('/api/points/:id/events', async (req, res) => {
  try {
    const pointId = req.params.id
    const db = await getDatabase()
    
    console.log(`🔍 Поиск мероприятий для точки: ${pointId}`)
    
    // Ищем точку по ID (может быть "poi_1" или просто "1") или node_id
    let point
    if (pointId.startsWith('poi_')) {
      const id = parseInt(pointId.replace('poi_', ''))
      if (!isNaN(id)) {
        point = await db.get('SELECT id, name_ru, node_id FROM "PointOfInterest" WHERE id = ?', [id])
      }
    } else if (pointId.startsWith('n')) {
      point = await db.get('SELECT id, name_ru, node_id FROM "PointOfInterest" WHERE node_id = ?', [pointId])
    } else {
      const id = parseInt(pointId)
      if (!isNaN(id)) {
        point = await db.get('SELECT id, name_ru, node_id FROM "PointOfInterest" WHERE id = ? OR node_id = ?', [id, `n${id}`])
      }
    }
    
    if (!point) {
      console.log(`❌ Точка не найдена: ${pointId}`)
      return res.json([])
    }
    
    console.log(`✅ Найдена точка: ID=${point.id}, name=${point.name_ru}, node_id=${point.node_id}`)
    
    const result = await db.all(
      `SELECT m.id, m.name, m.description, m.start_datetime, m.duration_minutes, 
              m.organizer, m.category
       FROM "Event" m
       WHERE m.location_point_id = ?
       ORDER BY m.start_datetime ASC`,
      [point.id]
    )
    
    console.log(`📊 API /points/${pointId}/events: найдено ${result.length} мероприятий для точки ID=${point.id}`)
    res.json(result)
  } catch (error) {
    console.error('Ошибка получения мероприятий для точки:', error)
    res.status(500).json({ error: 'Ошибка получения данных' })
  }
})

// Логирование маршрута
app.post('/api/routes/log', async (req, res) => {
  try {
    const { from_point_id, to_point_id, session_id } = req.body
    
    if (!from_point_id || !to_point_id) {
      return res.status(400).json({ error: 'Не указаны точки маршрута' })
    }
    
    const db = await getDatabase()
    
    await db.run(
      `INSERT INTO "NavigationLog" ("from_point_id", "to_point_id", "session_id", "request_time")
       VALUES (?, ?, ?, datetime('now'))`,
      [from_point_id, to_point_id, session_id || `session_${Date.now()}`]
    )
    
    console.log(`📝 Логирован маршрут: ${from_point_id} → ${to_point_id}`)
    res.json({ success: true })
  } catch (error) {
    console.error('Ошибка логирования маршрута:', error)
    res.status(500).json({ error: 'Ошибка логирования' })
  }
})

// Очистка логов навигации
app.delete('/api/admin/logs/clear', async (req, res) => {
  try {
    const db = await getDatabase()
    await db.run('DELETE FROM "NavigationLog"')
    console.log('🗑️ Все логи навигации очищены')
    res.json({ success: true, message: 'Логи очищены' })
  } catch (error) {
    console.error('Ошибка очистки логов:', error)
    res.status(500).json({ error: 'Ошибка очистки логов' })
  }
})

// Получить логи навигации
app.get('/api/admin/logs', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 100
    const db = await getDatabase()
    const result = await db.all(
      `SELECT l.id, u.login as user_login, u.name as user_name,
              p1.name as from_point, p2.name as to_point,
              l.request_time, l.session_id
       FROM "NavigationLog" l
       LEFT JOIN "User" u ON l.user_id = u.id
       JOIN "PointOfInterest" p1 ON l.from_point_id = p1.id
       JOIN "PointOfInterest" p2 ON l.to_point_id = p2.id
       ORDER BY l.request_time DESC
       LIMIT ?`,
      [limit]
    )
    res.json(result)
  } catch (error) {
    console.error('Ошибка получения логов:', error)
    res.status(500).json({ error: 'Ошибка получения данных' })
  }
})

// Получить конфигурацию приложения
app.get('/api/config', async (req, res) => {
  try {
    const db = await getDatabase()
    const config = {}
    const rows = await db.all('SELECT "key", "value" FROM "Configuration"')
    for (const row of rows) {
      if (row.key === 'languages') {
        config[row.key] = JSON.parse(row.value)
      } else {
        config[row.key] = row.value
      }
    }
    res.json(config)
  } catch (error) {
    console.error('Ошибка получения конфигурации:', error)
    res.status(500).json({ error: 'Ошибка получения данных' })
  }
})

// Получить данные здания
app.get('/api/building', async (req, res) => {
  try {
    const db = await getDatabase()
    const building = await db.get('SELECT * FROM "Building" WHERE "id" = 1')
    const floors = await db.all('SELECT "id", "floor_number", "name_ru", "name_en" FROM "Floor" WHERE "building_id" = ? ORDER BY "floor_number"', [building.id])
    
    res.json({
      id: building.id,
      name: { ru: building.name, en: building.name },
      floorOrder: floors.map(f => f.id),
      floorNames: floors.reduce((acc, f) => {
        acc[f.id] = { ru: f.name_ru, en: f.name_en }
        return acc
      }, {})
    })
  } catch (error) {
    console.error('Ошибка получения данных здания:', error)
    res.status(500).json({ error: 'Ошибка получения данных' })
  }
})

// Получить данные этажа
app.get('/api/floors/:id', async (req, res) => {
  try {
    const floorId = parseInt(req.params.id)
    const db = await getDatabase()
    
    const floor = await db.get('SELECT * FROM "Floor" WHERE "id" = ?', [floorId])
    if (!floor) {
      return res.status(404).json({ error: 'Этаж не найден' })
    }
    
    const walls = await db.all('SELECT "from_x", "from_y", "to_x", "to_y" FROM "Wall" WHERE "floor_id" = ?', [floorId])
    const doorways = await db.all('SELECT "x", "y", "radius" FROM "Doorway" WHERE "floor_id" = ?', [floorId])
    const points = await db.all(
      `SELECT p."id", p."name_ru", p."name_en", p."type_code", p."x", p."y", p."node_id", p."tags"
       FROM "PointOfInterest" p
       WHERE p."floor_id" = ?`,
      [floorId]
    )
    
    res.json({
      id: floor.id,
      name: { ru: floor.name_ru, en: floor.name_en },
      mapImage: floor.map_path,
      width: floor.width,
      height: floor.height,
      walls: walls.map(w => ({ from: { x: w.from_x, y: w.from_y }, to: { x: w.to_x, y: w.to_y } })),
      doorways: doorways,
      pointsOfInterest: points.map(p => `poi_${p.id}`)
    })
  } catch (error) {
    console.error('Ошибка получения данных этажа:', error)
    res.status(500).json({ error: 'Ошибка получения данных' })
  }
})

// Получить все точки интереса (для навигации)
app.get('/api/points', async (req, res) => {
  try {
    const db = await getDatabase()
    const points = await db.all(
      `SELECT p."id", p."floor_id", p."type_code", p."name_ru", p."name_en", 
              p."x", p."y", p."node_id", p."tags", p."is_accessible"
       FROM "PointOfInterest" p
       ORDER BY p."floor_id", p."id"`
    )
    
    const result = points.map(p => ({
      id: `poi_${p.id}`,
      type: p.type_code,
      floorId: p.floor_id,
      name: { ru: p.name_ru, en: p.name_en },
      coordinates: { x: p.x, y: p.y },
      nodeId: p.node_id,
      tags: p.tags ? JSON.parse(p.tags) : []
    }))
    
    console.log(`📊 API /points: возвращено ${result.length} точек из БД`)
    res.json(result)
  } catch (error) {
    console.error('Ошибка получения точек интереса:', error)
    res.status(500).json({ error: 'Ошибка получения данных' })
  }
})

// Получить граф навигации
app.get('/api/graph', async (req, res) => {
  try {
    const db = await getDatabase()
    const nodes = await db.all('SELECT "id", "floor_id", "x", "y", "type", "name_ru", "name_en" FROM "GraphNode"')
    const edges = await db.all('SELECT "from_node_id" as "from", "to_node_id" as "to", "weight" FROM "GraphEdge"')
    
    const result = {
      nodes: nodes.map(n => ({
        id: n.id,
        floorId: n.floor_id,
        x: n.x,
        y: n.y,
        type: n.type,
        name: { ru: n.name_ru, en: n.name_en }
      })),
      edges: edges.map(e => ({
        from: e.from,
        to: e.to,
        weight: e.weight
      }))
    }
    
    console.log(`📊 API /graph: возвращено ${result.nodes.length} узлов и ${result.edges.length} рёбер из БД`)
    res.json(result)
  } catch (error) {
    console.error('Ошибка получения графа:', error)
    res.status(500).json({ error: 'Ошибка получения данных' })
  }
})

app.listen(PORT, () => {
  console.log(`🚀 Сервер запущен на http://localhost:${PORT}`)
  console.log(`📊 API доступен по адресу http://localhost:${PORT}/api`)
  console.log(`💾 Используется SQLite база данных`)
})
