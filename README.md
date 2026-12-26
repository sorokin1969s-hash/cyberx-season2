# CyberX — Сезон 2: Киберзима

Колесо фортуны и публичный рейтинг участников. Персональные данные, полные телефоны и история призов находятся только в защищённой базе Cloudflare D1.

## Живые сайты

| Сайт | Адрес |
|---|---|
| Главный сайт | https://cyberxwin81.github.io/ |
| Колесо фортуны | https://sorokin1969s-hash.github.io/cyberx-season2/ |
| Рейтинг | https://sorokin1969s-hash.github.io/cyberx-season2/#/rating |
| Защищённый API | https://cyberx-wheel-api.sorokin1969s.workers.dev |

## Репозитории

- Главный сайт: `cyberxwin81/cyberxwin81.github.io`.
- Колесо и рейтинг: `sorokin1969s-hash/cyberx-season2`.
- Backend и Telegram-интеграция: `sorokin1969s-hash/cyberx-workspace`.
- Старые репозитории с историей базы переведены в приватный режим и не используются.

В репозитории колеса ветка `source` содержит исходники React + Vite + Tailwind, а ветка `main` — только собранный статический сайт для GitHub Pages. Базы и секретов в обеих ветках нет.

## Локальная разработка

```bash
git clone --branch source https://github.com/sorokin1969s-hash/cyberx-season2.git
cd cyberx-season2
npm ci
npm run dev -- --host 127.0.0.1 --port 7100
```

## Сборка

```bash
npm run build
cp assets/logo-header.png assets/logo-center.png dist/assets/
cp -r assets/ranks dist/assets/
```

Для публикации содержимое `dist/` заменяет ветку `main`. Старые файлы сборки перед копированием удаляются через отдельный worktree.

## Безопасность и уведомления

- Пароли операторов и администратора проверяются только сервером.
- Публичный рейтинг получает агрегированные данные и маскированные телефоны.
- Полная база доступна администратору или внутреннему API бота после авторизации.
- Cloudflare Worker отправляет новые прокруты в Telegram и полные отчёты в 09:00 и 21:00 по Новосибирску.
- Для Telegram-уведомлений не нужны включённый ПК, Kimi или подписка.
