import { useSearchParams } from 'react-router-dom';
import { hasService } from '../billing/added';
import { withoutPages } from '../components/Paged';
import { SelectField } from '../components/SelectField';
import { SERVICES, type Lead } from '../types/lead';

const SERVICE = 'service';

/** The chosen service. It lives in the address, so coming back from a lead keeps it. */
export function useServiceFilter() {
  const [params] = useSearchParams();
  const service = SERVICES.find((item) => item === params.get(SERVICE)) ?? null;
  return { service, matches: (lead: Lead) => service === null || hasService(lead, service) };
}

/** Shows only the appointments for one service. */
export function ServiceFilter() {
  const [params, setParams] = useSearchParams();
  const { service } = useServiceFilter();

  return (
    <div className="form-grid filters">
      <SelectField
        label="Type of service"
        options={SERVICES}
        placeholder="All services"
        value={service ?? ''}
        onChange={(event) => {
          const next = withoutPages(params);
          if (event.target.value) next.set(SERVICE, event.target.value);
          else next.delete(SERVICE);
          setParams(next, { replace: true });
        }}
      />
    </div>
  );
}
