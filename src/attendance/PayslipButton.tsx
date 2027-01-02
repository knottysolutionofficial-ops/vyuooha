import { useState } from 'react';
import { Button } from '../components/Button';
import { useNotify } from '../layout/NoticeContext';
import { downloadFile } from '../utils/whatsapp';
import type { Payslip } from './attendance';
import { monthName, payslipPdf } from './payslipPdf';

export function PayslipButton({ slip }: { slip: Payslip }) {
  const notify = useNotify();
  const [busy, setBusy] = useState(false);
  const download = async () => {
    setBusy(true);
    try {
      downloadFile(await payslipPdf(slip));
    } catch {
      notify('The PDF could not be made. Try again.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Button
      className="button-secondary button-small"
      disabled={busy}
      aria-label={`Download payslip of ${slip.name}, ${monthName(slip.month)}`}
      onClick={download}
    >
      {busy ? 'Making PDF' : 'Download PDF'}
    </Button>
  );
}
