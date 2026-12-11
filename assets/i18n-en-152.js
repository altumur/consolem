// Английский прототипа 152 (только английский): группы видов на шаге «Что создать», описания видов, действие правила
// по виду детектора, правило словами на «Проверке». Подключён после assets/i18n-en.js и пополняет window.I18N_EN
(function(){
Object.assign(window.I18N_EN = window.I18N_EN || {}, {
"Группы видов":"Detector type groups",
"Все виды":"All types",
"Движение и линии":"Motion and lines",
"Люди и поведение":"People and behavior",
"Предметы":"Objects",
"Лица и номера":"Faces and plates",
"Подсчёт":"Counting",
"Огонь, вода и звук":"Fire, water and sound",
"Камера и оператор":"Camera and operator",
"Встроенные в камеру":"Built into the camera",
"Другие":"Other",
"Детекторы работают на самой камере. Камера сообщает, какие детекторы она умеет.":"These detectors work on the camera. The camera tells which detectors it has.",
"Детектор сработает, когда в зоне что-то движется.":"The detector triggers when something moves in the zone.",
"Детектор сработает, когда объект пересечёт линию.":"The detector triggers when an object crosses the line.",
"Чтобы найти объект, который идёт в запрещённую сторону, выбрать «{n}».":"To find an object that moves in the prohibited direction, select «{n}».",
"Детектор сработает, когда объект идёт в запрещённую сторону. Линия задаёт направление. Область необязательна.":"The detector triggers when an object moves in the prohibited direction. The line sets the direction. The area is optional.",
"Детектор сработает, когда объект стоит в зоне дольше заданного времени.":"The detector triggers when an object stays in the zone longer than the set time.",
"Детектор сработает, когда предмет лежит в зоне без человека.":"The detector triggers when an item stays in the zone without a person.",
"Детектор сработает, когда предмет пропадёт из зоны.":"The detector triggers when an item goes out of the zone.",
"Детектор сработает, когда людей в зоне больше порога.":"The detector triggers when there are more people in the zone than the threshold.",
"Детектор распознаёт номера автомобилей.":"The detector reads vehicle license plates.",
"Детектор скрывает людей на видео.":"The detector hides people in the video.",
"Консоль выбрала это действие по виду детектора.":"The console selected this action from the detector type.",
"«{n}» сообщает о тревожном событии.":"«{n}» reports an alarm event.",
"Когда детектор сработает, сервер запишет видео с этой камеры на {len}.":"When the detector triggers, the server records video from this camera for {len}.",
"Когда детектор сработает, сервер запишет видео с этой камеры, пока идёт событие.":"When the detector triggers, the server records video from this camera while the event continues.",
"Когда детектор сработает, сервер запишет видео с этой камеры на {len} и покажет тревогу оператору.":"When the detector triggers, the server records video from this camera for {len} and shows an alarm to the operator.",
"Когда детектор сработает, сервер запишет видео с этой камеры, пока идёт событие, и покажет тревогу оператору.":"When the detector triggers, the server records video from this camera while the event continues and shows an alarm to the operator.",
"Когда детектор сработает, сервер выполнит действия: {list}.":"When the detector triggers, the server does these actions: {list}.",
"Изменить":"Change",
"Консоль создаст правило после детекторов. Правило будет слушать только новые детекторы.":"The console creates the rule after the detectors. The rule listens only to the new detectors.",
"минуту":"minute"
});
})();
