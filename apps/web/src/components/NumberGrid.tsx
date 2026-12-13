import { TrophyFilled } from '@ant-design/icons';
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
  /** Números ganadores de premios (trofeo en la celda). */
  numerosConPremio?: ReadonlySet<number>;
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

const premioStyle: CSSProperties = {
  background: 'linear-gradient(180deg, #fff7d6 0%, #f5d76e 55%, #e8b923 100%)',
  color: '#5c4200',
  border: '1px solid #d4a017',
};

export function NumberGrid({
  numeros,
  cols,
  ventaCerrada,
  onCellClick,
  selectionMode,
  selected,
  onToggleSelect,
  numerosConPremio,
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
        const conPremio = numerosConPremio?.has(numero) ?? false;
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
              ...(conPremio ? premioStyle : {}),
              ...(isSelected ? selectStyle : {}),
              aspectRatio: '1',
              width: '100%',
              minWidth: 0,
              padding: 0,
              fontSize: 'clamp(11px, 3.6vw, 16px)',
              fontWeight: 600,
              height: 'auto',
              opacity: readOnly ? 0.85 : 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 1,
              lineHeight: 1.1,
            }}
            aria-label={
              conPremio
                ? `Número ${numero}, ${estado}, ganador de premio`
                : `Número ${numero}, ${estado}`
            }
          >
            {conPremio && (
              <TrophyFilled
                aria-hidden
                style={{
                  fontSize: 'clamp(9px, 2.8vw, 13px)',
                  color: '#8a6910',
                  filter: 'drop-shadow(0 0 1px rgba(0,0,0,0.15))',
                }}
              />
            )}
            <span>{numero}</span>
          </Button>
        );
      })}
    </div>
  );
}