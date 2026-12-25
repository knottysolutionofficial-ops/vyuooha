import { Navigate, Outlet, useOutletContext } from 'react-router-dom';
import { can, homeOf, type Area } from './access';
import { useSignedInUser } from './AuthContext';

/** Opens its pages only for roles with this area. Everyone else goes to their own first page. */
export function Allowed({ to }: { to: Area }) {
  const user = useSignedInUser();
  const layout = useOutletContext();
  return can(user, to) ? <Outlet context={layout} /> : <Navigate to={homeOf(user)} replace />;
}
