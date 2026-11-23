import { useState } from 'react';
import { Search } from 'lucide-react';
import { Button } from './ui/Button.jsx';
import { Input, Select } from './ui/Field.jsx';
import { COUNTRIES, flagForCountry, normalizePhone } from '../utils/phone.js';

export function PhoneLookupForm({
  onLookup,
  loading = false,
  disabled = false,
  buttonLabel = 'Look up number',
  compact = false,
}) {
  const [country, setCountry] = useState('ID');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState(null);
  const selected = COUNTRIES.find((item) => item.code === country) || COUNTRIES[0];

  const handleSubmit = (event) => {
    event.preventDefault();
    const normalized = normalizePhone(phone, country);
    if (!normalized.ok) {
      setError(normalized.error);
      return;
    }
    setError(null);
    onLookup({ phone: normalized.phone, country });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className={compact ? 'space-y-4' : 'grid gap-4 sm:grid-cols-[180px_1fr]'}>
        <Select
          label="Country"
          name="country"
          value={country}
          onChange={(event) => {
            setCountry(event.target.value);
            setError(null);
          }}
          disabled={loading || disabled}
        >
          {COUNTRIES.map((item) => (
            <option key={item.code} value={item.code}>
              {flagForCountry(item.code)} {item.label} ({item.dial})
            </option>
          ))}
        </Select>
        <Input
          label="Phone number"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={phone}
          onChange={(event) => {
            setPhone(event.target.value);
            setError(null);
          }}
          placeholder={selected.placeholder}
          hint={
            country === 'ID'
              ? 'Local 08… numbers are normalized to +62. Other countries require + and the country code.'
              : 'Use international format beginning with + and the country code.'
          }
          error={error}
          disabled={loading || disabled}
          required
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" loading={loading} disabled={disabled || !phone.trim()}>
          <Search className="h-4 w-4" />
          {loading ? 'Looking up…' : buttonLabel}
        </Button>
        <p className="text-xs text-slate-400">Validated on this server before any request is sent.</p>
      </div>
    </form>
  );
}
