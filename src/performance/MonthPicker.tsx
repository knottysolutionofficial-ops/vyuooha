import { SelectField } from '../components/SelectField';
import type { MonthOption } from './performance';

interface MonthPickerProps {
  months: readonly MonthOption[];
  month: MonthOption;
  onChange: (key: string) => void;
}

/** This month first, then the ones before it. */
export function MonthPicker({ months, month, onChange }: MonthPickerProps) {
  return (
    <div className="month-picker">
      <SelectField
        label="Month"
        options={months.map(({ name }) => name).reverse()}
        value={month.name}
        onChange={(event) =>
          onChange(months.find(({ name }) => name === event.target.value)?.key ?? '')
        }
      />
    </div>
  );
}
