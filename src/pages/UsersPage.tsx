import { useState } from 'react';
import { canChange, hasBranch } from '../auth/access';
import { useSignedInUser } from '../auth/AuthContext';
import { UserDialog } from '../auth/UserDialog';
import { useUsers } from '../auth/UsersContext';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { DataTable, type Column } from '../components/DataTable';
import { useNotify } from '../layout/NoticeContext';
import type { User } from '../types/user';

export function UsersPage() {
  const me = useSignedInUser();
  const { users, saveUser } = useUsers();
  const notify = useNotify();
  const [dialog, setDialog] = useState<{ editing?: User } | null>(null);

  const setActive = (user: User, active: boolean) => {
    saveUser({ ...user, active });
    notify(
      active ? `${user.name} can log in again.` : `${user.name} can no longer log in.`,
      () => saveUser(user),
    );
  };

  const columns: readonly Column<User>[] = [
    { header: 'Name', render: (user) => <strong>{user.name}</strong> },
    {
      header: 'Username',
      render: (user) => (
        <div>
          {user.username}
          {!user.password && <span className="cell-note late">Password not set</span>}
        </div>
      ),
    },
    { header: 'Role', render: (user) => user.role },
    {
      header: 'Branch',
      render: (user) =>
        hasBranch(user) ? (user.branch === 'All' ? 'Both' : user.branch) : <span className="late">Choose a branch</span>,
    },
    {
      header: 'Status',
      render: (user) => (
        <span className={`badge badge-${user.active ? 'good' : 'neutral'}`}>
          {user.active ? 'Active' : 'Switched off'}
        </span>
      ),
    },
    {
      header: 'Action',
      render: (user) => canChange(me, user) && (
        <div className="badges">
          <Button
            className="button-secondary button-small"
            aria-label={`Edit ${user.name}`}
            onClick={() => setDialog({ editing: user })}
          >
            Edit
          </Button>
          {user.userId !== me.userId && (
            <button
              type="button"
              className="text-button"
              aria-label={`${user.active ? 'Switch off' : 'Switch on'} ${user.name}`}
              onClick={() => setActive(user, !user.active)}
            >
              {user.active ? 'Switch off' : 'Switch on'}
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <div className="page-title page-title-actions">
        <div>
          <h1>Users</h1>
          <p>Until the backend is ready, users are saved only in this browser. They cannot log in on another phone or computer.</p>
        </div>
        <Button onClick={() => setDialog({})}>Add user</Button>
      </div>
      <Card title="All users" description={`${users.filter((user) => user.active).length} active`}>
        <DataTable
          label="Users"
          columns={columns}
          rows={users}
          rowKey={(user) => user.userId}
          emptyMessage="No users yet."
        />
      </Card>
      {dialog && <UserDialog editing={dialog.editing} onClose={() => setDialog(null)} />}
    </>
  );
}
