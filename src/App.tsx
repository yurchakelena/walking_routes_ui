import { useCallback, useEffect, useState } from "react";
import "./App.css";
import {
  DEFAULT_API_URL,
  STORAGE_KEY,
  formatDuration,
  getRemainingMinutes,
  normalizeApiUrl,
} from "./utils";

interface Stop {
  id: number;
  route_id: number;
  step_order: number;
  title: string;
  note: string;
  stay_duration_min: number;
  walk_to_next_min: number;
  distance_to_next_km: number;
  is_visited: boolean;
}

interface RouteItem {
  id: number;
  title: string;
  city: string;
  max_duration_min: number;
  total_duration_min: number;
  total_distance_km: number;
  is_over_limit: boolean;
  progress_percent: number;
  stops: Stop[];
}

export function App() {
  const [apiUrl, setApiUrl] = useState<string>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? normalizeApiUrl(saved) : DEFAULT_API_URL;
  });
  const [urlInput, setUrlInput] = useState<string>(apiUrl);
  const [urlSavedNotice, setUrlSavedNotice] = useState<boolean>(false);

  const [routes, setRoutes] = useState<RouteItem[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [cityFilter, setCityFilter] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Поля формы создания маршрута
  const [newTitle, setNewTitle] = useState("");
  const [newCity, setNewCity] = useState("");
  const [newMaxDuration, setNewMaxDuration] = useState("120");

  // Поля формы добавления остановки
  const [stopTitle, setStopTitle] = useState("");
  const [stopNote, setStopNote] = useState("");
  const [stayMin, setStayMin] = useState("20");
  const [walkMin, setWalkMin] = useState("10");
  const [distKm, setDistKm] = useState("0.8");

  const loadRoutes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const query = cityFilter.trim()
        ? `?city=${encodeURIComponent(cityFilter.trim())}`
        : "";
      const res = await fetch(`${apiUrl}/routes${query}`);
      if (!res.ok) {
        throw new Error(`Ошибка сервера: ${res.status}`);
      }
      const data: RouteItem[] = await res.json();
      setRoutes(data);
      setSelectedId((prevSelected) => {
        if (data.length === 0) return null;
        if (prevSelected !== null && data.some((r) => r.id === prevSelected)) {
          return prevSelected;
        }
        return data[0].id;
      });
    } catch {
      setError(
        `Не удалось подключиться к серверу (${apiUrl}). Убедитесь, что Docker-контейнер запущен и адрес указан верно.`,
      );
      setRoutes([]);
    } finally {
      setLoading(false);
    }
  }, [apiUrl, cityFilter]);

  useEffect(() => {
    let isCancelled = false;
    const query = cityFilter.trim()
      ? `?city=${encodeURIComponent(cityFilter.trim())}`
      : "";

    fetch(`${apiUrl}/routes${query}`)
      .then((res) => {
        if (!res.ok) throw new Error(`Ошибка сервера: ${res.status}`);
        return res.json();
      })
      .then((data: RouteItem[]) => {
        if (isCancelled) return;
        setError(null);
        setRoutes(data);
        setSelectedId((prevSelected) => {
          if (data.length === 0) return null;
          if (
            prevSelected !== null &&
            data.some((r) => r.id === prevSelected)
          ) {
            return prevSelected;
          }
          return data[0].id;
        });
      })
      .catch(() => {
        if (isCancelled) return;
        setError(
          `Не удалось подключиться к серверу (${apiUrl}). Убедитесь, что Docker-контейнер запущен и адрес указан верно.`,
        );
        setRoutes([]);
      });

    return () => {
      isCancelled = true;
    };
  }, [apiUrl, cityFilter]);

  const handleSaveServerUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = normalizeApiUrl(urlInput);
    setUrlInput(clean);
    setApiUrl(clean);
    localStorage.setItem(STORAGE_KEY, clean);
    setUrlSavedNotice(true);
    setTimeout(() => setUrlSavedNotice(false), 2000);
  };

  const handleCreateRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newCity.trim()) return;
    try {
      const res = await fetch(`${apiUrl}/routes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle.trim(),
          city: newCity.trim(),
          max_duration_min: Number(newMaxDuration) || 60,
        }),
      });
      if (!res.ok) throw new Error("Не удалось создать маршрут");
      const created: RouteItem = await res.json();
      setRoutes((prev) => [created, ...prev]);
      setSelectedId(created.id);
      setNewTitle("");
      setNewCity("");
      setNewMaxDuration("120");
      setError(null);
    } catch {
      setError(
        "Ошибка при создании маршрута. Проверьте соединение с сервером.",
      );
    }
  };

  const handleDeleteRoute = async (id: number) => {
    try {
      const res = await fetch(`${apiUrl}/routes/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Ошибка удаления");
      const updatedList = routes.filter((r) => r.id !== id);
      setRoutes(updatedList);
      if (selectedId === id) {
        setSelectedId(updatedList.length > 0 ? updatedList[0].id : null);
      }
    } catch {
      setError("Не удалось удалить маршрут.");
    }
  };

  const handleAddStop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || !stopTitle.trim()) return;
    try {
      const res = await fetch(`${apiUrl}/routes/${selectedId}/stops`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: stopTitle.trim(),
          note: stopNote.trim(),
          stay_duration_min: Number(stayMin) || 0,
          walk_to_next_min: Number(walkMin) || 0,
          distance_to_next_km: Number(distKm) || 0,
        }),
      });
      if (!res.ok) throw new Error("Ошибка добавления остановки");
      const updatedRoute: RouteItem = await res.json();
      setRoutes((prev) =>
        prev.map((r) => (r.id === updatedRoute.id ? updatedRoute : r)),
      );
      setStopTitle("");
      setStopNote("");
    } catch {
      setError("Не удалось добавить остановку.");
    }
  };

  const handleToggleStop = async (stopId: number) => {
    try {
      const res = await fetch(`${apiUrl}/stops/${stopId}/toggle`, {
        method: "PATCH",
      });
      if (!res.ok) throw new Error("Ошибка обновления статуса");
      const updatedRoute: RouteItem = await res.json();
      setRoutes((prev) =>
        prev.map((r) => (r.id === updatedRoute.id ? updatedRoute : r)),
      );
    } catch {
      setError("Не удалось обновить статус остановки.");
    }
  };

  const handleDeleteStop = async (stopId: number) => {
    try {
      const res = await fetch(`${apiUrl}/stops/${stopId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Ошибка удаления остановки");
      const updatedRoute: RouteItem = await res.json();
      setRoutes((prev) =>
        prev.map((r) => (r.id === updatedRoute.id ? updatedRoute : r)),
      );
    } catch {
      setError("Не удалось удалить остановку.");
    }
  };

  const activeRoute = routes.find((r) => r.id === selectedId) || null;
  const visitedMinutes = activeRoute
    ? activeRoute.stops
        .filter((s) => s.is_visited)
        .reduce((acc, s) => acc + s.stay_duration_min + s.walk_to_next_min, 0)
    : 0;

  return (
    <div className="app-wrapper">
      <header className="header">
        <div className="header-content">
          <div className="brand">
            <h1>Прогулочные маршруты</h1>
            <p>Конструктор маршрутов с остановками и трекингом времени</p>
          </div>

          <form className="server-bar" onSubmit={handleSaveServerUrl}>
            <label htmlFor="api-url">Сервер:</label>
            <input
              id="api-url"
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="http://localhost:8000"
            />
            <button type="submit" className="btn btn-primary btn-small">
              {urlSavedNotice ? "Сохранено!" : "Подключить"}
            </button>
          </form>
        </div>
      </header>

      {error && <div className="alert-error">{error}</div>}

      <main className="main-container">
        <section
          style={{ display: "flex", flexDirection: "column", gap: "20px" }}
        >
          <div className="card">
            <h2>Новый маршрут</h2>
            <form onSubmit={handleCreateRoute}>
              <div className="form-group">
                <label>Название прогулки</label>
                <input
                  className="input"
                  type="text"
                  placeholder="Например: Вечерний центр"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label>Город или район</label>
                <input
                  className="input"
                  type="text"
                  placeholder="Москва"
                  value={newCity}
                  onChange={(e) => setNewCity(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label>Лимит времени (в минутах)</label>
                <input
                  className="input"
                  type="number"
                  min={10}
                  value={newMaxDuration}
                  onChange={(e) => setNewMaxDuration(e.target.value)}
                  required
                />
              </div>
              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: "100%" }}
              >
                Создать маршрут
              </button>
            </form>
          </div>

          <div className="card">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "12px",
              }}
            >
              <h2 style={{ margin: 0 }}>Мои маршруты</h2>
              <button
                type="button"
                className="btn btn-ghost btn-small"
                onClick={loadRoutes}
              >
                Обновить
              </button>
            </div>

            <div className="form-group">
              <input
                className="input"
                type="text"
                placeholder="Фильтр по городу..."
                value={cityFilter}
                onChange={(e) => setCityFilter(e.target.value)}
              />
            </div>

            {loading ? (
              <p style={{ color: "var(--text-muted)", fontSize: "14px" }}>
                Загрузка...
              </p>
            ) : routes.length === 0 ? (
              <p style={{ color: "var(--text-muted)", fontSize: "14px" }}>
                Маршрутов пока нет. Создайте первый выше!
              </p>
            ) : (
              routes.map((route) => (
                <div
                  key={route.id}
                  className={`route-item ${route.id === selectedId ? "active" : ""}`}
                  onClick={() => setSelectedId(route.id)}
                >
                  <div className="route-item-header">
                    <span className="route-item-title">{route.title}</span>
                    <button
                      type="button"
                      className="btn btn-danger btn-small"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteRoute(route.id);
                      }}
                    >
                      ✕
                    </button>
                  </div>
                  <div className="route-meta">
                    {route.city} • {formatDuration(route.total_duration_min)} •{" "}
                    {route.total_distance_km} км
                  </div>
                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{ width: `${route.progress_percent}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="card">
          {!activeRoute ? (
            <p style={{ color: "var(--text-muted)" }}>
              Выберите маршрут слева или создайте новый, чтобы управлять
              остановками.
            </p>
          ) : (
            <>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  flexWrap: "wrap",
                  gap: "10px",
                }}
              >
                <div>
                  <h2 style={{ fontSize: "22px", marginBottom: "4px" }}>
                    {activeRoute.title}
                  </h2>
                  <div style={{ color: "var(--text-muted)", fontSize: "14px" }}>
                    Город: <strong>{activeRoute.city}</strong> • Запланировано:{" "}
                    <strong>
                      {formatDuration(activeRoute.max_duration_min)}
                    </strong>
                  </div>
                </div>
                <span className="stat-pill">
                  Пройдено: <strong>{activeRoute.progress_percent}%</strong>
                </span>
              </div>

              <div className="stats-row">
                <div className="stat-pill">
                  Общее время:{" "}
                  <strong>
                    {formatDuration(activeRoute.total_duration_min)}
                  </strong>
                </div>
                <div className="stat-pill">
                  Дистанция: <strong>{activeRoute.total_distance_km} км</strong>
                </div>
                <div className="stat-pill">
                  Осталось идти:{" "}
                  <strong>
                    {formatDuration(
                      getRemainingMinutes(
                        activeRoute.total_duration_min,
                        visitedMinutes,
                      ),
                    )}
                  </strong>
                </div>
              </div>

              {activeRoute.is_over_limit && (
                <div className="alert-warning">
                  Внимание: общее время прогулки (
                  {formatDuration(activeRoute.total_duration_min)}) превышает
                  заданный лимит ({formatDuration(activeRoute.max_duration_min)}
                  )!
                </div>
              )}

              <h3>Остановки маршрута</h3>
              {activeRoute.stops.length === 0 ? (
                <p style={{ color: "var(--text-muted)", fontSize: "14px" }}>
                  В этом маршруте пока нет остановок. Добавьте первую точку
                  ниже.
                </p>
              ) : (
                <div className="timeline">
                  {activeRoute.stops.map((stop) => (
                    <div
                      key={stop.id}
                      className={`stop-card ${stop.is_visited ? "visited" : ""}`}
                    >
                      <div className="stop-badge">{stop.step_order}</div>
                      <div className="stop-top">
                        <div>
                          <div className="stop-title">{stop.title}</div>
                          {stop.note && (
                            <div className="stop-note">{stop.note}</div>
                          )}
                          <div className="stop-details">
                            <span>Осмотр: {stop.stay_duration_min} мин</span>
                            {stop.walk_to_next_min > 0 && (
                              <span>
                                Переход далее: {stop.walk_to_next_min} мин
                              </span>
                            )}
                            {stop.distance_to_next_km > 0 && (
                              <span>
                                Дистанция: {stop.distance_to_next_km} км
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="stop-actions">
                          <button
                            type="button"
                            className={`btn btn-small ${stop.is_visited ? "btn-primary" : "btn-ghost"}`}
                            onClick={() => handleToggleStop(stop.id)}
                          >
                            {stop.is_visited ? "✓ Пройдено" : "Отметить"}
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-small"
                            onClick={() => handleDeleteStop(stop.id)}
                          >
                            Удалить
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <hr className="divider" />

              <h3>Добавить остановку</h3>
              <form onSubmit={handleAddStop}>
                <div className="form-group">
                  <label>Название точки</label>
                  <input
                    className="input"
                    type="text"
                    placeholder="Например: Смотровая площадка"
                    value={stopTitle}
                    onChange={(e) => setStopTitle(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Заметка (что посмотреть или купить)</label>
                  <input
                    className="input"
                    type="text"
                    placeholder="Взять горячий какао и сделать фото"
                    value={stopNote}
                    onChange={(e) => setStopNote(e.target.value)}
                  />
                </div>
                <div className="row-inputs form-group">
                  <div>
                    <label>На точке (мин)</label>
                    <input
                      className="input"
                      type="number"
                      min={0}
                      value={stayMin}
                      onChange={(e) => setStayMin(e.target.value)}
                    />
                  </div>
                  <div>
                    <label>Идти далее (мин)</label>
                    <input
                      className="input"
                      type="number"
                      min={0}
                      value={walkMin}
                      onChange={(e) => setWalkMin(e.target.value)}
                    />
                  </div>
                  <div>
                    <label>Далее (км)</label>
                    <input
                      className="input"
                      type="number"
                      step="0.1"
                      min={0}
                      value={distKm}
                      onChange={(e) => setDistKm(e.target.value)}
                    />
                  </div>
                </div>
                <button type="submit" className="btn btn-primary">
                  + Добавить остановку
                </button>
              </form>
            </>
          )}
        </section>
      </main>
    </div>
  );
}

export default App;
