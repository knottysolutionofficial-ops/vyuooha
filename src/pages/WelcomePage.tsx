import { Navigate, useNavigate } from 'react-router-dom';
import { hasBranch, seesBothBranches } from '../auth/access';
import { useAuth } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { Logo } from '../components/Logo';
import { rememberBranch } from '../layout/chosenBranch';
import { BRANCHES, type Branch } from '../types/lead';

/** The first screen after a login. Admins and artists see which branch they are in. The MD and
    managers choose the branch to look at. To see the other one they log out and choose again. */
export function WelcomePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  if (!user) return <Navigate to="/login" replace />;

  const open = (branch?: Branch) => {
    if (branch) rememberBranch(user.userId, branch);
    navigate('/dashboard', { replace: true });
  };

  return (
    <main className="welcome">
      <Logo width={280} />
      <div className="welcome-text">
        <h1>Welcome, {user.name}</h1>
        <p>{user.role}</p>
      </div>
      {seesBothBranches(user.role) ? (
        <div className="welcome-choices" role="group" aria-label="Choose a branch">
          <p>Which branch do you want to see?</p>
          {BRANCHES.map((item) => (
            <Button key={item} onClick={() => open(item)}>
              {item}
            </Button>
          ))}
        </div>
      ) : hasBranch(user) ? (
        <>
          <p className="welcome-branch">
            <Icon name="place" size={22} />
            {user.branch} branch
          </p>
          <Button autoFocus onClick={() => open()}>
            Open dashboard
          </Button>
        </>
      ) : (
        <p className="welcome-branch">
          No branch is set for you yet. Ask the MD or manager to choose one on the Users page.
        </p>
      )}
      <button type="button" className="text-button" onClick={logout}>
        Log out
      </button>
    </main>
  );
}
