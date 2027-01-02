import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';

/** Finds a customer from any page. The Leads list shows the result, finished customers included. */
export function TopSearch() {
  const navigate = useNavigate();
  const [text, setText] = useState('');
  const search = (event: FormEvent) => {
    event.preventDefault();
    if (!text.trim()) return;
    navigate(`/leads?${new URLSearchParams({ search: text.trim() })}`);
    setText('');
  };
  return (
    <form role="search" className="top-search" onSubmit={search}>
      <Icon name="search" size={18} />
      <input
        type="search"
        aria-label="Search customers"
        placeholder="Search customers by name, mobile or lead ID"
        autoComplete="off"
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
    </form>
  );
}
