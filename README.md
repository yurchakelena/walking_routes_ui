Как запустить: 
1. Запустите сервер в Docker:
docker run -d -p 8000:8000 ghcr.io/yurchakelena/walking_routes:latest

2. Откройте сайт интерфейса (https://yurchakelena.github.io/walking_routes_ui/)

3 В поле «Сервер» укажите http://localhost:8000 и нажмите «Подключить».

Остановить и удалить запущенные контейнеры: docker rm -f $(docker ps -aq)
