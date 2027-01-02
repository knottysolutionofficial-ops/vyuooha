import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { isNumber } from '../clients/people';
import { Icon } from '../components/Icon';

/** Finds a customer from any page. The Leads list shows the result, finished customers included. */
export function TopSearch() {
  const navigate = useNavigate();
  const [text, setText] = useState('');
  const search = (event: FormEvent) => {
    event.preventDefault();
    const wanted = text.trim();
    if (!wanted) return;
    if (isNumber(wanted)) navigate('/leads', { state: { search: wanted } });
    else navigate(`/leads?${new URLSearchParams({ search: wanted })}`);
    setText('');
  };
  return (
    <form role="search" className="top-search" onSubmit={search}>
      <Icon name="search" size={18} />
      <input
        type="search"
        aria-label="Search customers"
        placeholder="Search by name, mobile, lead ID or Aadhaar"
        autoComplete="off"
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
    </form>
  );
}
