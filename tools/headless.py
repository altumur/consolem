"""Запуск headless Chrome с --dump-dom: вывод — в файлы, не в канал (pipe).

Chrome на macOS будит GoogleUpdater (--wake-all), а тот уходит в отдельные процессы (родитель — launchd),
унаследовав stdout и stderr Chrome. С capture_output=True subprocess ждёт конца канала, а не Chrome: пока
GoogleUpdater жив, проверка стоит, хотя Chrome давно вышел. Один запуск этого почти не замечает — GoogleUpdater
кончает раньше страницы; два Chrome сразу будят два GoogleUpdater, те ждут друг друга, и обе проверки упираются
в срок (2026-12-02: lsof показал канал stdout проверки у процессов GoogleUpdater, Chrome уже не было).
С файлом subprocess ждёт только сам Chrome.
"""
import subprocess
import tempfile


def run(args, timeout, env=None):
    """subprocess.run(args, capture_output=True, text=True, timeout=…) без ожидания чужих процессов.
    При сроке — subprocess.TimeoutExpired, в .stderr — то, что Chrome успел написать (str)."""
    with tempfile.TemporaryFile() as out, tempfile.TemporaryFile() as err:
        read = lambda f: (f.seek(0), f.read().decode("utf-8", errors="replace"))[1]
        try:
            res = subprocess.run(args, stdin=subprocess.DEVNULL, stdout=out, stderr=err, timeout=timeout, env=env)
        except subprocess.TimeoutExpired as e:
            e.stdout, e.stderr = read(out), read(err)
            raise
        return subprocess.CompletedProcess(args, res.returncode, read(out), read(err))
