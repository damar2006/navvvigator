# Навигационная система "Профессионалы"

Интерактивная навигационная система для чемпионата «Профессионалы» с админ-панелью.

## 🚀 Быстрый старт

### 1. Установите зависимости

```bash
# Backend
cd server
npm install

# Frontend
cd ../client
npm install
```

### 2. Инициализируйте базу данных SQLite

```bash
cd server
npm run init-db
```

Это создаст файл `database.db` со всеми таблицами.

### 3. Запустите серверы (2 терминала)

**Терминал 1 - Backend:**
```bash
cd C:\Users\zagid\OneDrive\Desktop\test9992\server
npm start
```

**Терминал 2 - Frontend:**
```bash
cd C:\Users\zagid\OneDrive\Desktop\test9992\client
npm run dev
```

**⚠️ Важно:** Оба терминала должны быть открыты одновременно!

### 4. Откройте в браузере

- **Навигация**: http://localhost:5173
- **Админ-панель**: http://localhost:5173/admin/login
  - Логин: `admin`
  - Пароль: `admin`

## 📁 Структура проекта

```
test9992/
├── client/              # React фронтенд
│   ├── src/
│   │   ├── components/  # React компоненты
│   │   ├── context/     # React Context
│   │   └── utils/       # Утилиты
│   └── public/          # Статические файлы
├── server/              # Node.js backend
│   ├── server.js        # Express API сервер
│   ├── db.js            # Подключение к SQLite
│   └── init-db.js       # Инициализация БД
├── database.db          # SQLite база данных (создается автоматически)
├── database.sql         # SQL схема базы данных
└── README.md            # Этот файл
```

## 💾 База данных

Проект использует **SQLite** - файловую базу данных. Не требует установки отдельного сервера!

- Файл БД: `database.db` (создается автоматически)
- Схема: `database.sql`
- Просмотр: используйте DBeaver или любой SQLite клиент

### Подключение через DBeaver

1. Откройте DBeaver
2. Создайте новое подключение → **SQLite**
3. Укажите путь: `C:\Users\zagid\OneDrive\Desktop\test9992\database.db`
4. Готово!

## 🔧 API Endpoints

- `GET /api/health` - Проверка подключения
- `POST /api/auth/login` - Авторизация
- `GET /api/admin/users` - Пользователи
- `GET /api/admin/buildings` - Здания
- `GET /api/admin/floors` - Этажи
- `GET /api/admin/points` - Точки интереса
- `GET /api/admin/events` - Мероприятия
- `GET /api/admin/logs` - Логи навигации

## 📚 Документация

- `QUICK_START.md` - Быстрый старт
- `SQLITE_SETUP.md` - Настройка SQLite
- `DBEAVER_SETUP.md` - Работа с DBeaver

## ✨ Особенности

- ✅ Интерактивная карта с построением маршрутов
- ✅ Алгоритм A* для поиска пути
- ✅ Обход стен и использование лестниц/лифтов
- ✅ Многоязычность (RU/EN)
- ✅ Админ-панель с просмотром данных из БД
- ✅ SQLite - простая настройка, один файл
- ✅ Адаптивный дизайн

## 🛠 Технологии

**Frontend:**
- React 19
- Leaflet.js (карты)
- React Router (роутинг)

**Backend:**
- Node.js + Express
- SQLite3
- bcrypt (хеширование паролей)

## 📝 Лицензия

Проект создан для демонстрации функциональности.

