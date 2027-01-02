import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { TextField } from '../components/TextField';
import { useNotify } from '../layout/NoticeContext';
import { SERVICES, type Branch, type Service } from '../types/lead';
import { lastActualId } from '../utils/leads';
import { useLeads } from './LeadsContext';

/** Where each service of a branch starts counting, such as after its numbers on paper. */
export function ServiceNumbersCard({ branch }: { branch: Branch }) {
  const { leads, oldNumbers, setOldNumbers } = useLeads();
  const notify = useNotify();
  const old = oldNumbers[branch];
  const startOf = (service: Service) => (old[service] ?? 0) + 1;
  const saved = JSON.stringify(SERVICES.map((service) => [service, String(startOf(service))]));
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);

  // Also after Undo, and after a change in another tab
  useEffect(() => setTexts(Object.fromEntries(JSON.parse(saved) as [string, string][])), [saved]);

  const digitsOf = (service: Service) => (texts[service] ?? '').replace(/[\s,]/g, '');
  const errorOf = (service: Service) =>
    /^\d{1,7}$/.test(digitsOf(service)) && Number(digitsOf(service)) > 0
      ? undefined
      : 'Enter a number from 1, such as 1251';

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (SERVICES.some(errorOf)) return;
    const undo = setOldNumbers(
      branch,
      Object.fromEntries(SERVICES.map((service) => [service, Number(digitsOf(service)) - 1])),
    );
    setSubmitted(false);
    notify(`${branch} service numbers saved.`, undo);
  };

  return (
    <Card title={`${branch} service numbers`} description="The first number of each service">
      <form className="rules" onSubmit={handleSubmit} noValidate autoComplete="off">
        <div className="form-grid">
          {SERVICES.map((service) => (
            <TextField
              key={service}
              label={service}
              inputMode="numeric"
              value={texts[service] ?? ''}
              onChange={(event) => setTexts({ ...texts, [service]: event.target.value })}
              error={submitted ? errorOf(service) : undefined}
              hint={`Next: ${lastActualId(leads, { branch, service }, old[service] ?? 0) + 1}`}
            />
          ))}
        </div>
        <p className="muted">
          Changing a start also moves the numbers the CRM already gave for that service.
        </p>
        <Button type="submit">Save numbers</Button>
      </form>
    </Card>
  );
}
