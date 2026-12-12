import { Spin } from 'antd';
import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { fetchAdminLanding } from '../../api/client';

export function AdminLandingRedirect() {
  const [target, setTarget] = useState<string | null>(null);

  useEffect(() => {
    fetchAdminLanding()
      .then((l) => {
        if (l.defaultView === 'vendidos' && l.rifaActivaId) {
          setTarget(`/admin/rifas/${l.rifaActivaId}/vendidos`);
        } else {
          setTarget('/admin/rifas');
        }
      })
      .catch(() => setTarget('/admin/rifas'));
  }, []);

  if (!target) return <Spin />;
  return <Navigate to={target} replace />;
}