В проекте Cloudflare Pages создайте D1 и выполните в ее консоли:

    CREATE TABLE IF NOT EXISTS sipm_players(player TEXT PRIMARY KEY,last_seen INTEGER NOT NULL);

Привяжите D1 к production проекта как DB. В Variables and Secrets добавьте BOT_TOKEN (секрет существующего Nucleargames_bot), PLAYER_KEY (постоянная случайная строка не короче 32 символов, секрет), ADMIN_ID (ваш числовой Telegram ID). Не добавляйте секреты в GitHub. После настройки повторите deployment. Git-сборка должна включать корневую папку functions.

Начните партию через Telegram. Для отчета откройте https://t.me/Nucleargames_bot/sipm_tetris?startapp=stats . Только проверенный ADMIN_ID получает отчет. Webhook не используется; настройки бота и других игр менять не нужно. Для проверки используйте второй аккаунт: он должен увидеть только игру.

Отчет учитывает уникальные Telegram-аккаунты, начавшие игру после подключения. Прошлые запуски не восстанавливаются. Последний старт в новом открытии приложения обновляет время активности. Повторные партии не увеличивают число игроков. В D1 остаются только HMAC-идентификатор и время активности. При смене PLAYER_KEY старых и новых игроков нельзя сопоставить.

Браузерные профили показаны отдельно за 24 часа, 7 суток и все время. При первом старте используется случайный идентификатор в localStorage. База хранит только хеш, игру и время последнего старта. Для браузерного учета в общей D1 выполните один раз:

```sql
CREATE TABLE IF NOT EXISTS browser_players (game TEXT NOT NULL, browser_key TEXT NOT NULL, last_seen INTEGER NOT NULL, PRIMARY KEY(game, browser_key));
```
