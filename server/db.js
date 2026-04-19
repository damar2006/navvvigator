import sqlite3 from 'sqlite3'
import { open } from 'sqlite'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// Путь к файлу базы данных
const DB_PATH = path.join(__dirname, '..', 'database.db')

let db = null

// Инициализация подключения к БД
export async function initDatabase() {
  try {
    db = await open({
      filename: DB_PATH,
      driver: sqlite3.Database
    })

    // Включаем поддержку внешних ключей
    await db.exec('PRAGMA foreign_keys = ON')

    console.log('✅ Подключение к SQLite базе данных установлено')
    console.log(`📁 База данных: ${DB_PATH}`)

    return db
  } catch (error) {
    console.error('❌ Ошибка подключения к базе данных:', error)
    throw error
  }
}

// Получить подключение к БД
export async function getDatabase() {
  if (!db) {
    await initDatabase()
  }
  return db
}

// Закрыть подключение
export async function closeDatabase() {
  if (db) {
    await db.close()
    db = null
    console.log('🔌 Подключение к базе данных закрыто')
  }
}

export default db
