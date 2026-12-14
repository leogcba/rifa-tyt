import { deleteAdminRifa } from '../../api/client';
import { RifaNombreConfirmModal } from './RifaNombreConfirmModal';

type Props = {
  open: boolean;
  rifaId: string | undefined;
  rifaNombre: string;
  onClose: () => void;
  onSuccess: () => void;
};

export function EliminarRifaModal({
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
        title: 'Eliminar',
        okText: 'Eliminar',
        alertMessage: 'Se eliminará la rifa y todos sus datos.',
        alertDescription:
          'Reservas, pagos, premios y sorteos asociados a esta rifa se borrarán de forma permanente.',
        errorMessage: 'No se pudo eliminar. Verificá el nombre de la rifa.',
      }}
      onConfirm={async (confirmNombre) => {
        if (!rifaId) return;
        await deleteAdminRifa(rifaId, confirmNombre);
        onSuccess();
      }}
    />
  );
}