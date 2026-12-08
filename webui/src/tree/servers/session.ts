import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import { loginPage } from "../../core/api/loginPage";

// Сервер, через который вошла консоль, исключён: имя — в окне «Сессия закрыта»
const closed = createStore<{ by: string | null }>(() => ({ by: null }));
export const useSessionClosed = () => useStore(closed, (s) => s.by);

/** Вход через исключённый сервер больше не действует: на страницу входа, а на стенде — окно. */
export function showSessionClosed(server: string) {
  const login = loginPage();
  if (login) location.assign(login);
  else closed.setState({ by: server });
}
