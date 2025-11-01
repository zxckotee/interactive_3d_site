const express = require('express');
const path = require('path');

const app = express();
const PORT = 5000;

// Настройка статических файлов
const frontendDir = __dirname;
app.use(express.static(frontendDir));

// Маршрут для главной страницы
app.get('/', (req, res) => {
  res.sendFile(path.join(frontendDir, 'index.html'));
});

// Запуск сервера
app.listen(PORT, () => {
  console.log(`🌐 Фронтенд сервер запущен: http://localhost:${PORT}`);
  console.log(`📁 Статические файлы: ${frontendDir}`);
});

// Обработка завершения
process.on('SIGINT', () => {
  console.log('\n🔄 Завершение фронтенд сервера...');
  process.exit(0);
});