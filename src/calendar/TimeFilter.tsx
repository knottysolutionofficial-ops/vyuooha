import { useSearchParams } from 'react-router-dom';
import { withoutPages } from '../components/Paged';
import { TextField } from '../components/TextField';
import { isWithinTimes } from './appointments';
import type { Lead } from '../types/lead';

const FROM = 'from-time';
const TO = 'to-time';

/** The chosen times. They live in the address, so coming back from a lead keeps them. */
export function useTimeFilter() {
  const [params] = useSearchParams();
  const from = params.get(FROM) ?? '';
  const to = params.get(TO) ?? '';
  const wrongOrder = from !== '' && to !== '' && to < from;
  return {
    from,
    to,
    wrongOrder,
    /** False while the times cannot be used, so everything stays on the page. */
    active: (from !== '' || to !== '') && !wrongOrder,
    matches: (lead: Lead) => wrongOrder || isWithinTimes(lead, from, to),
  };
}

/** Shows only the appointments between two times of the day. Either end can be left empty. */
export function TimeFilter() {
  const [params, setParams] = useSearchParams();
  const { from, to, wrongOrder, active } = useTimeFilter();

  const change = (values: Record<string, string>) => {
    const next = withoutPages(params);
    for (const [name, value] of Object.entries(values)) {
      if (value) next.set(name, value);
      else next.delete(name);
    }
    setParams(next, { replace: true });
  };

  return (
    <div className="form-grid filters" role="group" aria-label="Filter by appointment time">
      <TextField
        label="From time"
        type="time"
        step={900}
        value={from}
        onChange={(event) => change({ [FROM]: event.target.value })}
        hint={active ? 'Appointments without a time are hidden' : undefined}
      />
      <TextField
        label="To time"
        type="time"
        step={900}
        value={to}
        onChange={(event) => change({ [TO]: event.target.value })}
        error={wrongOrder ? 'This is before the From time' : undefined}
      />
      {(from || to) && (
        <button
          type="button"
          className="text-button clear-times"
          onClick={() => change({ [FROM]: '', [TO]: '' })}
        >
          Clear times
        </button>
      )}
    </div>
  );
}
