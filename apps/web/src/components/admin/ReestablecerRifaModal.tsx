import { reestablecerAdminRifa } from '../../api/client';
import { RifaNombreConfirmModal } from './RifaNombreConfirmModal';

type Props = {
  open: boolean;
  rifaId: string | undefined;
  rifaNombre: string;
  onClose: () => void;
  onSuccess: () => void;
};

export function ReestablecerRifaModal({
  open,
  rifaId,
  rifaNombre,
  onClose,
  onSuccess,
}: Props) {
  return (
    <RifaNombreConfirmModal
      open={open}
      rifaNombre={rifaNombre}
      onClose={onClose}
      config={{
        title: 'Reestablecer',
        okText: 'Reestablecer',
        alertMessage: 'Se borrarán todas las reservas y pagos de la rifa actual.',
        alertDescription:
          'Los números volverán a estado libre y se anularán las tiradas del sorteo registradas.',
        errorMessage: 'No se pudo reestablecer. Verificá el nombre de la rifa.',
      }}
      onConfirm={async (confirmNombre) => {
        if (!rifaId) return;
        await reestablecerAdminRifa(rifaId, confirmNombre);
        onSuccess();
      }}
    />
  );
}