import { pavajBlueprint } from '../estimate-blueprints/categories/pavaj.blueprint';

const SITE_LABELS: Record<string, string> = {
  yard: 'Частный двор / придомовая территория',
  pedestrian: 'Пешеходная дорожка / тротуар',
  parking: 'Парковка / въезд для авто',
  commercial: 'Коммерческая площадка / склад',
};

const MODULE_LABELS: Record<string, string> = {
  removal: 'Демонтаж старого покрытия',
  excavation: 'Земляные работы и выемка корыта',
  geotextile: 'Разделительный геотекстиль',
  gravel: 'Щебёночное / гравийное основание',
  sand: 'Подстилающий песчаный слой',
  concrete_base: 'Бетонное основание (тяжёлые нагрузки)',
  borders: 'Установка бордюров',
  paving: 'Укладка брусчатки',
  steps: 'Ступени из брусчатки',
  drainage: 'Водоотводные лотки и дренаж',
  manholes: 'Регулировка люков и колодцев',
  compaction: 'Виброуплотнение и просыпка швов',
};

const MODULE_HELP: Record<string, string> = {
  removal: 'Демонтаж старой плитки, асфальта или бетона с погрузкой и вывозом отходов.',
  excavation: 'Разработка грунта (механизированная/ручная), вывоз грунта и планировка дна корыта.',
  geotextile: 'Укладка геотекстильного полотна для разделения грунта и щебня с нахлёстом.',
  gravel: 'Поставка и послойное виброуплотнение щебня нужной фракции.',
  sand: 'Поставка и планировка подстилающего слоя песка или отсева под укладку.',
  concrete_base: 'Армированная бетонная плита под интенсивное движение или нестабильный грунт.',
  borders: 'Монтаж тротуарных или дорожных бордюров на бетонную обойму/замок.',
  paving: 'Укладка брусчатки по выбранной схеме с подрезкой и запасом на отходы.',
  steps: 'Устройство лестничных маршей и ступеней из брусчатки на бетонном фундаменте.',
  drainage: 'Монтаж поверхностного водоотвода: линейные лотки, пескоуловители, дождеприёмники.',
  manholes: 'Поднятие или опускание люков и дождеприёмных решёток в проектную отметку.',
  compaction: 'Просыпка швов кварцевым песком, трамбовка виброплитой с полиуретановым ковриком.',
};

const SECTION_LABELS: Record<string, string> = {
  Demontare: 'Демонтаж',
  'Pregătire teren': 'Подготовка основания',
  'Strat suport': 'Несущие слои',
  'Pat de beton': 'Бетонное основание',
  Borduri: 'Бордюры',
  'Montaj pavele': 'Укладка брусчатки',
  Trepte: 'Ступени',
  Drenaj: 'Водоотвод',
  Cămine: 'Люки и колодцы',
  'Compactare și predare': 'Уплотнение и сдача',
  Pregătire: 'Подготовка',
  Pavaj: 'Брусчатка',
  Finalizare: 'Завершение',
};

const FIELD_LABELS: Record<string, string> = {
  oldPavingRemovalAreaM2: 'Площадь старой брусчатки под демонтаж',
  oldConcreteRemovalAreaM2: 'Площадь старого бетона под демонтаж',
  removalWasteM3: 'Объём строительного мусора к вывозу',
  mechanicalExcavationM3: 'Объём механизированной выемки грунта',
  manualExcavationM3: 'Объём ручной выемки и доработки грунта',
  soilHaulageM3: 'Объём вывозимого грунта',
  subgradePreparationAreaM2: 'Площадь планировки и выемки корыта',
  geotextileAreaM2: 'Площадь укладки геотекстиля',
  gravelSupplyVolumeM3: 'Объём щебня / гравия к поставке',
  gravelCompactionVolumeM3: 'Объём щебня в уплотнённом теле',
  beddingSandVolumeM3: 'Объём песка для подстилающего слоя',
  sandScreedingAreaM2: 'Площадь выравнивания песчаного слоя',
  concreteBaseFormworkM2: 'Площадь опалубки бетонного основания',
  concreteBaseConcreteM3: 'Объём бетона монолитного основания',
  concreteBaseRebarKg: 'Масса арматуры бетонного основания',
  borderLengthM: 'Длина бордюров',
  borderConcreteM3: 'Объём бетона для замка бордюров',
  pavementAreaM2: 'Фактическая площадь укладки брусчатки',
  paverSupplyAreaM2: 'Заказная площадь брусчатки (с запасом)',
  paverCutLengthM: 'Длина линии подрезки',
  stepsLengthM: 'Длина элементов ступеней',
  stepFoundationConcreteM3: 'Объём бетона фундамента ступеней',
  stepCount: 'Количество ступеней',
  drainageChannelLengthM: 'Длина водоотводных лотков',
  drainOutletCount: 'Точки водосброса / дождеприёмники',
  drainageConcreteM3: 'Объём бетона для обоймы лотков',
  manholeAdjustmentCount: 'Люки / колодцы для регулировки по высоте',
  manholeReplacementCount: 'Люки / колодцы под замену',
  jointSandAreaM2: 'Площадь затирки и просыпки швов',
  finalCompactionAreaM2: 'Площадь финишного виброуплотнения',
  cleaningAreaM2: 'Площадь итоговой очистки',
  handoverHours: 'Часы контроля уклонов и сдачи',
};

const EXACT_TRANSLATIONS: Record<string, string> = {
  // Line descriptions
  'Armătură pat de beton — material': 'Арматура бетонного основания — материал',
  'Așternere și compactare strat de piatră — lucrări': 'Укладка и уплотнение щебёночного слоя — работы',
  'Balast / piatră spartă — material': 'Щебень / гравий — материал',
  'Beton de poză pentru borduri — material': 'Бетон для установки бордюров — материал',
  'Beton fixare rigole — material': 'Бетон для фиксации водоотводных лотков — материал',
  'Beton fundație trepte — material': 'Бетон фундамента ступеней — материал',
  'Beton pentru pat rigid — material': 'Бетон для монолитного основания — материал',
  'Borduri — material': 'Бордюры — материал',
  'Cofraj pat de beton — material / închiriere': 'Опалубка бетонного основания — материал / аренда',
  'Compactare finală — lucrări': 'Финишное уплотнение виброплитой — работы',
  'Curățare finală — lucrări': 'Итоговая очистка площадки — работы',
  'Cămin / capac nou — material': 'Новый люк / колодец — материал',
  'Demolare beton existent — lucrări': 'Демонтаж старого бетона — работы',
  'Demontare pavaj existent — lucrări': 'Демонтаж старой брусчатки — работы',
  'Elemente de treaptă — material': 'Элементы ступеней — материал',
  'Evacuare deșeuri din demontare — serviciu': 'Вывоз строительных отходов демонтажа — услуга',
  'Formare și aliniere trepte — lucrări': 'Формирование и выставление ступеней — работы',
  'Montaj armătură pat de beton — lucrări': 'Вязка и укладка арматуры основания — работы',
  'Montaj borduri — lucrări': 'Установка бордюров — работы',
  'Montaj elemente de treaptă — lucrări': 'Монтаж ступеней из брусчатки — работы',
  'Montaj pavele — lucrări': 'Укладка брусчатки — работы',
  'Montaj punct evacuare apă — lucrări': 'Установка точек водосброса / дождеприёмников — работы',
  'Montaj rigolă liniară — lucrări': 'Монтаж линейных водоотводных лотков — работы',
  'Montaj și demontaj cofraj pat de beton — lucrări': 'Монтаж и демонтаж опалубки — работы',
  'Nisip de poză — material': 'Песок для подстилающего слоя — материал',
  'Nisip pentru rosturi — material': 'Песок для заполнения швов — материал',
  'Nivelare pat de nisip — lucrări': 'Планировка и выравнивание песчаного слоя — работы',
  'Nivelare și pregătire teren — lucrări': 'Планировка и выравнивание корыта / грунта — работы',
  'Pavele — material': 'Брусчатка / тротуарная плитка — материал',
  'Punct evacuare apă — material': 'Точка водосброса / дождеприёмник — материал',
  'Reglare cămin / capac la cotă — lucrări': 'Регулировка высоты люка / колодца — работы',
  'Rigolă liniară — material': 'Водоотводный лоток — материал',
  'Turnare beton fixare rigole — lucrări': 'Бетонирование обоймы водоотводных лотков — работы',
  'Turnare beton pentru borduri — lucrări': 'Бетонирование замка бордюров — работы',
  'Turnare fundație trepte — lucrări': 'Бетонирование фундамента ступеней — работы',
  'Turnare și finisare pat de beton — lucrări': 'Заливка и вибрирование бетонного основания — работы',
  'Tăiere și ajustare pavele — lucrări': 'Подрезка и подгонка брусчатки — работы',
  'Umplere rosturi — lucrări': 'Просыпка и затирка швов песком — работы',
  'Verificare pante și predare': 'Контроль уклонов и сдача объекта',
  'Verificare pante și predare — lucrări': 'Контроль уклонов и сдача объекта — работы',
  'Înlocuire cămin / capac — lucrări': 'Замена люка / колодца — работы',

  // UI labels / strings
  'Compactare și predare': 'Уплотнение и сдача',
  'Cămine': 'Люки и колодцы',
  'Cămine / capace de reglat la cotă': 'Люки / колодцы для регулировки по высоте',
  'Cămine / capace de înlocuit': 'Люки / колодцы под замену',
  'Excavația mecanizată, excavația manuală, transportul pământului și pregătirea terenului au cantități independente.':
    'Механизированная разработка, ручная копка, вывоз грунта и планировка имеют независимые объёмы.',
  'Includeți explicit rezerva și pierderile aprobate; sistemul nu adaugă procente.':
    'Укажите объём брусчатки с учётом запаса на подрезку (5–12%). Система не начисляет скрытый процент.',
  'Introduceți suprafața reală din lista de cantități, inclusiv suprapunerile stabilite de devizier.':
    'Укажите фактическую площадь геотекстиля с учётом нахлёстов полотен (+10%).',
  'Lungime elemente de treaptă': 'Длина элементов ступеней',
  'Lungime rigole liniare': 'Длина водоотводных лотков',
  'Lungime tăieri și ajustări': 'Длина линии подрезки',
  'Lungimea bordurilor și betonul de poză sunt cantități măsurate separat; perimetrul nu este estimat din suprafață.':
    'Длина бордюров и объём бетона для их замка указываются отдельно по чертежу или факту.',
  'Lungimea elementelor, numărul treptelor și betonul fundației se introduc conform detaliului executat.':
    'Длина проступей, количество ступеней и объём фундамента вводятся по проектному узлу.',
  'Masă armătură pat de beton': 'Масса арматуры бетонного основания',
  'Nisipul de rosturi, compactarea, curățarea și predarea folosesc suprafețe sau ore reale, fără poziții obligatorii implicite.':
    'Просыпка швов, вибротрамбовка, очистка и сдача используют реальные объёмы без обязательных скрытых позиций.',
  'Nisipul furnizat și suprafața efectiv nivelată se introduc separat, fără grosime implicită.':
    'Объём песка к поставке и площадь разравнивания вводятся независимо.',
  'Număr trepte': 'Количество ступеней',
  'Ore verificare pante și predare': 'Часы контроля уклонов и сдачи',
  'Pat de beton': 'Бетонное основание',
  'Pavajul, betonul și deșeurile rezultate se măsoară separat; evacuarea nu este inclusă automat în demolare.':
    'Демонтаж старого покрытия, бетона и вывоз мусора учитываются отдельными позициями.',
  'Pregătire teren': 'Подготовка основания',
  'Puncte de evacuare apă': 'Точки водосброса / дождеприёмники',
  'Reglarea la cotă și înlocuirea completă a capacelor sunt lucrări diferite și au cantități separate.':
    'Подгонка по высоте и полная замена люков/колодцев являются отдельными видами работ.',
  'Rigolele, evacuările și betonul de fixare sunt introduse din planul de scurgere; lungimea nu se deduce din borduri.':
    'Лотки, точки сброса и бетонная обойма задаются по схеме ливневой канализации.',
  'Suprafața montată, cantitatea comandată și lungimea tăierilor sunt independente; rezerva este stabilită explicit de devizier.':
    'Уложенная площадь, заказной объём и длина реза независимы; запас задаётся сметчиком.',
  'Suprafață beton vechi de demolat': 'Площадь старого бетона под демонтаж',
  'Suprafață cofraj pat de beton': 'Площадь опалубки бетонного основания',
  'Suprafață compactare finală': 'Площадь финишного виброуплотнения',
  'Suprafață curățare finală': 'Площадь итоговой очистки',
  'Suprafață efectiv montată': 'Фактическая площадь укладки брусчатки',
  'Suprafață pat de nisip nivelat': 'Площадь выравнивания песчаного слоя',
  'Suprafață pavaj vechi de demontat': 'Площадь старой брусчатки под демонтаж',
  'Suprafață pavele comandată': 'Заказная площадь брусчатки (с запасом)',
  'Suprafață teren de nivelat și pregătit': 'Площадь планировки и выемки корыта',
  'Suprafață umplere rosturi': 'Площадь затирки и просыпки швов',
  'Volum balast / piatră furnizat': 'Объём щебня / гравия к поставке',
  'Volum beton fundație trepte': 'Объём бетона фундамента ступеней',
  'Volum beton pat rigid': 'Объём бетона монолитного основания',
  'Volum beton pentru borduri': 'Объём бетона для замка бордюров',
  'Volum beton pentru fixarea rigolelor': 'Объём бетона для обоймы лотков',
  'Volum deșeuri de evacuat': 'Объём строительного мусора к вывозу',
  'Volum nisip de poză furnizat': 'Объём песка для подстилающего слоя',
  'Volum strat de piatră compactat': 'Объём щебня в уплотнённом теле',
  'Volumul furnizat și volumul compactat se preiau din proiect; traficul nu aplică un coeficient ascuns.':
    'Объём щебня к доставке и объём в уплотнённом слое задаются явно сметчиком.',
  'Cofrajul, betonul și armătura patului rigid se introduc din detaliul proiectat, nu din suprafața pavajului.':
    'Опалубка, бетон и арматура жёсткого основания вводятся по конструктивному чертежу.',
};

const entries: Array<[string, string]> = Object.entries(EXACT_TRANSLATIONS);

for (const item of pavajBlueprint.siteTypes) {
  entries.push([item.label, SITE_LABELS[item.value] ?? item.label]);
}

for (const module of pavajBlueprint.workModules ?? []) {
  const label = MODULE_LABELS[module.key] ?? module.label;
  entries.push([module.label, label]);
  if (module.helpText) entries.push([module.helpText, MODULE_HELP[module.key] ?? module.helpText]);
  if (module.section) entries.push([module.section, SECTION_LABELS[module.section] ?? module.section]);
}

for (const field of pavajBlueprint.customFields ?? []) {
  entries.push([field.label, FIELD_LABELS[field.key] ?? field.label]);
  if (field.helpText) entries.push([field.helpText, field.helpTextRu ?? field.helpText]);
  if (field.section) entries.push([field.section, SECTION_LABELS[field.section] ?? field.section]);
}

for (const stage of pavajBlueprint.defaultStages) {
  const moduleKey = stage.moduleKey ?? '';
  entries.push([stage.name, MODULE_LABELS[moduleKey] ?? stage.name]);
}

export const BLUEPRINT_RU_PAVAJ: Record<string, string> = Object.fromEntries(entries);
