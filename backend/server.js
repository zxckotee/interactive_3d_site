require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
const http = require('http');
const socketIo = require('socket.io');
const fs = require('fs-extra');
const converter = require('./services/converter');

// Создаем Express приложение
const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: ["http://localhost:5000", "http://localhost:3000"],
    methods: ["GET", "POST", "DELETE"],
    credentials: true
  }
});

// Константы
const PORT = process.env.PORT || 3001;
const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');
const RAW_DIR = path.join(UPLOAD_DIR, 'raw');
const CONVERTED_DIR = path.join(UPLOAD_DIR, 'converted');
const PUBLIC_DIR = path.join(__dirname, '..', 'frontend');

// Убеждаемся, что все необходимые директории существуют
async function ensureDirectories() {
  try {
    await fs.ensureDir(RAW_DIR);
    await fs.ensureDir(CONVERTED_DIR);
    console.log('📁 Все необходимые директории созданы');
  } catch (error) {
    console.error('❌ Ошибка создания директорий:', error);
  }
}

// Middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'", "https://unpkg.com"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "blob:"],
      connectSrc: ["'self'", "ws:", "wss:"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
  },
}));

app.use(cors({
  origin: ["http://localhost:5000", "http://localhost:3000"],
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  credentials: true
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Статические файлы
app.use(express.static(PUBLIC_DIR));
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

// Импортируем маршруты
const uploadRoutes = require('./routes/upload');
const modelsRoutes = require('./routes/models');

// Используем маршруты
app.use('/api', uploadRoutes);
app.use('/api', modelsRoutes);

// Обработка WebSocket соединений
io.on('connection', (socket) => {
  console.log('🔗 Новое WebSocket соединение:', socket.id);
  
  socket.on('disconnect', () => {
    console.log('🔌 WebSocket соединение закрыто:', socket.id);
  });
});

// Глобальная переменная для доступа к socket.io из других модулей
global.socketIo = io;

// Корневой маршрут
app.get('/', (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

// Обработчик ошибок
app.use((error, req, res, next) => {
  console.error('❌ Ошибка сервера:', error);
  res.status(500).json({
    success: false,
    message: 'Внутренняя ошибка сервера',
    error: process.env.NODE_ENV === 'development' ? error.message : undefined
  });
});

// Обработчик 404
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Маршрут не найден'
  });
});

// Запуск сервера
async function startServer() {
  try {
    await ensureDirectories();
    
    // Проверяем доступность Autodesk FBX Converter
    console.log('🔍 Проверяем Autodesk FBX Converter...');
    const apiAvailable = await converter.checkApiAvailability();
    
    if (apiAvailable) {
      console.log('✅ Autodesk FBX Converter найден и готов к работе');
      console.log('🏭 Конвертер: Autodesk FBX Converter (официальный, бесплатный)');
      console.log('💪 Поддерживает .MAX файлы нативно!');
    } else {
      console.log('⚠️ Autodesk FBX Converter не найден!');
      console.log('📄 См. README_FBX_CONVERTER_SETUP.md для установки');
      console.log('💾 Скачать: https://www.autodesk.com/developer-network/platform-technologies/fbx-converter-archives');
    }
    
    server.listen(PORT, () => {
      console.log('🚀 Сервер запущен на порту:', PORT);
      console.log('🌐 URL: http://localhost:' + PORT);
      console.log('📁 Папка загрузок:', UPLOAD_DIR);
      
      if (!apiAvailable) {
        console.log('');
        console.log('❗ ВНИМАНИЕ: Конвертация .MAX файлов не будет работать!');
        console.log('   Установите бесплатный Autodesk FBX Converter.');
        console.log('   Это ОФИЦИАЛЬНОЕ решение для .max → .fbx конвертации.');
      }
    });
  } catch (error) {
    console.error('❌ Ошибка запуска сервера:', error);
    process.exit(1);
  }
}

// Обработка завершения процесса
process.on('SIGTERM', () => {
  console.log('🔄 Получен сигнал SIGTERM, завершаем сервер...');
  server.close(() => {
    console.log('✅ Сервер успешно завершен');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('🔄 Получен сигнал SIGINT, завершаем сервер...');
  server.close(() => {
    console.log('✅ Сервер успешно завершен');
    process.exit(0);
  });
});

// Запускаем сервер
startServer();