# План: автозаполнение в других приложениях (Android AutofillService)

Статус: отложено («пока отбой»). Старт — по явной просьбе пользователя.

## Механизм

Системный `AutofillService` (Android 8 / API 26+). Это единственный легальный способ
предлагать логины/пароли в чужих приложениях и Chrome без `SYSTEM_ALERT_WINDOW`,
Accessibility Service и ручного копирования.

Ограничения:
- сервис включается пользователем в Настройки → Автозаполнение;
- в Chrome дополнительно нужен пункт «Автозаполнение другим сервисом»;
- на Android 7 и ниже (сейчас `minSdkVersion = 24`) фича скрывается как недоступная;
- внутри выпадающего списка системы — только `RemoteViews` (простые строки), свой WebView недоступен.

## Архитектура

### Нативная часть (`android/app/src/main/java/ru/zamok/app/`)

1. `ZamokAutofillService extends AutofillService`
   - манифест: `android:permission="android.permission.BIND_AUTOFILL_SERVICE"`,
     `exported="true"`, intent-filter `android.service.autofill.AutofillService`,
     `meta-data` с `settingsActivity`;
   - `onFillRequest()`: разбор `AssistStructure`, поиск полей по `autofillHints`
     + эвристики (`hint`, resource-id, текст);
   - `FillResponse` с `Dataset` (только логин+пароль в первой версии) либо
     `setAuthentication(...)` с заглушкой «Замок — войдите…».

2. `VaultCrypto` / `VaultReader`
   - чтение `zamok_vault_v1` и `zamok_settings_v1` из `SharedPreferences("CapacitorStorage")`;
   - расшифровка побайтово как в JS: PBKDF2-SHA256, 600 000 итераций, соль 16 байт,
     AES-GCM 256, IV 12 байт (`src/core/crypto.js`);
   - парсинг JSON через `org.json`; без логов секретов.

3. `AutofillAuthActivity`
   - нативный экран (не WebView): поле мастер-пароля и/или `BiometricPrompt`;
   - успешный вход → `setResult(RESULT_OK, intent c EXTRA_AUTHENTICATION_RESULT = FillResponse)`;
   - `FLAG_SECURE` на окне; буфер обмена не используется; секретные массивы затираются.

### JS-часть

- Новый Capacitor-плагин `Autofill`:
  - `enable(masterPassword)` — мастер-пароль в Android Keystore под отдельным ключом
    с biometric/device-credential access control (не зависеть от внутреннего формата
    плагина `@capgo/capacitor-native-biometric`);
  - `disable()`, `status()`, `lock()` — сброс нативной сессии из `lockVault()` (`src/main.js`);
- `src/ui/screens/settings.js` — секция «Автозаполнение»:
  - статус через `AutofillManager.hasEnabledAutofillServices()`;
  - переход в системные настройки (`Settings.ACTION_REQUEST_SET_AUTOFILL_SERVICE`);
  - переключатель «Запрашивать биометрию при автозаполнении»;
  - на API < 26 — скрыть/заблокировать; подсказка про Chrome;
- новое поле записи `autofillPackages: []` в `Vault.upsert()` + необязательное поле
  в редакторе — привязка записи к package name приложений.

## Подбор записей

1. `ViewNode.getWebDomain()` → совпадение с `url` записи (хост);
2. `FillRequest.getClientPackageName()` → совпадение с `autofillPackages`;
3. эвристики по `hint`/`resource-id` для приложений без `autofillHints`;
4. без совпадений — после аутентификации показать избранные/недавние логины
   (лимит ~20 наборов, чтобы не превысить Binder-лимит).

Пароли не попадают в `RemoteViews` — только название записи и логин/email.

## Этапы реализации

1. Манифест + пустой сервис; проверка появления в системных настройках.
2. Нативная криптография + тест на фикстуре, сгенерированной JS-кодом.
3. Парсер `AssistStructure` + построение `Dataset`
   (`AUTOFILL_HINT_USERNAME/PASSWORD/EMAIL`).
4. `AutofillAuthActivity`: мастер-пароль → расшифровка → `FillResponse`; затем биометрия через Keystore.
5. Плагин `Autofill` + `lock()` из `lockVault()`, синхронизация сессии.
6. UI настроек, русский копирайт, без комментариев в коде.
7. Тесты: vitest на новое поле/флаг; JVM-тесты на крипто и матчинг; ручной
   чек-лист на реальном телефоне (APK не устанавливать без разрешения).
8. Версия **1.20.0 / versionCode 52**, сборка APK; публикация только по просьбе,
   ассет `zamok-1.20.0.apk`.

## Риски

- Часть приложений не выставляет `autofillHints` — расширять эвристики.
- Процесс может быть убит системой — сессия сбрасывается, нужен повторный вход.
- Слишком много наборов → ошибка Binder; лимит/пагинация.
- Android 12+: явные флаги `PendingIntent` (`FLAG_IMMUTABLE`, если все данные передаём сами).

## Открытые вопросы

1. Подтверждён механизм: Android AutofillService (не clipboard/«плавающая кнопка»)?
2. Первая версия — только логины и пароли, или сразу карты (лучше отложить)?
3. Аутентификация: всегда биометрия/мастер-пароль, или разрешить сессию разблокированного
   хранилища в пределах `autoLockMs`?
4. Поле `autofillPackages` в редакторе — добавлять или ограничиться доменом URL?
