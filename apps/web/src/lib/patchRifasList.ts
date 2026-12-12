import type { RifaListItem } from '../api/types';

export function patchRifaActiva(rifas: RifaListItem[], activeId: string, activa: boolean): RifaListItem[] {
  return rifas.map((r) => {
    if (r.id === activeId) return { ...r, activa };
    if (activa) return { ...r, activa: false };
    return r;
  });
}

export function patchRifaRemoved(rifas: RifaListItem[], id: string): RifaListItem[] {
  return rifas.filter((r) => r.id !== id);
}