import { initDatabase } from './db.js'
import { readFileSync } from 'fs'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

async function initializeDatabase() {
  try {
    console.log('📦 Инициализация базы данных SQLite...')
    
    const db = await initDatabase()
    
    // Читаем SQL скрипты
    const sqlPath = join(__dirname, '..', 'database.sql')
    const sql = readFileSync(sqlPath, 'utf-8')
    
    // Выполняем основной SQL скрипт
    await db.exec(sql)
    
    // Читаем и выполняем расширенную схему
    const extendedSqlPath = join(__dirname, '..', 'database_extended.sql')
    const extendedSql = readFileSync(extendedSqlPath, 'utf-8')
    await db.exec(extendedSql)
    
    console.log('✅ База данных успешно инициализирована!')
    console.log('📁 Файл базы данных: database.db')
    
    await db.close()
    process.exit(0)
  } catch (error) {
    console.error('❌ Ошибка инициализации базы данных:', error)
    process.exit(1)
  }
}

initializeDatabase()

