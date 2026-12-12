const STORAGE_KEY = 'rifa-tyt-admin-filter-prefs';

type AdminSoldPrefs = { search: string; status: 'reservado' | 'pagado' | null };

type Store = { adminSold: Record<string, AdminSoldPrefs> };

function load(): Store {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<Store>;
    return { adminSold: raw.adminSold ?? {} };
  } catch {
    return { adminSold: {} };
  }
}

function save(store: Store) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
}

export function getAdminSoldPrefs(rifaId: string): AdminSoldPrefs {
  const prefs = load().adminSold[rifaId];
  return {
    search: prefs?.search ?? '',
    status: prefs?.status === 'pagado' ? 'pagado' : 'reservado',
  };
}

export function setAdminSoldPrefs(rifaId: string, prefs: AdminSoldPrefs) {
  const store = load();
  store.adminSold[rifaId] = prefs;
  save(store);
}