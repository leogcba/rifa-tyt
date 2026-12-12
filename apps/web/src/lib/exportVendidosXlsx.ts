import type { VendidoSocio } from '../api/types';

export async function exportVendidosXlsx(rifaNombre: string, socios: VendidoSocio[]) {
  const XLSX = await import('xlsx');
  const rows: { Número: number; Nombre: string; Estado: string }[] = [];
  for (const s of socios) {
    const nombre = `${s.apellido}, ${s.nombre}`.trim();
    for (const n of s.numeros) {
      rows.push({
        Número: n.numero,
        Nombre: nombre,
        Estado: n.estado === 'pagado' ? 'Pagado' : 'Reservado',
      });
    }
  }
  rows.sort((a, b) => a.Número - b.Número);
  const sheet = XLSX.utils.json_to_sheet(rows);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, 'Vendidos');
  const safeName = rifaNombre.replace(/[^\w\s-]/g, '').trim() || 'rifa';
  XLSX.writeFile(book, `rifa-tyt-vendidos-${safeName}.xlsx`);
}