import { useRef, useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth, type LoginResult } from '../auth/AuthContext';
import { MIN_PASSWORD_LENGTH } from '../auth/password';
import { useUsers } from '../auth/UsersContext';
import { Button } from '../components/Button';
import { Logo } from '../components/Logo';
import { TextField } from '../components/TextField';

interface LoginErrors {
  username?: string;
  password?: string;
}

function validate(username: string, password: string): LoginErrors {
  const errors: LoginErrors = {};
  if (!username.trim()) errors.username = 'Enter your username';
  if (!password) errors.password = 'Enter your password';
  else if (password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;
  }
  return errors;
}

export function LoginPage() {
  const auth = useAuth();
  const { users } = useUsers();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  /** What was typed when a login failed, so the message goes away once it is changed. */
  const [failed, setFailed] = useState<{
    username: string;
    password: string;
    result: LoginResult;
  }>();
  const usernameInput = useRef<HTMLInputElement>(null);
  const passwordInput = useRef<HTMLInputElement>(null);

  if (auth.user) return <Navigate to="/dashboard" replace />;

  // Errors wait for the first submit, then update while typing.
  const errors = submitted ? validate(username, password) : {};
  if (failed?.result === 'unknown-user' && failed.username === username) {
    errors.username = 'No active user has this username';
  }
  if (
    failed?.result === 'wrong-password' &&
    failed.username === username &&
    failed.password === password
  ) {
    errors.password = 'Wrong password';
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    const found = validate(username, password);
    if (found.username) return usernameInput.current?.focus();
    if (found.password) return passwordInput.current?.focus();
    const result = await auth.login(username.trim(), password);
    if (result === 'ok') return;
    setFailed({ username, password, result });
    (result === 'unknown-user' ? usernameInput : passwordInput).current?.focus();
  };

  return (
    <main className="login">
      <div className="login-photo">
        <img src="/img/login-artist.jpg" alt="" />
      </div>
      <div className="login-panel">
        <Logo width={220} />
        <form className="login-form" onSubmit={handleSubmit} noValidate>
          <h1>Log in to the CRM</h1>
          <TextField
            ref={usernameInput}
            label="Username"
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            error={errors.username}
          />
          <TextField
            ref={passwordInput}
            label="Password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            error={errors.password}
            action={
              <button
                type="button"
                className="field-action"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            }
          />
          <Button type="submit">Log in</Button>
        </form>
        {/* Only in "npm run dev". Remove it when the backend checks passwords. */}
        {import.meta.env.DEV && (
          <section className="demo-logins" aria-labelledby="demo-title">
            <h2 id="demo-title">Demo: log in with one click</h2>
            <ul>
              {users
                .filter((user) => user.active)
                .map((user) => (
                  <li key={user.userId}>
                    <button type="button" onClick={() => auth.loginAs(user)}>
                      {user.name}
                    </button>
                  </li>
                ))}
            </ul>
          </section>
        )}
      </div>
    </main>
  );
}
