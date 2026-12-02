# Перевірки Access UA

CI збирає застосунок, перевіряє типи, lint, unit-тести, Playwright E2E та обмеження розміру пакета. Playwright закріплено за Ubuntu 24.04. Тести компонентів зберігають англомовні очікування вихідного проєкту через тестовий мок перекладу; словник українських назв перевіряється окремо в `src/i18n/uk.test.ts`, а повний учнівський сценарій перевірено в браузері.

Для першої публікації власник репозиторію має обрати **Settings → Pages → Build and deployment → Source: GitHub Actions**. Після цього workflow `.github/workflows/pages.yml` опублікує сайт за адресою <https://kosachevlad.github.io/access/>.
