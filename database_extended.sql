-- Расширенная схема БД для хранения всех данных навигации

-- Таблица Конфигурация
CREATE TABLE IF NOT EXISTS "Configuration" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "key" TEXT UNIQUE NOT NULL,
  "value" TEXT NOT NULL
);

-- Таблица Стена
CREATE TABLE IF NOT EXISTS "Wall" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "floor_id" INTEGER NOT NULL,
  "from_x" INTEGER NOT NULL,
  "from_y" INTEGER NOT NULL,
  "to_x" INTEGER NOT NULL,
  "to_y" INTEGER NOT NULL,
  FOREIGN KEY ("floor_id") REFERENCES "Floor" ("id") ON DELETE CASCADE
);

-- Таблица Дверные_проёмы
CREATE TABLE IF NOT EXISTS "Doorway" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "floor_id" INTEGER NOT NULL,
  "x" INTEGER NOT NULL,
  "y" INTEGER NOT NULL,
  "radius" INTEGER NOT NULL DEFAULT 50,
  FOREIGN KEY ("floor_id") REFERENCES "Floor" ("id") ON DELETE CASCADE
);

-- Таблица Узел_графа
CREATE TABLE IF NOT EXISTS "GraphNode" (
  "id" TEXT PRIMARY KEY,
  "floor_id" INTEGER NOT NULL,
  "x" INTEGER NOT NULL,
  "y" INTEGER NOT NULL,
  "type" TEXT NOT NULL,
  "name_ru" TEXT,
  "name_en" TEXT,
  FOREIGN KEY ("floor_id") REFERENCES "Floor" ("id")
);

-- Таблица Ребро_графа
CREATE TABLE IF NOT EXISTS "GraphEdge" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "from_node_id" TEXT NOT NULL,
  "to_node_id" TEXT NOT NULL,
  "weight" INTEGER NOT NULL,
  FOREIGN KEY ("from_node_id") REFERENCES "GraphNode" ("id"),
  FOREIGN KEY ("to_node_id") REFERENCES "GraphNode" ("id")
);
