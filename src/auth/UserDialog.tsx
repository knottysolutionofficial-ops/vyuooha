import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '../components/Button';
import { ChoiceField } from '../components/ChoiceField';
import { ShowHideButton } from '../components/ShowHideButton';
import { TextField } from '../components/TextField';
import { useNotify } from '../layout/NoticeContext';
import { useLeads } from '../leads/LeadsContext';
import { BRANCHES } from '../types/lead';
import { ROLES, type User } from '../types/user';
import { ROLE_HINTS, seesBothBranches } from './access';
import { useSignedInUser } from './AuthContext';
import { hashPassword, MIN_PASSWORD_LENGTH } from './password';
import { useUsers } from './UsersContext';

interface UserDialogProps {
  /** Leave out to add a new user. */
  editing?: User | undefined;
  onClose: () => void;
}

export function UserDialog({ editing, onClose }: UserDialogProps) {
  const { users, saveUser } = useUsers();
  const { renameStaff } = useLeads();
  const me = useSignedInUser();
  const notify = useNotify();
  const dialog = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(editing?.name ?? '');
  const [username, setUsername] = useState(editing?.username ?? '');
  const [roleText, setRole] = useState<string>(editing?.role ?? 'Artist');
  const [branchText, setBranch] = useState<string>(editing?.branch ?? '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);

  const isMe = editing?.userId === me.userId;
  const role = ROLES.find((item) => item === roleText) ?? 'Artist';
  const everywhere = seesBothBranches(role);
  // Only the MD makes someone an MD or manager
  const roles = ROLES.filter((item) => me.role === 'MD' || !seesBothBranches(item));
  const branch = everywhere ? 'All' : BRANCHES.find((item) => item === branchText);
  const cleanName = name.trim().replace(/\s+/g, ' ');
  const login = username.trim().toLowerCase();
  const others = users.filter((user) => user.userId !== editing?.userId);

  const nameError = !cleanName
    ? 'Enter the name'
    : others.some((user) => user.name.toLowerCase() === cleanName.toLowerCase())
      ? 'Another user already has this name'
      : undefined;
  const usernameError = !/^[a-z0-9._]{2,20}$/.test(login)
    ? 'Use 2 to 20 letters, numbers, dots or underscores'
    : others.some((user) => user.username === login)
      ? 'This username is already taken'
      : undefined;

  // When editing, an empty password means "keep the current one"
  const passwordError =
    (!editing || password) && password.length < MIN_PASSWORD_LENGTH
      ? `Use at least ${MIN_PASSWORD_LENGTH} characters`
      : undefined;

  useEffect(() => dialog.current?.showModal(), []);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (nameError || usernameError || passwordError || !branch || saving) return;
    setSaving(true);
    const newPassword = password ? await hashPassword(password) : (editing?.password ?? null);
    saveUser({
      userId: editing?.userId,
      name: cleanName,
      username: login,
      role,
      branch,
      active: editing?.active ?? true,
      password: newPassword,
    });
    if (editing && editing.name !== cleanName) renameStaff(editing.name, cleanName);
    notify(editing ? `${cleanName} updated.` : `${cleanName} added. Username: ${login}`);
    onClose();
  };

  return (
    <dialog ref={dialog} className="dialog" aria-labelledby="user-title" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate autoComplete="off">
        <h2 id="user-title">{editing ? `Edit ${editing.name}` : 'Add user'}</h2>
        <TextField
          label="Name"
          required
          value={name}
          onChange={(event) => setName(event.target.value)}
          error={submitted ? nameError : undefined}
        />
        {isMe ? (
          <p className="muted">You cannot change your own role.</p>
        ) : (
          <ChoiceField
            label="Role"
            name="role"
            options={roles}
            required
            value={role}
            onChange={(event) => setRole(event.target.value)}
            hint={ROLE_HINTS[role]}
          />
        )}
        {!everywhere && (
          <ChoiceField
            label="Branch"
            name="branch"
            options={BRANCHES}
            hint="They see only the entries of this branch"
            required
            value={branchText}
            onChange={(event) => setBranch(event.target.value)}
            error={submitted && !branch ? 'Choose a branch' : undefined}
          />
        )}
        <TextField
          label="Username"
          required
          autoCapitalize="none"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          hint="They log in with this"
          error={submitted ? usernameError : undefined}
        />
        <TextField
          label={editing ? 'New password' : 'Password'}
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          required={!editing}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          hint={
            editing?.password
              ? 'Leave empty to keep the current password'
              : editing
                ? 'No password set yet, so any password logs them in'
                : 'Tell them this password yourself. It cannot be shown again'
          }
          error={submitted ? passwordError : undefined}
          action={
            <ShowHideButton
              what="password"
              shown={showPassword}
              onToggle={() => setShowPassword(!showPassword)}
            />
          }
        />
        <div className="dialog-actions">
          <Button className="button-secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {editing ? 'Save user' : 'Add user'}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
