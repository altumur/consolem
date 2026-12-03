// Английский прототипа 125 (docs/TEXTS.md, «Как менять текст безопасно»): подключён после assets/i18n-en.js
Object.assign(window.I18N_EN,{
"Хранилище и запись":"Storage and recording",
"Запись камер сервера":"Server camera recording",
"ONVIF-сервер выключен.":"The ONVIF server is off.",
"ONVIF-сервер работает.":"The ONVIF server is on.",
"Ввести число от {мин} до {макс}":"Enter a number from {мин} to {макс}",
"Внешний адрес сервера за NAT. Пустое поле — у сервера нет внешнего адреса.":"The external address of the server behind NAT. An empty field means the server has no external address.",
"Все интерфейсы":"All interfaces",
"Группировать":"Group by",
"Консоль не включает ONVIF-сервер. Чтобы включить, на компьютере сервера задать системную переменную NGP_ONVIFSERVER_ENDPOINT с IP-адресом сервера и перезапустить сервер.":"The console does not turn on the ONVIF server. To turn it on, set the system variable NGP_ONVIFSERVER_ENDPOINT with the IP address of the server on the server computer, then restart the server.",
"Консоль не прочитала потоки камер.":"The console did not read the camera streams.",
"Консоль очищает журналы сервера":"The console is clearing the server logs",
"Консоль сохранила файл «{имя}»: {строки}.":"The console saved the file «{имя}»: {строки}.",
"Консоль читает потоки камер…":"The console is reading the camera streams…",
"Сервер «{имя}» перезапустится. На время перезапуска сервер потеряет связь с камерами и не будет записывать архив. Клиенты потеряют связь с сервером.":"The server «{имя}» will restart. During the restart the server loses its link to the cameras and does not record the archive. Clients lose their link to the server.",
"Сервер «{имя}» удалит {файлы}, {размер}. Сервер не тронет события и тревоги домена, записи архива и настройки сервера. Уровень журнала останется прежним.":"The server «{имя}» will delete {файлы}, {размер}. The server does not touch the events and alarms of the domain, the archive records or the server settings. The log level stays the same.",
"Сервер занимает порты {от}–{до}.":"The server uses ports {от}–{до}.",
"Сервер меняет уровень после «Применить». Уровень действует до перезапуска сервера.":"The server changes the level after «Apply». The level stays until the server restarts.",
"Сервер начнёт принимать запросы ONVIF на этом порту, когда ONVIF-сервер включат.":"The server starts to accept ONVIF requests on this port when the ONVIF server is turned on.",
"Сервер перезапустится после «Применить», если изменить эти поля.":"The server restarts after «Apply» if you change these fields.",
"Сервер удалил {файлы}, {размер}.":"The server deleted {файлы}, {размер}.",
"Сохранить в CSV":"Save to CSV",
"Уровень журнала до перезапуска":"Log level until restart",
"Через этот интерфейс сервер связывается с доменом.":"The server connects to the domain through this interface.",
"нет на сервере":"not on the server"
,"Ширина столбца":"Column width"
,"Сбросить ширину":"Reset width"
,"работает · порт {порт}":"running · port {порт}"
,"выключен · порт {порт}":"off · port {порт}"
,"Подключение к домену":"Connection to the domain"
,"Сетевой интерфейс":"Network interface"
,"Размер диапазона портов":"Port range size"
,"Публичный IP":"Public IP"
,"Без группировки":"No grouping"
,"Запускается":"Starting"
,"Остановлен":"Stopped"
,"В таблице нет строк. Консоль не сохранила файл.":"The table has no rows. The console did not save the file."
,"Вернуть журналы после отсчёта нельзя.":"You cannot get the logs back after the countdown."
,"Сервер начнёт писать журнал на уровне {уровень} сразу после «Применить». «Отменить» после применения уровень не вернёт: уровень меняет команда.":"The server starts to write the log at level {уровень} right after «Apply». «Undo» does not restore the level after you apply: a command changes the level."
,"Сервер начнёт писать журнал на уровне {уровень} сразу после «Применить». После перезапуска сервер вернётся к уровню {база}. «Отменить» после применения уровень не вернёт: уровень меняет команда.":"The server starts to write the log at level {уровень} right after «Apply». After a restart, the server goes back to level {база}. «Undo» does not restore the level after you apply: a command changes the level."
,"Исправить ошибки на вкладке «Сеть»":"Fix the errors on the «Network» tab"
});
