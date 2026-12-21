// Russian dictionary. Authored to best effort; domain/finance terminology (DSCR, LTV,
// "cap rate", "фонд ремонта", IRR) should be reviewed by a native speaker — flagged for
// the user. Annotated `: Dictionary` so missing keys relative to en.ts are tsc errors.
import type { Dictionary } from "./en";
import { ruPlural } from "./plural";
import { APP_NAME } from "./appName";

export const ru: Dictionary = {
  common: {
    /** The disclosure that holds a panel's longer explanation (ADR 0214). */
    aboutThis: "Об этом разделе",
    /** A KPI with no value, e.g. a levered IRR. */
    notApplicable: "н/д",
    undrawnDebt: (amount) => `+${amount} к выборке`,
    completedValue: (amount) => `стоимость после завершения ${amount}`,
    irrNotUnique:
      "IRR не единственна: денежные потоки окупаются при нескольких ставках",
    irrNoRoot: (low, high) => `Нет IRR в диапазоне от ${low} до ${high}`,
    /** Unit shown inside year-count fields. */
    yearsSuffix: "лет",
    asOfGroup: "На дату",
    plusYears: (n) => `+${n} г.`,
    searchProperties: "Поиск объектов",
    nSelected: (n) => `Выбрано: ${n}`,
    actions: "Действия",
    searchPlaceholder: "Поиск…",
    /** Short word for thousands on chart axes. */
    thousandsShort: "тыс.",
    yes: "Да",
    no: "Нет",
    cancel: "Отмена",
    save: "Сохранить",
    create: "Создать",
    saveChanges: "Сохранить изменения",
    unsavedTitle: "Отменить несохранённые изменения?",
    unsavedBody: "Изменения на этой странице не сохранены.",
    discardChanges: "Отменить изменения",
    unsavedChanges: "Есть несохранённые изменения",
    allChangesSaved: "Все изменения сохранены",
    saveFailedKept: "Сохранить не удалось — введённые данные сохранены в форме",
    fieldsNeedAttention: (n) =>
      `${n} ${ruPlural(n, ["поле требует", "поля требуют", "полей требуют"])} внимания:`,
    keepEditing: "Продолжить редактирование",
    edit: "Изменить",
    delete: "Удалить",
    yesDelete: "Да, удалить",
    confirmDeleteRow: "Удалить эту запись?",
    deleting: "Удаление…",
    saving: "Сохранение…",
    close: "Закрыть",
    dismiss: "Закрыть",
    noneYet: "Пока ничего.",
    today: "Сегодня",
    all: "Все",
    asOfLabel: "На дату",
    asOfHintProjection: (year, period) =>
      `Для будущих дат показан ближайший год прогноза (${year}, ${period})`,
    asOfHintSnapshot: (d) => `Показаны записи, действующие на ${d}`,
    noPortfolioTitle: "Портфеля пока нет",
    noPortfolioBody:
      "Добавьте объект или импортируйте файлы CSV, чтобы начать.",
    allInactiveTitle: (n) =>
      n === 1
        ? "Единственный объект деактивирован"
        : ruPlural(n, [
            `Все ${n} объект деактивированы`,
            `Все ${n} объекта деактивированы`,
            `Все ${n} объектов деактивированы`,
          ]),
    allInactiveBody:
      "Записи сохранены. Расчёты учитывают только активные объекты: откройте объект и выберите «Активировать».",
    openProperties: "Открыть «Объекты»",
    importCsv: "Импорт CSV",
    nominal: "Номинальные",
    real: "Реальные",
    realPriceBase: (year: number) => `· цены ${year}`,
    nominalLower: "номинально",
    realLower: "реально",
  },

  app: {
    loadingEyebrow: APP_NAME,
    loading: "Загрузка портфеля…",
    dbErrorEyebrow: "Не удалось открыть базу данных",
    bootRetryHint:
      "Попробуйте ещё раз; если ошибка повторяется, закройте и снова откройте приложение и сохраните файл журнала для диагностики.",
    tryAgain: "Попробовать снова",
  },

  inputRules: {
    INVALID_DATE: "Неверная дата",
    NON_FINITE_NUMBER: "Не конечное число",
    NEGATIVE_AMOUNT: "Не может быть отрицательным",
    NEGATIVE_PRINCIPAL: "Основной долг не может быть отрицательным",
    RATE_OUT_OF_RANGE: "Должно быть от 0 до 100 %",
    INSTALMENT_BELOW_INTEREST:
      "Ежемесячный платёж не покрывает ежемесячные проценты, кредит никогда не будет погашен",
    ZERO_RATE_ZERO_INSTALMENT:
      "При нулевой ставке платёж должен быть больше нуля",
    MISSING_TERM_FOR_DEV_LOAN:
      "Кредиту с траншами или периодом выплаты только процентов нужен срок",
    NON_POSITIVE_DRAW: "Каждый транш должен быть больше нуля",
    DRAW_BEFORE_START:
      "Транш должен быть датирован позже начала кредита; сумма, выбранная в день начала, относится к полю «Выбрано при старте» (начальный долг)",
    DRAW_AFTER_SCHEDULE_END:
      "Транш должен быть датирован не позднее даты третьего с конца платежа по кредиту (начало плюс срок кредита минус два месяца)",
    DRAW_IN_LAST_TWO_PAYMENTS:
      "Транш в последние два месяца платежей по кредиту не моделируется; укажите дату не позднее третьего с конца платежа (начало плюс срок кредита минус два месяца)",
    COMPLETION_BEFORE_START:
      "Конец периода выплаты только процентов раньше начала кредита",
    DUPLICATE_BLOCK_START:
      "У этого объекта уже есть ипотека, начинающаяся в тот же день",
    REFINANCE_WITHIN_A_MONTH:
      "Ипотека, заменяющая другую, должна начинаться более чем через месяц после неё; два рефинансирования в течение одного месяца не моделируются",
    END_BEFORE_START: "Дата окончания раньше даты начала",
    DUPLICATE_HOLDING_COST:
      "У объекта больше одной записи расходов на содержание",
    ORPHAN_ROW: "Запись относится к несуществующему объекту",
    HORIZON_NOT_POSITIVE: "Горизонт прогноза должен быть не меньше одного года",
    INVALID_TERM: "Срок в годах неверен",
    SHOCK_OUT_OF_RANGE: "Шок сценария вне допустимого диапазона",
    GROWTH_OUT_OF_RANGE: "Должно быть больше −100 %",
    SHOCKED_RATE_OUT_OF_RANGE:
      "Ставка после фиксации плюс шок ставки должна оставаться от 0 % до 100 %",
    SHOCKED_INFLATION_OUT_OF_RANGE:
      "Инфляция плюс шок инфляции должна оставаться выше −100 %",
    ASOF_BEFORE_BASEDATE: "Дата раньше базовой даты",
    NON_POSITIVE_PREPAYMENT: "Каждый досрочный платёж должен быть больше нуля",
    EVENT_BEFORE_START:
      "Досрочный платёж или изменение срока должны быть датированы позже начала кредита",
    EVENT_AFTER_SCHEDULE_END:
      "Досрочный платёж или изменение срока должны быть датированы раньше последнего платежа по кредиту",
    INVALID_RECAST:
      "Для изменения срока нужна либо новая дата погашения, либо новый платёж больше нуля, но не оба сразу",
    INVALID_RECAST_MATURITY: (years, n) =>
      `Новая дата погашения должна быть после следующего платежа и, для кредита на строительство, после завершения, и не позднее ${years} ${ruPlural(n, ["года", "лет", "лет"])} от начала кредита (или срока договора, если он дольше)`,
    RECAST_INSTALMENT_BEFORE_COMPLETION:
      "Новый платёж можно задать только после окончания периода выплаты одних процентов; укажите вместо этого новую дату погашения",
    LEASE_OVERLAP:
      "Эта аренда пересекается с другой арендой того же объекта. Аренды не могут пересекаться: завершите более раннюю аренду до начала более поздней",
  },

  writeErrors: {
    duplicatePropertyName: "Объект с таким названием уже существует",
    duplicateValuationDate: "У этого объекта уже есть оценка с этой даты",
    duplicateLeaseStart:
      "У этого объекта уже есть аренда, начинающаяся с этой даты",
    duplicateId:
      "Запись с таким же внутренним идентификатором уже существует, ничего не изменено",
    invalidFlag: "Значение да/нет недопустимо",
    invalidJson: "Сохранённое значение не удаётся прочитать",
    missingValue: "Не указано обязательное значение",
    otherConstraint: "База данных отклонила изменение, ничего не изменено",
    scenarioBreaks: (name, rule) =>
      `Это значение нарушит сценарий «${name}». ${rule}. Измените значение или сначала отредактируйте сценарий`,
  },

  dataErrors: {
    DB_INTEGRITY:
      "Файл базы данных не прошёл проверку целостности. Ничего не изменено.",
    DB_NEWER:
      "Эта база данных сохранена более новой версией приложения. Ничего не изменено. Откройте её в той версии.",
    DB_TOO_OLD:
      "Эту базу данных в последний раз открывала версия приложения до 1.4.0. Откройте её один раз в версии 1.5.0, затем обновите приложение.",
    MIGRATION_BACKUP_FAILED:
      "Обновление базы данных не началось: страховочную копию не удалось записать или проверить. Ничего не изменено. Проверьте свободное место на диске и снова откройте приложение.",
    MIGRATION_FAILED:
      "Обновление базы данных не удалось и было отменено. Ничего не изменено; предыдущая версия приложения по-прежнему открывает эту базу.",
    ROW_INVALID:
      "Сохранённая запись содержит значение, которое приложение не может прочитать. Ничего не изменено.",
    ROW_MISSING: "Запись больше не существует. Ничего не изменено.",
    SCENARIO_INVALID:
      "Сохранённый сценарий не удаётся прочитать. Ничего не изменено.",
    detailsHeading: "Затронутые записи",
    logHint:
      "Подробности в журнале приложения: ~/Library/Logs/com.bures.realestate-tracker/app.log",
  },

  // ADR 0271 (docs/decisions/wording.md).
  commandErrors: {
    BACKUP_EXISTS: (file: string) =>
      `В папке резервных копий уже есть файл ${file}, поэтому он не заменён.`,
    BACKUP_PATH_NOT_UTF8:
      "Путь к папке резервных копий содержит символы, из-за которых база данных не может записывать в неё данные.",
    BACKUP_FAILED: "Не удалось записать копию в папку резервных копий.",
    BACKUP_UNREADABLE: "Копия записана, но её не удалось открыть для проверки.",
    BACKUP_CORRUPT: "Копия записана, но не прошла проверку целостности.",
    BACKUP_MISMATCH:
      "Копия записана, но число записей в ней не совпадает с вашими данными.",
    SAVED_FILE_MISMATCH:
      "Файл записан, но при проверке после записи не совпал, поэтому не сохранён.",
    NO_FOLDER: "Нет папки, в которую можно сохранить файл.",
    NO_FILE_NAME: "Нет имени, под которым можно сохранить файл.",
  },

  // The startup error screen (ADR 0153).
  boot: {
    partialFailed: (reached: number, stoppedAt: number) =>
      `Обновление базы данных не удалось на версии ${stoppedAt}, этот шаг отменён. Предыдущие шаги выполнены, поэтому база теперь в версии ${reached}, и предыдущая версия приложения её больше не откроет.`,
    copyAt: (file: string) =>
      `Копия до обновления лежит в папке резервных копий: ${file}. Чтобы вернуться к предыдущей версии приложения, закройте приложение, переместите portfolio.db, portfolio.db-wal и portfolio.db-shm в сторону (некоторых может не быть) и положите на место portfolio.db копию этого файла, переименованную в portfolio.db.`,
    partialNew: (reached: number, stoppedAt: number) =>
      `Создание новой базы данных остановлено на версии ${stoppedAt}; база в версии ${reached} и пока не содержит данных. Попробуйте ещё раз.`,
    nextIntegrity:
      "Закройте приложение и переместите portfolio.db, portfolio.db-wal и portfolio.db-shm из папки данных (не удаляйте их; некоторых может не быть). Затем либо снова откройте приложение, которое запустится с новой базой и демонстрационным портфелем, и восстановите последнюю резервную копию JSON в Настройки → Резервная копия; либо ещё до открытия положите в папку данных копию файла до миграции из папки резервных копий, переименованную в portfolio.db.",
    nextRowInvalid:
      "«Восстановить из копии…» заменит все данные резервной копией JSON; сначала сохраняется страховочная копия текущих данных. Или сообщите о записи ниже.",
    // A save committed but the data could not be read back (ADR 0228).
    readBackFailed:
      "Последнее изменение сохранено, но данные не удалось прочитать заново.",
    // Writes queued behind it were refused; the screen lists them (ADR 0255).
    notSaved:
      "Не сохранены — эти изменения ждали очереди в тот момент. Когда приложение откроется, внесите их снова:",
    restoreBackup: "Восстановить из копии…",
    continue: "Открыть приложение",
    detailsOther: "Подробности",
    showDataFolder: "Показать папку данных",
    revealFailed:
      "Не удалось открыть папку. Она находится здесь: ~/Library/Application Support/com.bures.realestate-tracker/",
  },

  errorBoundary: {
    title: "На этом экране произошла ошибка",
    tryAgain: "Повторить",
    invalidDataTitle:
      "Часть сохранённых данных нарушает правило, нужное для расчётов",
    invalidDataBody:
      "Исправьте запись ниже; цифры на этом экране вернутся, когда она станет корректной.",
    openProperty: "Открыть объект",
    assumptionsRecord: "Допущения",
    unknownRecord: "Запись",
    leftoverBlock: (property, first, second) =>
      `${property}: ипотеки с ${first} и с ${second} начинаются с разницей не более месяца. Обычно одна из них осталась после исправления даты начала: в разделе «Финансирование» удалите ненужный блок или измените дату его начала.`,
  },

  monthsShort: [
    "янв",
    "фев",
    "мар",
    "апр",
    "май",
    "июн",
    "июл",
    "авг",
    "сен",
    "окт",
    "ноя",
    "дек",
  ],

  calendar: {
    open: "Открыть календарь",
    weekdaysShort: ["вс", "пн", "вт", "ср", "чт", "пт", "сб"],
  },

  nav: {
    dashboard: "Обзор",
    properties: "Объекты",
    projections: "Прогнозы",
    scenarios: "Сценарии",
    guide: "Справка",
    importData: "Импорт",
    settings: "Настройки",
  },

  menu: {
    about: `О программе ${APP_NAME}`,
    settings: "Настройки…",
    newProperty: "Новый объект…",
    importCsv: "Импортировать CSV…",
    exportBackup: "Экспортировать резервную копию…",
    hideSidebar: "Скрыть боковое меню",
    showSidebar: "Показать боковое меню",
    showReal: "Показать реальные значения",
    showNominal: "Показать номинальные значения",
    guide: `Справка ${APP_NAME}`,
  },

  charts: {
    table: "Таблица",
    surfaceLabel: (title: string) =>
      `${title} — график. Значения — по кнопке «Таблица».`,
    // ADR 0210: концы фиксации на графике стоимости.
    rateReset: "Смена ставки",
    rateResetNominal: "Смена ставки · долг в номинальных Kč",
  },

  shell: {
    offline: "Офлайн · локально",
    skipToContent: "Перейти к содержимому",
    backupHintNone: "Резервной копии пока нет. Экспортировать",
    backupHintOld: (days: number) =>
      `Последняя копия ${days} ${ruPlural(days, ["день", "дня", "дней"])} назад. Экспортировать`,
    dismissBackupHint: "Скрыть напоминание о копии",
    baseDate: (d) => `Начало прогноза ${d}`,
    expandSidebar: "Развернуть панель",
    collapseSidebar: "Свернуть панель",
    appearance: "Оформление",
    nominalOrReal: "Номинальные или реальные значения",
    language: "Язык",
    themeLight: "Светлая",
    themeDark: "Тёмная",
    themeSystem: "Системная",
    themeTitle: (cur, next) => `Тема: ${cur} — нажмите для ${next}`,
    themeAria: (cur, next) => `Тема: ${cur}. Переключить на ${next}`,
  },

  dashboard: {
    title: "Обзор",
    subtitleDefault: "Обзор портфеля",
    subFilter: (n, total) =>
      `${n} из ${total} ${ruPlural(total, ["объекта", "объектов", "объектов"])}`,
    asOf: (d) => `на ${d}`,
    netWorth: "Чистые активы",
    realTodayKc: " · реально (Kč на базовую дату)",
    leveredIrr: "IRR с плечом",
    portfolioLtv: "LTV портфеля",
    badgeConservative: "Консервативно",
    badgeModerate: "Средне",
    badgeHigh: "Высоко",
    portfolioDscr: "DSCR портфеля",
    badgeCoversDebt: "Покрывает долг",
    badgeThinCover: "Малый запас",
    badgeShortfall: "Дефицит",
    netYieldCap: "Чистая доходность (cap rate)",
    stripAssetsDebt: (assets, debt) => `Активы ${assets} · долг ${debt}`,
    bandHorizonCaption: (endYear, n, mode) =>
      `В ${endYear} г. · горизонт ${n} ${ruPlural(n, ["год", "года", "лет"])} · ${mode}`,
    bandMultiple: (mult) => `Множитель ${mult}`,
    bandIrrFoot: "после долга",
    stripNetCashFlow: "Чистый поток",
    perMonth: "/мес.",
    perYear: "/год",
    basisCurrent: "сейчас",
    basisProjection: (year) => `год прогноза ${year}`,
    basisOn: (d) => `на ${d}`,
    kpiAsOfGroup: (basis) => `Доходность и месячный поток, ${basis}`,
    monthlyHint: (d) =>
      `годовой темп ÷ 12, договоры аренды, действующие на ${d}`,
    monthlyHintProjection: "годовой прогноз ÷ 12",
    kpiGrossYield: "Валовая доходность",
    kpiMonthlyInflow: "Месячный приток · эффективная аренда",
    kpiMonthlyOutflow: "Месячный отток · расходы + обслуживание долга",
    projectionTitle: (n) => `${n}-летний прогноз`,
    realTerms: "Реальные значения (Kč на базовую дату)",
    nominalKc: "Номинальные Kč",
    chartValueVsDebtVsEquity: "Стоимость vs долг vs капитал",
    chartEquityChange: "Изменение капитала по годам",
    subEquityChange: "рост стоимости, покупки и долг",
    chartNetCashFlowByYear: "Чистый денежный поток по годам",
    chartRentGrossVsEffective: "Аренда — валовая vs эффективная",
    chartNoiVsDebtService: "NOI vs обслуживание долга",
    chartLoanToValue: "Отношение долга к стоимости (LTV)",
    subNetCashFlow: "зелёный плюс, красный минус",
    subLtv: "% — снижается по мере погашения долга",
    seriesValue: "Стоимость",
    seriesDebt: "Долг",
    seriesCommittedDebt: "Долг вкл. невыбранные транши",
    seriesEquity: "Капитал",
    seriesAppreciation: "Рост стоимости",
    seriesPurchases: "Покупки и строительство",
    seriesDebtPaydown: "Погашение долга",
    seriesDebtDrawn: "Выборка долга",
    seriesNetEquityChange: "Чистое изменение",
    seriesGross: "Валовая",
    seriesEffective: "Эффективная",
    seriesNoi: "NOI",
    seriesDebtService: "Обслуживание долга",
    seriesNetCashFlow: "Чистый денежный поток",
    seriesLtv: "LTV",
    kpiTitle: "Ключевые показатели",
    kpiHintNominal: "номинальные значения",
    kpiHintReal: "реальные значения (Kč на базовую дату)",
    // ADR 0208: группы ключевых показателей.
    kpiGroupReturns: "Доходность",
    kpiGroupCashFlow: "Денежный поток",
    kpiGroupDebt: "Долг",
    kpiNetWorthCagr: "CAGR чистых активов",
    kpiCumulativeCashToOwner: (n) =>
      `Накопленный денежный поток владельцу (годы 1–${n})`,
    kpiFirstCfPositiveYear: "Первый год с положительным потоком",
    kpiDebtFullyRepaid: "Долг полностью погашен",
    kpiSumPrincipalRepaid: (n) => `Σ погашенного основного долга (годы 1–${n})`,
    kpiSumPrincipalRepaidNominal: (n) =>
      `Σ погашенного основного долга (годы 1–${n}, номинально)`,
    kpiWeightedAvgRate: "Средневзвешенная ставка",
    kpiCashInvested: "Вложенные собственные средства",
    kpiCashInvestedNominal: "Вложенные собственные средства (номинально)",
    // Панель «Финансирование и ближайшие события» (ADR 0103).
    financingTitle: "Финансирование и ближайшие события",
    financingHint: (d) => `расчётные даты на ${d}`,
    financingNextReset: "Следующая смена ставки",
    financingNextResetNone: "Не предвидится",
    financingBalanceAtReset: "Долг на момент смены",
    financingBalanceAtResetNominal: "Долг на момент смены (номинально)",
    financingResettingWithin: (n) =>
      `Долг со сменой ставки в течение ${n} ${ruPlural(n, ["года", "лет", "лет"])}`,
    financingResettingWithinNominal: (n) =>
      `Долг со сменой ставки в течение ${n} ${ruPlural(n, ["года", "лет", "лет"])} (номинально)`,
    financingLoans: (n) =>
      `${n} ${ruPlural(n, ["кредит", "кредита", "кредитов"])}`,
    financingWindow: "Период смены ставки",
    financingWindowOption: (n) => `${n} г.`,
    financingTotalInterest: (n) => `Проценты всего (годы 1–${n})`,
    financingTotalInterestReal: (n) => `Проценты всего (годы 1–${n}, реально)`,
    financingInterestSaved:
      "Сэкономлено процентов досрочными платежами за оставшийся срок кредитов (номинально)",
    financingInterestSavedByProperty: "По объектам",
    financingInterestSavedNa:
      "н/д: изменение срока зависит от досрочного платежа",
    financingIn: (s) => `через ${s}`,
    financingInUnderMonth: "менее чем через месяц",
    financingNextFlag: "ближайший",
    financingNoFixationAhead: "Конца фиксации не предвидится",
    financingShowAll: (n) => `Показать все (${n})`,
    financingTimeline: (n) =>
      `Концы фиксации и другие даты в течение ${n} ${ruPlural(n, ["года", "лет", "лет"])}`,
    financingRowsNominalDisclaimer:
      "Долг на момент смены — номинальный. Даты рассчитаны по внесённым кредитам и договорам аренды. Это не сроки банка; точные даты уточните в банке.",
    financingColProperty: "Объект",
    financingColEvent: "Событие",
    financingColDate: "Дата",
    financingColIn: "Через",
    financingColDebt: "Долг на момент смены",
    financingNoLoans: "Среди выбранных объектов нет ипотеки.",
    financingEventFixationEnd: "Конец фиксации",
    financingEventLoanPayoff: "Кредит погашен",
    financingEventDevCompletion: "Конец периода только процентов (сдача)",
    financingEventLeaseEnd: "Аренда заканчивается, новая не внесена",
    financingDisclaimer:
      "Даты рассчитаны по внесённым кредитам и договорам аренды. Это не сроки банка; точные даты уточните в банке.",
  },

  // Проверка данных (ADR 0118).
  dataCheck: {
    title: "Проверка данных",
    attentionTitle: "Требует внимания",
    attentionNone: "Ничего не требует внимания.",
    defaultsTitle: "Используются значения портфеля по умолчанию",
    asOfNote: (date) => `Проверено на ${date}.`,
    show: "Показать проверку данных",
    hide: "Скрыть проверку данных",
    goTo: (section) => `Перейти к разделу «${section}»`,
    valuationStale: (age, date) =>
      `Используемой оценке ${age} (${date}). Стоимость, собственный капитал и LTV исходят из неё в том виде, как она введена: рост за время между её датой и началом прогноза не учитывается.`,
    noValuation: (price, date) =>
      `Оценка не указана, поэтому рыночной стоимостью считается цена покупки ${price}, выросшая по ставке роста стоимости с ${date}.`,
    noLease: (date) =>
      `На ${date} нет действующей аренды, поэтому арендная плата считается равной 0.`,
    leaseEnded: (date) =>
      `Аренда закончилась ${date}, а следующая не внесена. Снимок после этой даты не учитывает арендную плату; прогноз предполагает, что эта аренда продлена.`,
    leaseEnding: (date) =>
      `Аренда заканчивается ${date}, а следующая не внесена. Прогноз предполагает, что текущая аренда будет продлена.`,
    growthBoth:
      "Использует рост стоимости и индексацию аренды из допущений портфеля.",
    growthAppreciation: "Использует рост стоимости из допущений портфеля.",
    growthRentIndexation: "Использует индексацию аренды из допущений портфеля.",
    costDefaults: (fields) =>
      `Расходы на содержание используют значения портфеля по умолчанию для: ${fields}.`,
    fundingUnknown:
      "Собственные средства, внесённые при покупке, не указаны, поэтому показатель «Вложенные собственные средства» неизвестен.",
    fundingUnknownFuture:
      "Собственные средства на эту покупку не указаны, поэтому показатель «Вложенные собственные средства» неизвестен, а прогноз рассчитывает первоначальный взнос: цена минус кредит плюс указанные расходы на сделку и ремонт.",
    // ADR 0206: сгруппированная проверка данных на Обзоре.
    reviewPill: (n) => `Проверка данных — требует внимания: ${n}`,
    needAttention: (n) =>
      `${n} ${ruPlural(n, ["пункт требует", "пункта требуют", "пунктов требуют"])} внимания`,
    useDefaults: (n) =>
      `${n} ${ruPlural(n, ["пункт использует", "пункта используют", "пунктов используют"])} значения портфеля по умолчанию`,
    valuationStaleGroup: (months, n) =>
      `Используемой оценке больше ${months} ${ruPlural(n, ["месяца", "месяцев", "месяцев"])}. Стоимость, собственный капитал и LTV исходят из неё в том виде, как она введена: рост за время между её датой и началом прогноза не учитывается.`,
    noValuationGroup:
      "Оценка не указана, поэтому рыночной стоимостью считается цена покупки, выросшая по ставке роста стоимости с даты покупки.",
    leaseEndedGroup:
      "Аренда закончилась, а следующая не внесена. Снимок после даты окончания аренды не учитывает арендную плату; прогноз предполагает, что эта аренда продлена.",
    leaseEndingGroup: (months, n) =>
      `Аренда заканчивается в течение ${months} ${ruPlural(n, ["месяца", "месяцев", "месяцев"])}, а следующая не внесена. Прогноз предполагает, что текущая аренда будет продлена.`,
    fixationEndedGroup: (rate) =>
      `Фиксация закончилась, а следующий блок не введён, поэтому приложение с конца фиксации использует ставку после фиксации ${rate}. Добавьте условия новой фиксации как новый блок ипотеки.`,
    recordFunding: "Указать финансирование",
    outOfRangeSize: (value, range) =>
      `Площадь ${value} м² вне диапазона, который принимают формы (${range} м²).`,
    sizeDecimals: (value, range) =>
      `У площади ${value} м² больше одного знака после запятой; формы принимают не больше одного (${range} м²).`,
    outOfRangeFixation: (date, value, range, n) =>
      `Ипотека с ${date}: срок фиксации ${value} ${ruPlural(n, ["год", "года", "лет"])} вне диапазона, который принимают формы (${range} лет).`,
    outOfRangeTerm: (date, value, range, n) =>
      `Ипотека с ${date}: срок кредита ${value} ${ruPlural(n, ["год", "года", "лет"])} вне диапазона, который принимают формы (${range} лет).`,
    outOfRangeHorizon: (value, range, n) =>
      `Горизонт прогноза ${value} ${ruPlural(n, ["год", "года", "лет"])} вне диапазона, который принимают формы (${range} лет).`,
    leaseOverlap: (first, second) =>
      `Аренды с ${first} и с ${second} пересекаются. Аренды одной квартиры не могут пересекаться: укажите для более ранней аренды дату окончания до начала более поздней.`,
    instalmentBelowInterest: (date, instalment, interest) =>
      `Ипотека с ${date}: платёж ${instalment} не покрывает проценты за первый месяц ${interest}. До следующей смены ставки расчёты не учитывают неуплаченные проценты. Увеличьте платёж, чтобы снова сохранить этот кредит.`,
    zeroRateZeroInstalment: (date) =>
      `Ипотека с ${date}: беспроцентному кредиту со сроком нужен платёж больше 0 Kč. Увеличьте платёж, чтобы снова сохранить этот кредит.`,
  },

  properties: {
    title: "Объекты",
    subtitle: (n) => `${n} ${ruPlural(n, ["квартира", "квартиры", "квартир"])}`,
    asOf: (d) => `на ${d}`,
    asOfProjection: (d, year, period) =>
      `на ${d} (год прогноза ${year}, ${period})`,
    unitsNote: "суммы в Kč, потоки за год",
    addProperty: "Добавить объект",
    emptyTitle: "Нет объектов",
    emptyBody: "Добавьте первый объект или импортируйте данные из файлов CSV.",
    colProperty: "Объект",
    colValue: "Стоимость",
    colDebt: "Долг",
    colEquity: "Капитал",
    colLtv: "LTV",
    colNoi: "NOI /год",
    colNetCashFlow: "Чистый\u00a0денежный поток\u00a0/год",
    colDscr: "DSCR",
    badgePending: "Ожидает",
    notOwnedCell: "ещё не в собственности",
    pendingPurchaseOn: (d) => `покупка ${d}`,
    badgeInactive: "Неактивен",
    totalRow: "Итого",
    totalRowActive: "Итого по активным объектам",
    totalRowOwned: "Итого по активным объектам в собственности",
    editProperty: "Изменить объект",
    confirmDelete: (name) =>
      `Удалить ${name} и все связанные ипотеки, оценки, аренды и расходы на содержание? Это нельзя отменить.`,
  },

  propertyDetail: {
    fallbackTitle: "Объект",
    noneSelectedTitle: "Объект не выбран",
    backToProperties: "Назад к объектам",
    purchased: (d) => `куплено ${d}`,
    pendingPurchase: (d) => `ожидает — покупка ${d}`,
    notOwnedTitle: "Ещё не в собственности",
    notOwnedHint:
      "Показатели начинаются с покупки; до этого графики показывают 0.",
    notOwnedFundingLink: "См. финансирование покупки",
    asOf: (d) => `на ${d}`,
    deactivated: "деактивировано",
    deactivate: "Деактивировать",
    deactivating: "Деактивация…",
    yesDeactivate: "Да, деактивировать",
    activate: "Активировать",
    activating: "Активация…",
    deactivateTitle: "Исключить этот объект из обзоров и прогнозов",
    activateTitle: "Снова включить этот объект в обзоры и прогнозы",
    confirmDeactivate: (name) =>
      `Деактивировать ${name}? Объект будет исключён из обзоров и прогнозов до повторной активации. Данные не удаляются. Деактивация не фиксирует продажу, выручку от продажи или погашение кредита.`,
    confirmDeleteValuation: (date) => `Удалить оценку от ${date}?`,
    confirmDeleteLease: (date) => `Удалить аренду с ${date}?`,
    confirmDeleteMortgage: (date) => `Удалить ипотечный блок от ${date}?`,
    inactiveBadge: "Неактивен",
    inactiveNote: "Этот объект исключён из обзоров и прогнозов портфеля.",
    inactivePreviewNote:
      "Цифры ниже показывают его так, как если бы он был активен.",
    sizeM2: (n) => `${n} m²`,
    marketValue: "Рыночная стоимость",
    debt: "Долг",
    equity: "Капитал",
    dscr: "DSCR",
    ltv: "LTV",
    chartValueVsDebtVsEquity: "Стоимость vs долг vs капитал",
    chartNetCashFlowByYear: "Чистый денежный поток по годам",
    subMKcMode: (mode) => mode,
    seriesValue: "Стоимость",
    seriesDebt: "Долг",
    seriesCommittedDebt: "Долг вкл. невыбранные транши",
    seriesEquity: "Капитал",
    seriesNetCashFlow: "Чистый денежный поток",
    valuationsTitle: "Оценки",
    valuationsHint:
      "рыночные стоимости с датой действия — для строящегося объекта это завершённая (целевая) стоимость; пока кредит выбирается, показывается завершённая стоимость за вычетом ещё не выбранных траншей",
    addValuation: "Добавить оценку",
    colValidFrom: "Действует с",
    colValidTo: "Действует до",
    colMarketValue: "Рыночная стоимость",
    leasesTitle: "Аренды",
    leasesHint:
      "показанную аренду определяет договор, действующий на дату «На дату»; новая аренда завершает открытую аренду перед ней предыдущим днём",
    addLease: "Добавить аренду",
    colStart: "Начало",
    colEnd: "Конец",
    colMonthlyRent: "Месячная аренда",
    mortgagesTitle: "Ипотечные блоки",
    mortgagesHint: "в конце фиксации меняется ставка и пересчитывается платёж",
    addMortgage: "Добавить ипотечный блок",
    colInitialPrincipal: "Начальный долг",
    colFixation: "Фиксация",
    colTerm: "Срок",
    colRate: "Ставка",
    colInstalment: "Платёж",
    colDevelopment: "Строительство",
    yrs: (n) => `${n} ${ruPlural(n, ["год", "года", "лет"])}`,
    auto: "авто",
    tranches: (n) => `${n} ${ruPlural(n, ["транш", "транша", "траншей"])}`,
    totalLoan: (total) => `Общий кредит ${total}`,
    ioUntil: (d) => `% до ${d}`,
    instalmentHint: (years, amount) =>
      `Аннуитетный платёж на ${years} ≈ ${amount}`,
    instalmentHintDev: (base) =>
      `${base} — для суммы, выбранной при старте; пересчитывается при каждом транше и при завершении. Срок кредита обязателен.`,
    devTermNeeded:
      "Строительный кредит — укажите срок кредита в годах; он обязателен при траншах и периоде только процентов.",
    calc: "Рассчитать",
    calcTitle: (years) => `Рассчитать платёж на ${years}`,
    calcDisabled: "Сначала введите начальный долг и процентную ставку",
    fieldValidFrom: "Действует с",
    fieldValidTo: "Действует до",
    fieldMarketValue: "Рыночная стоимость",
    fieldStartDate: "Дата начала",
    fieldEndDate: "Дата окончания",
    fieldMonthlyRent: "Месячная аренда",
    fieldInitialPrincipal: "Начальный долг",
    fieldFixationYears: "Фиксация (годы)",
    fieldLoanTermYears: "Срок кредита (годы)",
    helpLoanTermYears:
      "пусто = вывести из платежа; обязательно для строительных кредитов",
    fieldInterestRate: "Годовая процентная ставка",
    fieldMonthlyInstalment: "Месячный платёж",
    fieldDraws: "График выборки",
    helpDraws:
      "Как выбирается кредит. Первая строка — сумма, выбранная в день старта; добавьте строку для каждого следующего транша. Весь кредит с самого начала входит в долг; проценты начисляются только на выбранную сумму.",
    drawnAtStart: "Выбрано при старте",
    drawnAtStartNoDate: "в день старта",
    trancheRow: (n) => `Транш ${n}`,
    addTranche: "Добавить транш",
    drawdownTotal: (total, n) =>
      `Общий кредит ${total} · ${n} ${ruPlural(n, ["транш", "транша", "траншей"])} после старта`,
    warnAfterCompletion:
      "Выбран после окончания периода только процентов; кредит снова пересчитывается при этой выборке",
    warnSameDate: "Та же дата, что у другого транша; суммы складываются",
    fieldCompletionDate: "Только проценты до (завершение)",
    helpCompletionDate:
      "до этой даты платить только проценты, затем гасить и основной долг",
    loanType: "Тип кредита",
    loanTypeStandard: "Стандартный",
    loanTypeDevelopment: "На строительство",
    loanTypeClearWarning: "Стандартный тип удалит транши и дату завершения.",
    loanTypeClearAndSwitch: "Удалить и переключить",
    loanTypeKeepDevelopment: "Оставить строительный",
    successorNote:
      "Новый блок заменяет текущий с даты своего начала (новая фиксация или рефинансирование). Приложение моделирует один активный кредит на объект.",
    successorLearnMore: "Подробнее",
    holdingCostsTitle: "Расходы на содержание",
    holdingCostsHint: "оставьте пустым для глобального значения по умолчанию",
    fieldPropertyTax: "Налог на недвижимость /год",
    fieldInsurance: "Страховка /год",
    fieldSvjMo: "SVJ /мес",
    fieldOther: "Прочее /год",
    fieldMgmtPct: "Управление (% от собранной аренды)",
    fieldMaintPct: "Обслуживание (% от договорной аренды)",
    holdingCostsSaved: "Расходы на содержание сохранены",
    // ADR 0207: the read view marks a blank field's portfolio default.
    holdingDefault: "(по умолчанию)",
    editHoldingCosts: "Изменить расходы на содержание",
    projectionTitle: (n) => `${n}-летний прогноз`,
    amortizationWarn: "Месячный платёж не погасит этот кредит к концу срока.",
    eventIssue: {
      PREPAYMENT_EXCEEDS_BALANCE: (date, requested, applied) =>
        `досрочный платёж ${requested} от ${date} больше остатка: он погашает ${applied} и закрывает кредит.`,
      PREPAYMENT_AFTER_PAYOFF: (date) =>
        `досрочный платёж от ${date} приходится на время после погашения кредита, поэтому не учитывается.`,
      PREPAYMENT_REPLACED: (date) =>
        `досрочный платёж от ${date} приходится на время после перехода к следующему блоку кредита, поэтому не учитывается.`,
      RECAST_AFTER_PAYOFF: (date) =>
        `изменение срока от ${date} приходится на время после погашения кредита, поэтому не учитывается.`,
      RECAST_REPLACED: (date) =>
        `изменение срока от ${date} приходится на время после перехода к следующему блоку кредита, поэтому не учитывается.`,
      RECAST_INSTALMENT_BELOW_INTEREST: (date) =>
        `новый платёж с ${date} не покрывает проценты, поэтому условия кредита не меняются.`,
      RECAST_TERM_CAPPED: (date) =>
        `новый платёж с ${date} вышел бы за наибольший допустимый срок, поэтому кредит пересчитывается на этот срок.`,
      PREPAYMENT_TERM_NOT_SHORTENED: (date) =>
        `досрочный платёж от ${date} не сокращает срок: при ставке следующего платежа сохранённый ежемесячный платёж не погасит кредит к концу срока, поэтому срок не меняется.`,
    },
    drawdownTitle: "Выборка",
    drawdownTitleFrom: (date) => `Выборка · с ${date}`,
    drawdownProgress: (drawn, total, pct) =>
      `Выбрано ${drawn} из ${total} (${pct})`,
    drawdownFull: (total) => `Выбрано полностью: ${total}`,
    drawdownIoEnd: (date) => `Только проценты до ${date}`,
    drawdownNote:
      "Транш считается выбранным, когда его дата не позже даты в поле «На дату»; показатели долга учитывают его со следующей даты платежа. Весь кредит с самого начала входит в долг; проценты начисляются только на выбранную сумму.",
    drawdownTable: "Все транши",
    colDraw: "Транш",
    drawStatus: {
      drawn: "Выбрано",
      ahead: "Ещё не выбрано",
      cancelled: "Не выбрано — заменено",
    },
    loanSummaryTitle: "Прогноз по кредиту",
    loanSummaryHint: "по кредитам, досрочным платежам и изменениям срока",
    loanPayoff: "Расчётное погашение",
    loanPayoffNone: "Погашен",
    interestSaved:
      "Сэкономлено процентов досрочными платежами за оставшийся срок кредита (номинально)",
    interestSavedNa: "н/д: изменение срока зависит от досрочного платежа",
    remainingTerm: "Оставшийся срок",
    // ADR 0224: the figure row with no reset ahead.
    outlookNextResetNone: "Не предвидится",
    outlookResetsTitle: "Окончания фиксации по блокам кредита",
    colFixationEnd: "Конец фиксации",
    colBalanceAtReset: "Долг на момент смены ставки (номинально)",
    colStatus: "Статус",
    outlookStatus: {
      nextReset: "Следующая смена ставки",
      upcoming: "Предстоит",
      passed: "Фиксация закончилась",
      replaced: "Заменён более поздним кредитом",
      repaid: "Погашен до конца фиксации",
      floating: "Плавающая ставка",
    },
    loanSummaryNote:
      "Даты погашения и окончания фиксации расчётные, это не сроки от банка, а долг на момент смены ставки номинальный. Экономия процентов сравнивает кредит с досрочными платежами и без них за весь оставшийся срок.",
    loanFrom: (date) => `Кредит от ${date}:`,
    monthsCount: (n) => `${n} ${ruPlural(n, ["месяц", "месяца", "месяцев"])}`,
    maturityPaysOff: (instalment, implied) =>
      `Платёж ${instalment} погашает кредит ${implied},`,
    maturityAfter: (months, contract) =>
      `через ${months} после срока по договору ${contract}.`,
    maturityBefore: (months, contract) =>
      `за ${months} до срока по договору ${contract}.`,
    maturityCheck: "Проверьте платёж или дату погашения.",
    fixationEnded: (end, rate) =>
      `Фиксация закончилась ${end}, а следующий блок не введён, поэтому приложение с этого момента использует ставку после фиксации ${rate}. Добавьте условия новой фиксации как новый блок ипотеки.`,
    fixationEndedUntil: (end, until, rate) =>
      `Фиксация закончилась ${end}, а следующий блок начинается только ${until}, поэтому приложение использует ставку после фиксации ${rate} с ${end} по ${until}. Добавьте условия на этот период как блок ипотеки.`,
    fieldPrepayments: "Досрочные платежи",
    helpPrepayments:
      "Досрочное погашение основного долга на дату. Снижение платежа сохраняет срок; сокращение срока сохраняет платёж. Комиссия оплачивается из собственных средств и долг не уменьшает.",
    fieldRecasts: "Изменения срока",
    helpRecasts:
      "С указанной даты кредит идёт до новой даты погашения или с новым платежом.",
    eventDate: "Дата",
    eventAmount: "Сумма",
    eventEffect: "Способ",
    eventEffectLowerInstalment: "Снизить платёж",
    eventEffectShortenTerm: "Сократить срок",
    eventFee: "Комиссия (необязательно)",
    eventMode: "Изменение",
    eventModeMaturity: "Новая дата погашения",
    eventModeInstalment: "Новый платёж",
    eventMaturity: "Дата погашения",
    eventInstalment: "Платёж",
    eventAddPrepayment: "Добавить досрочный платёж",
    eventAddRecast: "Добавить изменение срока",
    eventPrepaymentRow: (n) => `Досрочный платёж ${n}`,
    eventRecastRow: (n) => `Изменение срока ${n}`,
    eventRemove: (row) => `Удалить: ${row}`,
    fieldContractMaturity: "Дата погашения по договору",
    helpContractMaturity:
      "из договора; пусто — не проверяется; не используется для строительного кредита",
    amortizationWarnExpected: "Ожидаемый платёж ≈",
    // Section nav (ADR 0107)
    sectionNavLabel: "Разделы объекта",
    sectionOverview: "Обзор",
    sectionRecords: "Записи",
    sectionFinancing: "Финансирование",
    sectionHolding: "Расходы на содержание",
    sectionProjection: "Прогноз",
    sectionAmortization: "График платежей",
    // Acquisition section (ADR 0119 §9)
    sectionAcquisition: "Приобретение",
    acqTitle: "Финансирование покупки",
    acqHint: "как указано, номинально",
    acqPrice: "Цена покупки",
    acqTransactionCosts: "Расходы на сделку",
    acqInitialWorks: "Первоначальный ремонт",
    acqUses: "Использование (цена + расходы + ремонт)",
    acqCashInvested: "Вложенные собственные средства",
    acqLoan: "Кредит на покупку",
    acqLoanNone: "Нет",
    acqSources: "Источники (собственные средства + кредит)",
    acqGapShort: (amount) =>
      `Указанные источники не покрывают использование на ${amount}. Проверьте собственные средства, расходы и ремонт или кредит.`,
    acqGapOver: (amount) =>
      `Указанные источники превышают использование на ${amount}. Проверьте собственные средства, расходы и ремонт или кредит.`,
    acqNote:
      "— означает «не указано»; использование учитывает только указанные расходы и ремонт. Кредит на покупку — первый кредитный блок, если он начинается не позднее чем через 90 дней после покупки, или кредит на строительство независимо от даты начала. Суммы задаются в «Изменить объект».",
    acqRecordedNote: (note) => `Примечание: ${note}`,
    // ADR 0209: раздел, пока известна только цена покупки.
    acqEmpty: (price, loan) =>
      `Цена покупки ${price} · ${loan ? `кредит на покупку ${loan}` : "без кредита на покупку"} · расходы на сделку, ремонт и собственные средства не указаны.`,
    acqRecordFundingOpens:
      "Открывает окно «Изменить объект» с открытым разделом «Приобретение».",
    showAmortization: (n) =>
      `Показать график платежей (${n} ${ruPlural(n, ["платёж", "платежа", "платежей"])})`,
    hideAmortization: "Скрыть график платежей",
    amortizationTitle: "График платежей",
    amortizationMonths: (n) =>
      `${n} ${ruPlural(n, ["месяц", "месяца", "месяцев"])}`,
    amColMonth: "Месяц",
    amColDate: "Дата платежа",
    amColRate: "Ставка",
    amColInstalment: "Платёж",
    amColInterest: "Проценты",
    amColPrincipal: "Осн. долг",
    amColDrawn: "Выбрано",
    amColRefinanced: "Разница при рефинансировании",
    amColPrepaid: "Досрочно погашено",
    amColPrepaymentFee: "Комиссия за досрочный платёж",
    amColEndBalance: "Конечный остаток",
  },

  assumptions: {
    scenariosHint:
      "Это базовые значения для всех экранов. Переопределите их для анализа «что если» в разделе Сценарии.",
    saved: "Допущения сохранены — прогнозы обновлены",
    driversTitle: "Рыночные и прогнозные параметры",
    defaultsTitle: "Значения расходов по умолчанию",
    defaultsHint: "используются, когда у объекта поле оставлено пустым",
    baseDate: "Базовая дата",
    baseDateHelp:
      "Начало прогноза (год 0) и ценовая база реальных значений. Текущие цифры следуют дате «На дату», по умолчанию сегодня.",
    horizon: "Горизонт",
    appreciation: "Рост стоимости в год",
    rentIndexation: "Индексация аренды в год",
    inflation: "Инфляция (CPI) в год",
    vacancy: "Резерв на простой",
    postFixationReset: "Ставка после фиксации",
    sellingCost: "Расходы на продажу в конце горизонта",
    sellingCostHelp:
      "Комиссия агента и юридические расходы при продаже в конце горизонта, в процентах от стоимости. Учитываются только в IRR с плечом; чистые активы остаются стоимостью минус долг.",
    propertyTax: "Налог на недвижимость /год",
    insurance: "Страховка /год",
    svj: "SVJ / фонд ремонта /мес",
    other: "Прочее /год",
    mgmt: "Управление (% от собранной аренды)",
    maint: "Обслуживание (% от договорной аренды)",
  },

  settings: {
    title: "Настройки",
    subtitle: "Допущения и резервная копия данных",
    tabs: {
      assumptions: "Допущения",
      backup: "Резервная копия",
    },
  },

  projections: {
    title: "Прогнозы",
    subtitle: (lens) => `Год за годом · ${lens}`,
    realTerms: "реальные значения",
    realTermsDated: (d) => `реальные значения (Kč на начало прогноза ${d})`,
    nominalKc: "номинальные Kč",
    periodNote: "потоки за год, остатки на конец года",
    yearSpan: (from, to) =>
      `годы прогноза ${from}\u00A0–\u00A0${to}, по году окончания`,
    portfolio: "Портфель",
    entity: "Портфель или объект",
  },

  scenarios: {
    plusPp: (n) => `+${n} п. п.`,
    title: "Сценарии",
    subtitle: "Допущения «что если» — База это ваш сохранённый портфель",
    addScenario: "Добавить сценарий",
    base: "База",
    savedAssumptions: "сохранённые допущения",
    noOverrides: "без изменений",
    presetsTitle: "Стресс-пресеты",
    presetsHint: (years) =>
      `Один клик сохраняет сценарий. Шоки ставок и инфляции длятся ${years} г., затем спадают; обвал цен постоянный.`,
    addFromPreset: "Добавить из пресета",
    comparedOf: (n, max) => `в сравнении ${n} из ${max}`,
    atStart: "Начало",
    atStartTitle: (date) => `В начале прогноза (${date})`,
    rateShockAtRefix: "Шок ставки в конце фиксации",
    inflationShock: "Шок инфляции",
    priceCrash: "Обвал цен",
    crashWhen: "Когда",
    rateForYears: (label, years) => `Ставки ${label} на ${years} г.`,
    inflForYears: (label, years) => `Инфляция ${label} на ${years} г.`,
    crashTitle: (label, suffix) => `Обвал цен ${label}${suffix}`,
    crashAt: (label) => ` @ ${label}`,
    combined: "Комбинированные",
    mild: "Умеренный",
    severe: "Жёсткий",
    combinedTitle: (level, parts) => `${level}: ${parts}`,
    addedScenario: (name) => `Добавлено «${name}»`,
    duplicatedScenario: (name) => `Дублировано «${name}»`,
    copyName: (name) => `${name} (копия)`,
    alreadySaved: (name) => `Уже сохранено: «${name}»`,
    addedCompareFull: (name, max) =>
      `Добавлено «${name}». В сравнении уже ${max} ${ruPlural(max, ["сценарий", "сценария", "сценариев"])} — снимите отметку с одного, чтобы показать его.`,
    duplicatedCompareFull: (name, max) =>
      `Дублировано «${name}». В сравнении уже ${max} ${ruPlural(max, ["сценарий", "сценария", "сценариев"])} — снимите отметку с одного, чтобы показать копию.`,
    confirmDelete: (name: string) =>
      `Удалить сценарий «${name}»? Это действие нельзя отменить.`,
    deletedScenario: (name) => `Удалено «${name}»`,
    listTitle: "Сценарии",
    listHint: (max) =>
      `Отметьте до ${max} ${ruPlural(max, ["сценария", "сценариев", "сценариев"])} для сравнения. База идёт дополнительно и не считается.`,
    duplicate: "Дублировать",
    emptyList:
      "Пока нет сохранённых сценариев — используйте пресет или «Добавить сценарий».",
    compareTitle: "Сравнение",
    nothingSelectedTitle: "Ничего не выбрано",
    nothingSelectedBody: "Отметьте Базу и/или сценарии выше для сравнения.",
    keyFiguresTitle: "Ключевые цифры",
    keyFiguresHint: "номинальные Kč",
    keyFiguresHintReal: "в реальном выражении (Kč на базовую дату)",
    chartNetWorth: "Чистые активы (капитал)",
    chartNetCashFlow: "Чистый денежный поток по годам",
    chartLtv: "Отношение долга к стоимости (LTV)",
    subPct: "%",
    kpiStartingEquity: "Начальный капитал",
    kpiNetWorthDeltaVsBase: "Δ чистых активов к Базе (без денежных средств)",
    viewValues: "Значения",
    viewDeltaVsBase: "Δ к Базе",
    viewToggleLabel: "Показать значения или разницу с Базой",
    deltaYears: (n) => (n > 0 ? `+${n} г.` : n < 0 ? `−${-n} г.` : "0 г."),
    deltaNoBaseValue: "У Базы нет значения",
    rebasedReturnsFootnote: (names: string) =>
      `Доходность для ${names} считается от более низкого начального капитала после обвала цен; ваш убыток показывают Δ чистых активов к Базе и накопленный ДП владельцу.`,
    levelNotApplied: (scenario, names) =>
      `${scenario} – уровень не применяется к: ${names} (собственный темп роста)`,
    kpiNetWorthNominal: "Чистые активы (номинальные)",
    kpiNetWorthReal: "Чистые активы (реальные)",
    kpiNetWorthMultiple: "Множитель чистых активов",
    kpiCagrNominal: "CAGR (номинальный)",
    kpiCagrReal: "CAGR (реальный)",
    kpiCumulativeCashToOwner: "Накопленный ДП владельцу",
    kpiLeveredIrrNominal: "IRR с плечом (номинальный)",
    kpiLeveredIrrReal: "IRR с плечом (реальный)",
    kpiFirstCfPositiveYear: "Первый год положительного ДП",
    kpiDebtFreeYear: "Год без долга",
    sumAppreciation: (v) => `рост стоимости ${v}`,
    sumRentIndex: (v) => `индексация аренды ${v}`,
    sumVacancy: (v) => `простой ${v}`,
    sumResetRate: (v) => `ставка после фиксации ${v}`,
    sumInflation: (v) => `инфляция ${v}`,
    sumInflationShock: (v, years) => `инфляция ${v} п. п. на ${years} г.`,
    sumRateShock: (v, years) => `ставки ${v} п. п. на ${years} г.`,
    reachHits: (n, m, years) =>
      `затрагивает ${n} из ${m} ${ruPlural(m, ["кредита", "кредитов", "кредитов"])} (конец фиксации ${years})`,
    reachNone:
      "ни у одного кредита фиксация не заканчивается в окне шока, поэтому без эффекта",
    notCompared: (name) =>
      `Не включено в сравнение: у «${name}» значение вне допустимого диапазона. Измените или удалите его в списке.`,
    sumValueShock: (v, atYear) =>
      `стоимость −${v}${atYear ? ` @ год${atYear}` : ""}`,
    editTitle: (name) => `Изменить «${name}»`,
    newTitle: "Добавить сценарий",
    formHint: "пусто = наследовать Базу",
    name: "Название",
    namePlaceholder: "напр. Рецессия",
    inherit: "наследовать",
    baseValue: (v) => `База ${v}`,
    fieldAppreciation: "Рост стоимости в год",
    fieldRentIndexation: "Индексация аренды в год",
    fieldVacancy: "Резерв на простой",
    fieldPostFixationReset: "Ставка после фиксации",
    fieldInflation: "Инфляция в год",
    fieldInflationShock: "Шок инфляции",
    fieldRateShock: "Шок ставки в конце фиксации",
    fieldValueCrash: "Обвал стоимости",
    forYears: "…на годы",
    atYear: "…в году",
    ppSuffix: "п. п.",
    shockHelp:
      "Временно, затем спадает. Добавляет процентные пункты: +2 п. п. превращают 4,5 % в 6,5 %.",
    rateShockHelp:
      "Начинается с конца фиксации каждого кредита (плавающий кредит: Сегодня), затем спадает. Добавляет процентные пункты: +2 п. п. превращают 4,5 % в 6,5 %.",
    permanentCorrection: "постоянная коррекция",
    // Группы формы (ADR 0102)
    groupLevels: "Постоянные уровни",
    groupLevelsHelp:
      "Заменяют значение Базы на весь прогноз. Объект с собственным темпом роста сохраняет его.",
    groupShocks: "Временные шоки",
    groupShocksHelp:
      "Добавляются к уровню на заданное число лет, затем возвращаются к тренду.",
    groupCrash: "Разовое падение цен",
    groupCrashHelp:
      "Однократно снижает стоимость всех объектов в выбранном году; рост продолжается с более низкой стоимости. Введите снижение положительным числом: 20 = стоимость падает на 20 %.",
    defaultYears: (n) => `по умолчанию ${n}`,
    zeroIsStart: (date) => `0 = начало прогноза (${date})`,
    none: "нет",
  },

  importPage: {
    title: "Импорт",
    subtitle: "Импорт данных портфеля из CSV файлов",
    propertiesTitle: "Объекты",
    valuationsTitle: "Оценки",
    rentsTitle: "Аренды / договоры",
    mortgagesTitle: "Ипотеки",
    filesTitle: "Файлы для импорта",
    chooseFile: "Выбрать файл…",
    chooseFileFor: (type) => `Выбрать файл — ${type}`,
    reuploadShort: "Загрузить заново…",
    reuploadFor: (type, name) => `Загрузить заново файл — ${type}, ${name}`,
    templateFor: (type) => `Скачать шаблон — ${type}`,
    dropOnRow: "Перетащите CSV файл на его строку.",
    rowsReady: (n) =>
      `${n} ${ruPlural(n, ["строка готова", "строки готовы", "строк готово"])}`,
    errorsBadge: (n) => `${n} ${ruPlural(n, ["ошибка", "ошибки", "ошибок"])}`,
    errorsTableName: (type, n) =>
      `${type}: ${n} ${ruPlural(n, ["ошибка", "ошибки", "ошибок"])}`,
    noDataRows: "Нет строк с данными",
    colRow: "Строка",
    colField: "Поле",
    colError: "Ошибка",
    colCurrent: "Текущее значение",
    colNew: "Новое значение",
    importTitle: "Импорт",
    fixErrors: "Исправьте все ошибки выше перед импортом.",
    importSelected: "Импортировать выбранные файлы",
    importing: "Импорт…",
    importComplete: "Импорт завершён",
    reportTitle: "Отчёт об импорте",
    willAdd: (n) => `Будет добавлено: ${n}`,
    willUpdate: (n) => `Будет обновлено: ${n}`,
    added: (n) => `Добавлено: ${n}`,
    updated: (n) => `Обновлено: ${n}`,
    unchangedCount: (n) => `Без изменений: ${n}`,
    importScope: (total, added, updated) =>
      `Импортировать ${total} ${ruPlural(total, ["запись", "записи", "записей"])} (новых: ${added}, обновлений: ${updated})`,
    nothingToImport: "Все записи в этих файлах уже актуальны.",
    confirmOverwrite: (n, total) =>
      `Перезаписать ${n} и импортировать ${total} ${ruPlural(total, ["запись", "записи", "записей"])}`,
    confirmOverwriteMsg: (n) =>
      `Импорт изменит ${n} ${ruPlural(n, ["существующую запись", "существующие записи", "существующих записей"])}. Проверьте изменения выше.`,
    confirmReplaceMsg: (n) =>
      `${n} ${ruPlural(n, ["новый блок кредита отменяет", "новых блока кредита отменяют", "новых блоков кредита отменяют"])} сохранённые события предыдущего блока. Проверьте их выше.`,
    confirmReplace: "Всё равно импортировать",
    replacedEvent: (issue) => `Предыдущий блок кредита: ${issue}`,
    noEffectNote:
      "Начинается раньше действующего блока кредита, поэтому график платежей его не использует. Он всё же может считаться кредитом на покупку.",
    storedEventKind: {
      prepayments: "досрочный платёж",
      recasts: "изменение срока",
      draws: "транш",
    },
    errStoredEvent: (event, date, rule) =>
      `${rule} — сохранённая запись «${event}» от ${date}. Она задаётся в форме ипотеки объекта, а не в CSV: сначала измените или удалите её там либо оставьте в этом файле прежнее значение.`,
    errRequired: "Обязательно",
    errInvalidDate: (v) => `Неверная дата «${v}» — используйте YYYY-MM-DD`,
    errInvalidNumber: (v) => `Неверное число «${v}»`,
    errInvalidInteger: (v) => `Неверное целое «${v}»`,
    errInvalidBoolean: (v) =>
      `Неверное логическое «${v}» — используйте true/false, yes/no или 1/0`,
    errUnknownProperty: (v) => `Неизвестный объект «${v}»`,
    errInstalmentRequired:
      "Обязательно (или укажите loan_term_years для авторасчёта)",
    errImpossibleDate: (v) => `«${v}» — несуществующая календарная дата`,
    errEarlyDate: (v, floor) =>
      `«${v}» раньше ${floor} — самой ранней даты, которую принимает приложение; проверьте год на опечатку`,
    errDecimalComma: (v) =>
      `В «${v}» десятичная запятая — пишите числа с десятичной точкой и без пробелов (например, 4800000.40)`,
    errNegativeAmount: (v) => `Сумма «${v}» не может быть отрицательной`,
    errRateOutOfRange: (v) =>
      `Ставка «${v}» должна быть долей от нуля до единицы — 3,9 % пишите как 0.039`,
    errNotPositive: (v) =>
      `«${v}» — срок кредита должен быть не меньше одного года`,
    errDuplicateKey: (firstRow) =>
      `Повтор строки ${firstRow} — каждая запись может встречаться в файле только один раз`,
    errMalformedRow: (expected, found) =>
      `В этой строке ${found} ${ruPlural(found, ["столбец", "столбца", "столбцов"])}, в заголовке ${expected}`,
    errBadQuotes: "Незакрытые кавычки в этой строке",
    errDuplicateHeader: (name: string) =>
      `Столбец ${name} встречается в заголовке несколько раз.`,
    errNotUtf8:
      "Файл не в кодировке UTF-8 (вероятно, Windows-1250 из Excel) — сохраните его как «CSV UTF-8»",
    errSemicolon:
      "Файл разделён точками с запятой — сохраните его как «CSV UTF-8 (разделители — запятые)»",
    errFileTooLarge: (limitMb) => `Файл больше ${limitMb} МБ`,
    errTooManyRows: (limit) =>
      `В файле больше ${limit.toLocaleString("ru")} строк данных`,
    importRefused:
      "Ничего не импортировано. Исправьте эти строки и повторите импорт:",
    importFailed: (detail) =>
      `Импорт не удался и был отменён — ничего не импортировано. (${detail})`,
    previewFailed: (detail) =>
      `Не удалось сверить файлы с сохранёнными данными, поэтому импорт пока невозможен. (${detail})`,
    templateFailed: (detail) => `Не удалось сохранить шаблон. (${detail})`,
    colFile: "Файл",
    wholeFile: "Файл",
  },

  backup: {
    exportTitle: "Экспорт копии",
    exportHint:
      "Сохраняет все объекты, ипотеки, оценки, аренды, допущения и сценарии",
    exportBody:
      "Экспортирует весь портфель в версионированный JSON файл. Используйте для снимка перед крупными изменениями.",
    exportButton: "Экспортировать копию…",
    lastBackup: (date: string, ago: string) =>
      `Последняя копия: ${date} (${ago})`,
    noBackupYet: "Резервная копия ещё не экспортировалась",
    agoToday: "сегодня",
    agoDays: (n: number) =>
      `${n} ${ruPlural(n, ["день", "дня", "дней"])} назад`,
    agoWeeks: (n: number) =>
      `${n} ${ruPlural(n, ["неделю", "недели", "недель"])} назад`,
    agoMonths: (n: number) =>
      `${n} ${ruPlural(n, ["месяц", "месяца", "месяцев"])} назад`,
    offDevice: "Храните копию не только на этом Mac.",
    folderHint:
      "Страховочные копии, сохранённые перед восстановлением, перед удалением примера и перед обновлением приложения, лежат в папке backups внутри папки данных.",
    exporting: "Экспорт…",
    restoreTitle: "Восстановить из копии",
    restoreHint: "Перезаписывает все текущие данные",
    restoreBody:
      "Выберите ранее экспортированный JSON файл для восстановления. Перед перезаписью автоматически сохранится страховочная копия текущих данных.",
    chooseFile: "Выбрать файл копии…",
    restoreFrom: (file) => `Восстановить из ${file}?`,
    restoreWarning:
      "Это перезапишет все текущие данные (объекты, ипотеки, оценки, аренды, допущения и сценарии). Сначала будет сохранена страховочная копия текущих данных.",
    restoreNow: "Восстановить сейчас",
    warnOutOfRange: (n) =>
      `В резервной копии ${n} ${ruPlural(n, ["значение", "значения", "значений"])}, ${ruPlural(n, ["которое", "которые", "которые"])} формы не принимают. Приложение использует ${n === 1 ? "его" : "их"} в расчётах, а Проверка данных покажет ${n === 1 ? "его" : "их"} после восстановления. Всё равно восстановить?`,
    warningsTitle: "Значения, которые формы не принимают",
    restoreAnyway: "Всё равно восстановить",
    restoring: "Восстановление…",
    errorTitle: "Ошибка",
    savedTo: (file) => `Копия сохранена в ${file}`,
    downloaded: "Копия скачана",
    restored: (file) =>
      `Портфель восстановлен. Прежние данные сохранены как ${file} в папке backups рядом с базой данных.`,
    exportFailed: (detail) =>
      `Не удалось сохранить резервную копию. (${detail})`,
    safetyBackupFailed: (detail) =>
      `Восстановление прервано: не удалось сохранить страховочную копию текущих данных, ничего не изменено. (${detail})`,
    restoreFailed: (detail) =>
      `Восстановление не удалось и было отменено — текущие данные не изменены. (${detail})`,
    backupDate: (date) => `Экспортировано ${date}`,
    olderVersion:
      "Создано более старой версией приложения; при восстановлении будет обновлено.",
    holds: "Файл содержит:",
    tables: {
      properties: "Объекты",
      mortgage_blocks: "Ипотеки",
      valuations: "Оценки",
      leases: "Аренды",
      holding_costs: "Расходы на содержание",
      assumptions: "Допущения",
      scenarios: "Сценарии",
    },
    errTooLarge: (limitMb) =>
      `Файл больше ${limitMb} МБ, значит это не резервная копия этого приложения.`,
    errNotJson: "Файл не является резервной копией в формате JSON.",
    errInvalid: (detail) =>
      `Файл не является корректной резервной копией этого приложения. (${detail})`,
    errUnreadable: (detail) =>
      `Не удалось прочитать файл. Проверьте, что диск подключён, а файл загружен. (${detail})`,
    errNewer: (detail) =>
      `Эта копия создана более новой версией приложения (${detail}). Восстановите её в той версии.`,
    errRowsInvalid:
      "В копии есть записи, которые приложение не может восстановить. Ничего не изменено. Затронутые записи:",
    colTable: "Таблица",
    colRecord: "Запись",
    colColumn: "Столбец",
    colProblem: "Проблема",
    issueUnreadable: "Значение не читается",
    issueDuplicate: "Повторяет более раннюю запись",
    issueMissingAssumptions:
      "Файл должен содержать ровно одну запись допущений",
  },

  sample: {
    banner: "Вы смотрите демонстрационный портфель с вымышленными квартирами.",
    clearAction: "Удалить пример и начать свой",
    keepExploring: "Продолжить знакомство",
    dialogTitle: "Удалить демонстрационный портфель?",
    dialogDeletes:
      "Будут удалены три демонстрационные квартиры и все записи по ним — ипотеки, оценки, аренды и расходы, — включая добавленные вами.",
    dialogKeeps:
      "Объекты, которые вы добавили сами, ваши допущения и сценарии сохранятся.",
    dialogBackup:
      "Сначала будет сохранена страховочная копия всех текущих данных в папке backups рядом с базой данных.",
    confirm: "Удалить пример",
    clearing: "Удаление…",
    cleared: (file) =>
      `Пример удалён. Прежние данные сохранены как ${file} в папке backups рядом с базой данных.`,
    safetyBackupFailed: (detail) =>
      `Ничего не удалено: не удалось сохранить страховочную копию текущих данных. (${detail})`,
    clearFailed: (detail) =>
      `Удалить пример не удалось, изменения отменены — ваши данные не изменены. (${detail})`,
    panelTitle: "Демонстрационный портфель",
    panelBody:
      "Удалите демонстрационные квартиры, чтобы начать свой портфель. Объекты, добавленные вами, сохранятся.",
    loadHint: "Вымышленные квартиры, чтобы опробовать приложение",
    loadBody:
      "Загрузите три вымышленные квартиры с ипотеками, арендой и расходами. Ваши допущения не изменятся.",
    loadAction: "Загрузить демонстрационный портфель",
    loading: "Загрузка…",
    loaded:
      "Демонстрационный портфель загружен. Удалить его можно здесь или из баннера.",
    errNotEmpty:
      "Пример загружается только в пустой портфель. Ничего не добавлено.",
    loadFailed: (detail) =>
      `Загрузить пример не удалось, изменения отменены — ничего не добавлено. (${detail})`,
    gettingStartedTitle: "С чего начать",
    stepAssumptions: "Задайте допущения",
    stepAddProperty: "Добавьте объект",
    stepDetails: "Добавьте ипотеку, аренду и расходы",
    stepReview: "Просмотрите прогнозы",
    stepBackup: "Экспортируйте резервную копию",
  },
  xlsx: {
    exportToExcel: "Экспорт в Excel",
    exported: (name) => `Экспортировано ${name}`,
    exportFailed: (detail) => `Ошибка экспорта (${detail})`,
    // Excel sheet names: ≤ 31 characters, none of []:*?/\.
    sheetNames: {
      projection: "Прогноз",
      amortization: "График платежей",
      compareKeyFigures: "Ключевые цифры",
      compareNetWorth: "Чистые активы",
      compareNetCashFlow: "Чистый денежный поток",
      compareLtv: "LTV",
    },
    metric: "Показатель",
  },

  forms: {
    required: "Обязательно",
    invalidHint: {
      date: "Введите дату не ранее 01.01.1900 в формате dd.mm.yyyy",
      money:
        "Введите сумму 0 или больше, например 1 250 000 (тысячи разделяйте пробелом)",
      pct: "Введите процент, например 4,5",
      int: "Введите целое число, например 25",
      size: "Введите число не более чем с одним знаком после запятой, например 54,5",
      prepayments:
        "Проверьте отмеченные строки: дата в формате dd.mm.yyyy, сумма больше 0 и комиссия 0 или больше",
      recasts:
        "Проверьте отмеченные строки: дата в формате dd.mm.yyyy и новая дата погашения или платёж больше 0",
      draws:
        "Проверьте отмеченные строки: дата в формате dd.mm.yyyy и сумма больше 0",
    },
    /** A bounded whole-number field (ADR 0075). */
    positiveAmount:
      "Введите сумму больше 0, например 500 000 (тысячи разделяйте пробелом)",
    intRange: (min: string, max: string) =>
      `Должно быть целым числом от ${min} до ${max}`,
    sizeRange: (min: string, max: string) =>
      `Должно быть числом от ${min} до ${max} не более чем с одним знаком после запятой`,
    datePlaceholder: "dd.mm.yyyy",
    defaultPlaceholder: "по умолчанию",
  },

  propertyForm: {
    addTitle: "Добавить объект",
    editTitle: "Изменить объект",
    name: "Название",
    address: "Адрес",
    type: "Тип",
    typeHelp: "напр. 1 спальня, 2 спальни",
    size: "Площадь (m²)",
    garage: "Гараж",
    garageYes: "Да",
    purchaseDate: "Дата покупки",
    purchasePrice: "Цена покупки",
    appreciationOverride: "Своя ставка роста",
    rentIndexOverride: "Своя индексация аренды",
    overrideHelp: "Оставьте пустым для глобального значения из Допущений",
    errNameExists: "Объект с таким названием уже существует",
    errExtrasLoad:
      "Не удалось загрузить адрес и гараж. Закройте форму и откройте её снова.",
    acquisitionSection: "Приобретение (необязательно)",
    acquisitionHelp:
      "Как была профинансирована покупка. Пустая сумма неизвестна; 0 — это сумма. Для объекта, купленного после начала прогноза, собственные средства — его первоначальный взнос.",
    ownCash: "Собственные средства",
    ownCashHelp:
      "Все собственные деньги, внесённые при покупке, включая расходы и ремонт",
    transactionCosts: "Расходы на сделку",
    transactionCostsHelp: "Риелтор, юрист, кадастр, оценка и подобные сборы",
    initialWorks: "Первоначальный ремонт",
    initialWorksHelp:
      "Ремонт или обстановка, оплаченные при покупке или сразу после неё",
    fundingNote: "Примечание о финансировании",
    unknownPlaceholder: "неизвестно",
  },

  projGrid: {
    /** One-letter "year" prefix for "Y5 · 2031" labels. */
    yearPrefix: "Г",
    year: "Год",
    opening: "начало",
    period: "Период",
    value: "Стоимость",
    purchases: "Покупки и строительство",
    debt: "Долг",
    undrawn: "Не выбрано",
    equity: "Капитал",
    ltv: "LTV",
    grossRent: "Валовая аренда",
    effective: "Эффективная",
    holding: "Расходы",
    noi: "NOI",
    interest: "Проценты",
    principal: "Осн. долг",
    debtSvc: "Обсл. долга",
    draws: "Новый долг",
    refinanced: "Разница при рефинансировании",
    prepaid: "Досрочно погашено",
    prepaymentFees: "Комиссии за досрочные платежи",
    netCf: "Чистый ДП",
    cashToOwner: "ДП владельцу",
    dscr: "DSCR",
    caption: "Прогноз по годам",
  },

  about: {
    title: "О приложении",
    subtitle: APP_NAME,
    version: (v: string) => `Версия ${v}`,
    tagline: "Локальный трекер вашего портфеля арендных квартир.",

    appTitle: "Что умеет приложение",
    appBody:
      "Отслеживайте свои арендные квартиры в одном месте: текущую стоимость, долг и капитал, аренду, расходы на содержание и денежный поток. Приложение строит прогноз в номинальном и реальном выражении на выбранный горизонт (по умолчанию 30 лет), показывает показатели LTV, DSCR, доходности и IRR и позволяет проверять портфель сценариями «что если».",
    formatsNote:
      "Язык меняет только текст интерфейса. Суммы всегда указаны в чешских кронах (Kč) в чешском формате чисел и дат.",

    privacyTitle: "Приватность по умолчанию",
    privacyBody:
      "Всё работает офлайн на вашем Mac. Портфель хранится в локальной базе SQLite — без аккаунтов, без облака, без аналитики. Ваши данные никогда не покидают устройство.",

    developerTitle: "Разработчик",
    developerName: "Vlastimil Bureš",
    feedbackLabel: "Обратная связь",
    feedbackText: "github.com/vlastimilbures/real-estate-tracker/issues",
    sourceLabel: "Исходный код",
    sourceText: "github.com/vlastimilbures/real-estate-tracker",
    limitsLabel: "Ограничения модели",
    limitsText:
      "github.com/vlastimilbures/real-estate-tracker/blob/main/docs/model-limitations.md",
    dataSafetyLabel: "Безопасность данных",
    dataSafetyText:
      "github.com/vlastimilbures/real-estate-tracker/blob/main/docs/data-safety.md",

    builtWithTitle: "Создано на",
    builtWithBody: "Tauri 2 · React · TypeScript · SQLite · decimal.js",
    precisionNote:
      "Деньги считаются точной десятичной арифметикой (никогда не плавающей точкой). Результаты проверяются по эталонным значениям с допуском ±1 Kč.",

    copyright: "© 2026 Vlastimil Bureš",
    usageNote: "Создано для личного использования.",
  },

  guide: {
    title: "Справка",
    subtitle: "Как считаются числа и что они означают",
    sectionNavLabel: "Разделы справки",
    eg: "напр.",
    howItWorksTitle: "Как это работает",
    howItWorksHint: "От ваших данных к числам на экране",
    cardFlowTitle: "Односторонний поток данных",
    cardFlowBody:
      "Ваши записи проходят через чистый расчётный движок, затем экраны показывают результат. Ни одно число не вводится вручную — каждое выводится.",
    cardAsOfTitle: "Всё «на» определённую дату",
    cardAsOfBody:
      "Снимок — это ваш портфель на выбранный день; прогноз катит его вперёд по годам. Стоимость, долг и капитал снимка на базовую дату равны году 0 прогноза; аренда, расходы и денежные потоки начинаются с года 1.",
    cardEffectiveTitle: "Записи действуют по датам",
    cardEffectiveBody:
      "Оценки, аренды и ипотеки имеют диапазон дат. Для любого дня движок берёт действующую запись — так истекающая аренда передаёт эстафету следующей.",
    cardDataCheckTitle: "Проверка данных показывает подстановки",
    cardDataCheckBody:
      "Если оценка устарела или отсутствует, нет действующей аренды, фиксация закончилась без новых условий, объект использует значения портфеля по умолчанию или для него не указаны собственные средства, внесённые при покупке, Проверка данных на Обзоре и у каждого объекта сообщает об этом, а также о том, что это меняет и где это исправить.",
    snapshotTitle: "Показатели снимка",
    snapshotHint: "Текущая картина объекта или портфеля",
    snapshotProse:
      "Итоги портфеля суммируют только объекты, которыми вы сейчас владеете и которые активны; коэффициенты вроде LTV и DSCR портфеля выводятся из этих итогов. Деактивация лишь исключает объект: она не фиксирует продажу, выручку от продажи или погашение кредита.",
    mortgagesTitle: "Ипотеки и фиксация",
    mortgagesHint: "Как меняется остаток кредита со временем",
    mortgagesProse1Pre: "Кредиты — это ",
    mortgagesProse1Annuities: "аннуитеты",
    mortgagesProse1Mid:
      " — постоянный месячный платёж, из которого сначала покрываются проценты: ",
    fInterest: "проценты = остаток × ставка ÷ 12",
    fPrincipal: "основной долг = платёж − проценты",
    fNewBalance: "новый остаток = остаток − основной долг",
    mortgagesProse1Post:
      ". Поначалу платёж — в основном проценты; по мере сокращения остатка больше идёт на погашение основного долга, а платёж остаётся прежним.",
    mortgagesProse2Pre: "У чешских ипотек есть ",
    mortgagesProse2Fixation: "период фиксации",
    mortgagesProse2Mid:
      " — годы, когда ставка зафиксирована. Когда он кончается, ставка ",
    mortgagesProse2Resets: "меняется",
    mortgagesProse2Mid2: " на вашу ставку после фиксации, и платёж ",
    mortgagesProse2Reamortizes: "пересчитывается",
    mortgagesProse2Post:
      ", чтобы погасить остаток за оставшийся срок, так что платёж к этой дате может вырасти или снизиться. Прогноз по кредиту на странице объекта показывает для каждого блока кредита расчётный конец фиксации и долг, который переходит на новую ставку, а также оставшийся срок.",
    mortgagesProse3:
      "Досрочные платежи и изменения срока вводятся для каждого блока кредита в его форме. Досрочный платёж применяется сразу после ближайшего платежа, срок которого наступает в его дату или позже, и либо снижает платёж, либо сокращает срок; комиссия оплачивается из собственных средств и долг не уменьшает. Изменение срока переводит кредит на новую дату погашения или новый платёж. Досрочные платежи — ваши собственные деньги, они не входят в чистый денежный поток и DSCR, но входят в денежный поток владельцу и в IRR. Страница объекта показывает расчётное погашение и проценты, которые досрочные платежи экономят за оставшийся срок кредита, и предупреждает, если платёж больше остатка, приходится на время после погашения или не может сократить срок.",
    projectionTitle: "Прогноз до горизонта",
    projectionHint: "Прокрутка снимка вперёд",
    projectionProse1:
      "Каждый вход растёт вперёд, год за годом, до горизонта (по умолчанию 30 лет, задаётся в Настройки → Допущения):",
    projectionProse2:
      "Объект или аренда, начинающиеся в середине года, пропорционально учитываются за первый год. Встроенная проверка: если все кредиты погашаются в пределах горизонта, сумма погашенного основного долга равна начальному долгу плюс последующие выборки — не больше и не меньше. Результаты включают первый год с положительным потоком и год без долга.",
    nominalRealTitle: "Номинальные vs реальные",
    nominalRealHint: "Переключатель на Обзоре и Прогнозах",
    nominalRealProsePre:
      "Номинальные значения — это будущие кроны по номиналу. Реальные значения убирают инфляцию, показывая покупательную способность на базовую дату (начало прогноза): ",
    fCpi: "CPI = Π (1 + инфляция)",
    fReal: "реальное = номинальное ÷ CPI",
    nominalRealProsePost:
      ". При инфляции 2,5% 1,0 M через 30 лет стоит ≈ 477 k в деньгах на базовую дату.",
    nominalRealTodayNote:
      "Реальные значения приводятся к началу прогноза, поэтому снимок «Сегодня» с более поздней датой немного ниже номинального значения. Так и задумано.",
    returnsTitle: "Доходность за горизонт",
    returnsHint: "Рост и денежный поток одним числом",
    scenariosTitle: "Сценарии",
    scenariosHint: "Тесты «что если» без изменения ваших данных",
    scenariosProse:
      "Сценарий переопределяет только допущения — никогда ваши реальные объекты или ипотеки — так что можно свободно сравнивать и возвращаться назад. Помимо постоянных настроек (рост, индексация, простой, ставка после фиксации, инфляция) можно применить временные шоки:",
    developmentTitle: "Строящиеся объекты",
    developmentHint: "Строительство, финансируемое траншами",
    developmentProsePre:
      "Строящийся объект может финансироваться строительным кредитом, выбираемым ",
    developmentTranches: "траншами",
    developmentProseMid: ". Во время строительства кредит ",
    developmentInterestOnly: "только под проценты",
    developmentProsePost:
      " (без погашения основного долга). Долг показывает выбранную сумму, а стоимость — завершённую стоимость за вычетом ещё не выбранных траншей, поэтому с каждой выборкой растут обе, а капитал не меняется. График изменения капитала показывает каждую выборку как стоимость строительства и новый долг одинакового размера. Проценты начисляются только на выбранную сумму; LTV считает весь кредит к завершённой стоимости, как банк. Когда приходит транш или строительство завершается, платёж пересчитывается по обычному графику платежей. В форме ипотеки выберите «На строительство» и заполните график выборки: сумму, выбранную в день старта, и строку для каждого следующего транша.",
    limitsTitle: "Ограничения и безопасность данных",
    limitsProse:
      "Эти цифры — плановые оценки, а не предложение банка и не гарантированный результат. Два документа в репозитории исходного кода объясняют, что модель упрощает или не учитывает, и как сделать резервную копию данных и восстановить их после неудачного обновления.",
    glossaryTitle: "Глоссарий",
    snapshotDefs: {
      value: {
        name: "Стоимость",
        formula: "оценка × (1 + рост) ^ годы",
        meaning:
          "Рыночная стоимость: оценка, действующая на начало прогноза, как она введена, растущая с этой даты (или с даты более поздней оценки, от которой рост отсчитывается заново). Без оценки — цена покупки, выросшая по ставке роста стоимости с даты покупки. Пока кредит на строительство выбирается, показывается завершённая стоимость за вычетом ещё не выбранных траншей.",
        eg: "Оценка 5,0 M на начало прогноза, при 4%/год → 5,0 M × 1,04² ≈ 5,41 M через 2 года.",
      },
      debt: {
        name: "Долг",
        formula: "остаток на дату",
        meaning:
          "Оставшийся остаток кредита из графика платежей — отражает каждый платёж и любую смену ставки в конце фиксации. У кредита на строительство учитывается выбранная сумма; ещё не выбранные транши показаны рядом.",
      },
      equity: {
        name: "Капитал",
        formula: "стоимость − долг",
        meaning:
          "Сколько объект стоит для вас после погашения банка — ваша чистая доля.",
        eg: "5,41 M − 2,6 M = 2,81 M.",
      },
      ltv: {
        name: "LTV",
        formula: "долг ÷ стоимость",
        meaning:
          "Доля объекта, профинансированная банком. Ниже = безопаснее подушка против падения цены. Пока кредит на строительство выбирается, это весь кредит ÷ завершённая стоимость, как его считает банк.",
        eg: "2,6 M ÷ 5,4 M ≈ 48% финансировано.",
      },
      grossRent: {
        name: "Валовая годовая аренда",
        formula: "месячная аренда × 12",
        meaning: "Годовая аренда до пустых месяцев и расходов.",
        eg: "20 k/мес × 12 = 240 k.",
      },
      effectiveIncome: {
        name: "Эффективный валовой доход",
        formula: "валовая аренда × (1 − простой)",
        meaning:
          "Аренда, которую вы реально собираете, с учётом иногда пустующей квартиры.",
        eg: "240 k × (1 − 5%) = 228 k.",
      },
      holdingCosts: {
        name: "Расходы на содержание",
        formula:
          "фикс. + управл.% × эффективный доход + обсл.% × валовая аренда",
        meaning:
          "Годовой текущий расход: фиксированные статьи (налог, страховка, SVJ, прочее), плюс управление как % от собранной аренды и обслуживание как % от договорной аренды.",
        eg: "36 k + 15%×228 k + 5%×240 k = 82,2 k.",
      },
      noi: {
        name: "NOI",
        formula: "эффективный доход − расходы на содержание",
        meaning:
          "Операционная прибыль до ипотеки — деньги, которые приносит сам актив.",
        eg: "228 k − 82,2 k = 145,8 k.",
      },
      debtService: {
        name: "Годовое обслуживание долга",
        formula: "месячный платёж × 12",
        meaning:
          "Суммарные платежи по ипотеке за год (проценты плюс основной долг).",
        eg: "10 k/мес → 120 k.",
      },
      netCashFlow: {
        name: "Чистый денежный поток",
        formula: "NOI − обслуживание долга",
        meaning:
          "Модельный годовой денежный поток после расходов и ипотеки — оценка, а не выписка с банковского счёта. Может быть отрицательным.",
        caveat: "Это не фактические поступления.",
        eg: "145,8 k − 120 k = +25,8 k.",
      },
      dscr: {
        name: "DSCR",
        formula: "NOI ÷ обслуживание долга",
        meaning:
          "Покрывает ли аренда ипотеку. Выше 1,0 объект сам платит свой кредит; ниже — вы доплачиваете.",
        eg: "145,8 k ÷ 120 k = 1,215× (21,5% запаса).",
      },
      grossYield: {
        name: "Валовая доходность",
        formula: "валовая аренда ÷ стоимость",
        meaning:
          "Аренда как % стоимости, без расходов и долга — быстрое число для сравнения.",
        eg: "240 k ÷ 5,4 M ≈ 4,4%.",
      },
      netYield: {
        name: "Чистая доходность (cap rate)",
        formula: "NOI ÷ стоимость",
        meaning:
          "Доходность от стоимости после текущих расходов, без ипотеки — стандартное сравнение.",
        eg: "145,8 k ÷ 5,4 M = 2,7%.",
      },
      weightedAvgRate: {
        name: "Средневзвешенная ставка",
        formula: "Σ(долг × ставка) ÷ общий долг",
        meaning:
          "Смешанная стоимость заимствования по всем ипотекам, взвешенная так, что крупные кредиты весят больше.",
        eg: "1 M@2% + 3 M@4% → 3,5%.",
      },
    },
    projectionDefs: {
      value: {
        name: "Стоимость",
        formula: "растёт на ставку роста",
        meaning: "Растёт каждый год на ставку роста стоимости.",
      },
      rent: {
        name: "Аренда",
        formula: "по договорам аренды, с индексацией",
        meaning:
          "Следует вашим договорам аренды помесячно. Разрыв между договорами ничего не приносит, последний договор считается продлённым, а каждый договор индексируется с даты своего начала.",
      },
      vacancy: {
        name: "Простой",
        formula: "применяется каждый год",
        meaning:
          "Резерв на простой берётся с аренды каждый год, как в снимке; управление считается от аренды за вычетом этого резерва.",
      },
      costs: {
        name: "Расходы",
        formula: "постоянная часть растёт с CPI",
        meaning:
          "Постоянные расходы (налог на недвижимость, страхование, SVJ, прочие) растут с CPI по ставке инфляции; управление и обслуживание остаются долей аренды и следуют за ней.",
      },
      debt: {
        name: "Долг",
        formula: "график платежей",
        meaning: "Следует графику, включая смену ставки в конце фиксации.",
      },
      nextReset: {
        name: "Следующая смена ставки",
        formula: "начало + годы фиксации",
        meaning:
          "Ближайший расчётный конец фиксации и остаток по графику после платежа в этот день. Этот остаток переходит на ставку после фиксации.",
        caveat: "Рассчитано по внесённым кредитам, это не дата от банка.",
      },
      debtResetting: {
        name: "Долг со сменой ставки за N лет",
        formula: "Σ остатков на концах фиксации в периоде",
        meaning:
          "Сколько долга дойдёт до конца фиксации в ближайшие 1, 3 или 5 лет; каждый конец фиксации считается один раз.",
      },
      totalInterest: {
        name: "Проценты всего",
        formula: "Σ процентов, годы 1…N",
        meaning:
          "Все проценты по кредитам до горизонта, включая проценты по кредиту, который идёт до даты покупки объекта. Реальный режим дефлирует проценты каждого года индексом инфляции этого года.",
      },
    },
    returnsDefs: {
      multiple: {
        name: "Множитель чистых активов",
        formula: "капитал на горизонте ÷ капитал на начало прогноза",
        meaning:
          "Во сколько раз ожидается рост вашего капитала на начало прогноза к горизонту. Деньги, полученные или внесённые за эти годы, не учитываются.",
        eg: "22 M → 110 M = 5,0×.",
      },
      cagr: {
        name: "CAGR",
        formula: "(конец ÷ начало) ^ (1 ÷ годы) − 1",
        meaning:
          "Сглаженная устойчивая годовая ставка роста от начальной до конечной стоимости.",
        eg: "5× за 30 лет ≈ 5,5%/год.",
      },
      irr: {
        name: "IRR с плечом",
        formula: "ставка, где NPV = 0",
        meaning:
          "Годовая доходность от начала прогноза: капитал на эту дату считается вложенной суммой, плюс годовые денежные потоки и прогнозный капитал на горизонте за вычетом расходов на продажу (Настройки → Допущения, 0 %, если не заданы), с ипотекой в расчёте. До подоходного налога: налог с арендного дохода зависит от способа учёта расходов (фактические расходы или паушальные 30 %), поэтому он не оценивается.",
        caveat: "Это не доходность ваших исходных денег, вложенных в покупку.",
        eg: "сначала отрицательно, крупный капитал на горизонте → ≈ 6%/год.",
      },
      cashInvested: {
        name: "Вложенные собственные средства",
        formula: "Σ указанных собственных средств",
        meaning:
          "Собственные деньги, указанные как внесённые при каждой покупке, включая расходы и ремонт, — в разделе «Приобретение» формы объекта. Обзор показывает сумму, только когда они указаны у всех активных объектов.",
        caveat:
          "Мультипликатор, CAGR и IRR считаются не от неё; для объекта, купленного после начала прогноза, это первоначальный взнос.",
        eg: "1,5 M + 1,7 M + 2,0 M = 5,2 M.",
      },
      sourcesUses: {
        name: "Источники и использование",
        formula:
          "использование = цена + расходы + ремонт; источники = собственные средства + кредит на покупку",
        meaning:
          "Проверка указанного финансирования на странице каждого объекта. Разница от 1 Kč в любую сторону показывается как предупреждение и никогда не блокирует. Кредит на покупку — первый кредитный блок, если он начинается не позднее чем через 90 дней после покупки, или кредит на строительство независимо от даты начала.",
        eg: "использование 7,30 M, источники 7,25 M → не хватает 50 тыс.",
      },
    },
    scenarioDefs: {
      inflationShock: {
        name: "Шок инфляции",
        formula: "+Δ на N лет",
        meaning: "Временный скачок инфляции, затем обратно к тренду.",
      },
      rateShock: {
        name: "Шок ставки",
        formula: "+Δ вокруг конца фиксации",
        meaning: "Повышенная ставка вокруг конца фиксации на заданный период.",
      },
      valueCrash: {
        name: "Обвал стоимости",
        formula: "разовое падение в году Y",
        meaning:
          "Разовое падение стоимости; рост возобновляется с более низкой базы. Обвал в начале прогноза снижает начальный капитал, поэтому процентная доходность может расти, пока ваше состояние падает.",
      },
    },
    glossary: {
      noi: {
        term: "NOI",
        def: "Чистый операционный доход: эффективная аренда − расходы на содержание.",
      },
      dscr: {
        term: "DSCR",
        def: "NOI ÷ обслуживание долга. Выше 1 = аренда покрывает ипотеку.",
      },
      ltv: { term: "LTV", def: "Loan-to-value: долг ÷ стоимость." },
      capRate: {
        term: "Cap rate / чистая доходность",
        def: "NOI ÷ стоимость.",
      },
      grossYield: {
        term: "Валовая доходность",
        def: "Валовая аренда ÷ стоимость.",
      },
      equity: { term: "Капитал", def: "Стоимость − долг; ваша чистая доля." },
      egi: {
        term: "Эффективный валовой доход",
        def: "Валовая аренда после резерва на простой.",
      },
      annuity: {
        term: "Аннуитет",
        def: "Постоянный платёж; сначала больше процентов, позже больше основного долга.",
      },
      fixation: {
        term: "Фиксация",
        def: "Годы, на которые зафиксирована ставка чешской ипотеки.",
      },
      reset: {
        term: "Конец фиксации / пересчёт платежа",
        def: "В конце фиксации ставка меняется и платёж пересчитывается.",
      },
      svj: {
        term: "SVJ / фонд ремонта",
        def: "Фонд ремонта дома (месячный расход).",
      },
      propertyTax: {
        term: "Daň z nemovitých věcí",
        def: "Годовой налог на недвижимость.",
      },
      cagr: { term: "CAGR", def: "Сложная годовая (сглаженная) ставка роста." },
      irr: {
        term: "IRR",
        def: "Единая годовая доходность, балансирующая вектор денежных потоков.",
      },
      nominal: { term: "Номинальные", def: "Будущие кроны по номиналу." },
      real: {
        term: "Реальные",
        def: "Покупательная способность на базовую дату (без инфляции).",
      },
    },
  },
};
