import { useState, type Ref } from "react";
import { useIntl } from "react-intl";
import { useT } from "../../core/i18n/I18n";
import { Button } from "../../ui/Button";

interface Place {
  name: string;
  lat: number;
  lon: number;
  bounds?: readonly number[];
}
interface Props {
  ref: Ref<HTMLInputElement>;
  onFound: (lat: number, lon: number, bounds?: readonly number[]) => void;
}
/** Поиск места: адрес — Nominatim (OpenStreetMap), строка «55.75, 37.62» — сразу точка. Ищет по Enter или кнопке. */
export function PlaceSearch({ ref, onFound }: Props) {
  const t = useT();
  const { locale } = useIntl();
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [found, setFound] = useState<Place[] | "out" | "off" | null>(null);
  const search = async () => {
    const text = q.trim();
    if (!text || busy) return;
    const numbers = /^(-?\d+(?:[.,]\d+)?)\s*[,; ]\s*(-?\d+(?:[.,]\d+)?)$/.exec(text);
    if (numbers) {
      const [lat = NaN, lon = NaN] = numbers.slice(1).map((x) => Number(x.replace(",", ".")));
      const ok = Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
      setFound(ok ? null : "out");
      if (ok) onFound(lat, lon);
      return;
    }
    setBusy(true);
    try {
      setFound(await places(text, locale));
    } catch {
      setFound("off");
    }
    setBusy(false);
  };
  return (
    <div className="geo-qw">
      <div className="geo-q">
        <input
          ref={ref}
          type="search"
          autoComplete="off"
          value={q}
          placeholder={t("cam.geo.find")}
          aria-label={t("cam.geo.find")}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") void search();
            if (e.key !== "Escape" || !found) return;
            e.stopPropagation();
            setFound(null);
          }}
        />
        <Button busy={busy} onClick={() => void search()}>
          {t("cam.geo.findDo")}
        </Button>
      </div>
      {found && (
        <div className="geo-res">
          {found === "out" && <div className="geo-msg">{t("cam.geo.out")}</div>}
          {found === "off" && <div className="geo-msg">{t("cam.geo.noSearch")}</div>}
          {Array.isArray(found) && (
            <>
              {found.map((p) => (
                <button
                  key={`${p.lat} ${p.lon}`}
                  type="button"
                  className="geo-ri"
                  onClick={() => {
                    setFound(null);
                    onFound(p.lat, p.lon, p.bounds);
                  }}
                >
                  {p.name}
                </button>
              ))}
              {!found.length && <div className="geo-msg">{t("cam.geo.nothing")}</div>}
              <div className="sub geo-at">{t("cam.geo.source")}</div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

async function places(q: string, locale: string): Promise<Place[]> {
  const params = new URLSearchParams({
    format: "jsonv2",
    limit: "5",
    "accept-language": locale.startsWith("en") ? "en" : "ru",
    q,
  });
  const answer = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
    signal: AbortSignal.timeout(8000),
  });
  if (!answer.ok) throw new Error(String(answer.status));
  const rows = (await answer.json()) as Record<string, unknown>[];
  return rows.flatMap(({ lat, lon, display_name: name, boundingbox }) => {
    if (!Number.isFinite(Number(lat)) || !Number.isFinite(Number(lon))) return [];
    const bounds = Array.isArray(boundingbox) ? boundingbox.map(Number) : [];
    const place = { name: typeof name === "string" ? name : "", lat: Number(lat), lon: Number(lon) };
    return [bounds.length === 4 && bounds.every(Number.isFinite) ? { ...place, bounds } : place];
  });
}
