import { Navigate, useNavigate } from 'react-router-dom';
import { choosesBranch, homeOf } from '../auth/access';
import { useAuth } from '../auth/AuthContext';
import { Logo } from '../components/Logo';
import { BRANCHES, type Branch } from '../types/lead';

/** The first page after login, for staff who work in both branches. Everything after it shows only
    the chosen branch. */
export function ChooseBranchPage() {
  const { user, chooseBranch, logout } = useAuth();
  const navigate = useNavigate();

  if (!user) return <Navigate to="/login" replace />;
  if (!choosesBranch(user)) return <Navigate to={homeOf(user)} replace />;

  const open = (branch: Branch) => {
    chooseBranch(branch);
    void navigate(homeOf(user));
  };

  return (
    <main className="choose-branch">
      <Logo width={260} />
      <h1>Choose a branch</h1>
      <ul>
        {BRANCHES.map((branch) => (
          <li key={branch}>
            <button type="button" onClick={() => open(branch)}>
              {branch}
            </button>
          </li>
        ))}
      </ul>
      <p>
        Signed in as {user.name}.{' '}
        <button type="button" onClick={logout}>
          Log out
        </button>
      </p>
    </main>
  );
}
