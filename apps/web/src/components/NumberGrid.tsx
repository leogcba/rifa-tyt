import { Button } from 'antd';
import type { CSSProperties } from 'react';
import type { EstadoNumero } from '../api/types';

type Props = {
  numeros: { numero: number; estado: EstadoNumero }[];
  cols: number;
  ventaCerrada: boolean;
  onCellClick?: (numero: number, estado: EstadoNumero) => void;
  selectionMode?: boolean;
  selected?: Set<number>;
  onToggleSelect?: (numero: number) => void;
};

const estadoStyle: Record<EstadoNumero, CSSProperties> = {
  libre: { background: '#e8f5e9', color: '#2e7d32', border: '1px solid #a5d6a7' },
  reservado: { background: '#fff8e1', color: '#f57f17', border: '1px solid #ffe082' },
  pagado: { background: '#ffebee', color: '#c62828', border: '1px solid #ef9a9a' },
};

const selectStyle: CSSProperties = {
  outline: '3px solid #1677ff',
  outlineOffset: '-2px',
};

export function NumberGrid({
  numeros,
  cols,
  ventaCerrada,
  onCellClick,
  selectionMode,
  selected,
  onToggleSelect,
}: Props) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${cols}, 1fr)`,
        gap: 4,
        width: '100%',
      }}
    >
      {numeros.map(({ numero, estado }) => {
        const readOnly =
          !selectionMode && ventaCerrada && estado === 'libre';
        const canSelect = selectionMode && estado === 'libre';
        const isSelected = selected?.has(numero);
        return (
          <Button
            key={numero}
            type="text"
            disabled={readOnly || (selectionMode && estado !== 'libre')}
            onClick={() => {
              if (canSelect && onToggleSelect) onToggleSelect(numero);
              else if (!readOnly && onCellClick) onCellClick(numero, estado);
            }}
            style={{
              ...estadoStyle[estado],
              ...(isSelected ? selectStyle : {}),
              aspectRatio: '1',
              width: '100%',
              minWidth: 0,
              padding: 0,
              fontSize: 'clamp(7px, 2.2vw, 11px)',
              fontWeight: 600,
              height: 'auto',
              opacity: readOnly ? 0.85 : 1,
            }}
            aria-label={`Número ${numero}, ${estado}`}
          >
            {numero}
          </Button>
        );
      })}
    </div>
  );
}