import { useState, type FormEvent } from 'react';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { CheckboxField } from '../components/CheckboxField';
import { TextField } from '../components/TextField';
import { useNotify } from '../layout/NoticeContext';
import { BRANCHES, type Branch } from '../types/lead';
import { useAttendance } from './AttendanceContext';
import type { AttendanceRules } from './attendance';
import { currentPosition, parsePoint, PROBLEMS } from './location';

const NUMBERS = [
  { key: 'hours', label: 'Hours a day without a set shift', min: 1, max: 24 },
  { key: 'weekOffs', label: 'Week offs in a month', min: 0, max: 10 },
  { key: 'halfDayHours', label: 'Half day when shorter than (hours)', min: 0, max: 12 },
  { key: 'graceMinutes', label: 'Late after (minutes)', min: 0, max: 120 },
  { key: 'lateCutHours', label: 'Salary cut for coming late (hours)', min: 0, max: 8 },
  { key: 'overtimeFrom', label: 'Overtime counts from (minutes a day)', min: 0, max: 240 },
  { key: 'overtimeRate', label: 'Overtime pay (times normal)', min: 0, max: 5 },
  { key: 'radius', label: 'Radius around the office (metres)', min: 20, max: 1000 },
] as const satisfies readonly { key: keyof AttendanceRules; label: string; min: number; max: number }[];

/** The working hours, and where the offices are. */
export function RulesCard() {
  const { rules, saveRules } = useAttendance();
  const notify = useNotify();
  const [numbers, setNumbers] = useState<Record<string, string>>(() =>
    Object.fromEntries(NUMBERS.map(({ key }) => [key, String(rules[key])])),
  );
  const [places, setPlaces] = useState(
    () =>
      Object.fromEntries(
        BRANCHES.map((branch) => {
          const point = rules.offices[branch];
          return [branch, point ? `${point.lat}, ${point.lng}` : ''];
        }),
      ) as Record<Branch, string>,
  );
  const [staffSeeSalary, setStaffSeeSalary] = useState(rules.staffSeeSalary);
  const [sandwich, setSandwich] = useState(rules.sandwich);
  const [submitted, setSubmitted] = useState(false);
  const [finding, setFinding] = useState<Branch | null>(null);
  const [problem, setProblem] = useState('');

  const numberError = ({ key, min, max }: (typeof NUMBERS)[number]) => {
    const text = numbers[key]?.trim() ?? '';
    const value = Number(text);
    return !text || !Number.isFinite(value) || value < min || value > max
      ? `Enter ${min} to ${max}`
      : undefined;
  };
  const placeError = (branch: Branch) =>
    places[branch].trim() && !parsePoint(places[branch])
      ? 'Paste it as in Google Maps, such as 11.0231, 76.9661'
      : undefined;

  const useHere = async (branch: Branch) => {
    setFinding(branch);
    setProblem('');
    const here = await currentPosition();
    setFinding(null);
    if (typeof here === 'string') setProblem(PROBLEMS[here]);
    else if (here.accuracy > 100) {
      setProblem(
        `This device knows its place only to ${Math.round(here.accuracy)} metres. Use a phone with GPS, or paste the place from Google Maps.`,
      );
    } else setPlaces((now) => ({ ...now, [branch]: `${here.lat.toFixed(6)}, ${here.lng.toFixed(6)}` }));
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (NUMBERS.some(numberError) || BRANCHES.some(placeError)) return;
    const undo = saveRules({
      ...rules,
      ...Object.fromEntries(NUMBERS.map(({ key }) => [key, Number(numbers[key])])),
      offices: Object.fromEntries(
        BRANCHES.map((branch) => [branch, parsePoint(places[branch])]),
      ) as AttendanceRules['offices'],
      staffSeeSalary,
      sandwich,
    });
    setSubmitted(false);
    notify('Attendance settings saved.', undo);
  };

  return (
    <Card title="Office location and working hours">
      <form className="rules" onSubmit={handleSubmit} noValidate autoComplete="off">
        {BRANCHES.map((branch) => (
          <div key={branch} className="office">
            <TextField
              label={`${branch} office location`}
              placeholder="Latitude, longitude"
              value={places[branch]}
              onChange={(event) => setPlaces({ ...places, [branch]: event.target.value })}
              error={submitted ? placeError(branch) : undefined}
              hint="In Google Maps, press and hold on the studio and copy the numbers"
            />
            <Button
              className="button-secondary button-small"
              disabled={finding !== null}
              aria-label={`Use my location for ${branch}`}
              onClick={() => useHere(branch)}
            >
              {finding === branch ? 'Finding' : 'I am there now'}
            </Button>
          </div>
        ))}
        <p role="alert" className="punch-problem">
          {problem}
        </p>
        <div className="form-grid">
          {NUMBERS.map((item) => (
            <TextField
              key={item.key}
              label={item.label}
              inputMode="decimal"
              required
              value={numbers[item.key] ?? ''}
              onChange={(event) => setNumbers({ ...numbers, [item.key]: event.target.value })}
              error={submitted ? numberError(item) : undefined}
            />
          ))}
        </div>
        <CheckboxField
          label="Sandwich leave: a week off between two days of leave is leave too"
          checked={sandwich}
          onChange={(event) => setSandwich(event.target.checked)}
        />
        <CheckboxField
          label="Staff can see their own salary"
          checked={staffSeeSalary}
          onChange={(event) => setStaffSeeSalary(event.target.checked)}
        />
        <p className="muted">New hours and pay rules also change the figures of earlier months, but not the payslips already given. Staff always see a payslip once it is given.</p>
        <Button type="submit">Save settings</Button>
      </form>
    </Card>
  );
}
