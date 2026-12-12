import { Spin } from 'antd';
import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { fetchAdminLanding } from '../../api/client';

export function AdminLandingRedirect() {
  const [target, setTarget] = useState<string | null>(null);

  useEffect(() => {
    fetchAdminLanding()
      .then((l) => setTarget(l.defaultView === 'vendidos' ? 'vendidos' : 'rifas'))
      .catch(() => setTarget('rifas'));
  }, []);

  if (!target) return <Spin />;
  return <Navigate to={target} replace />;
}