import { Check, Copy } from 'lucide-react';
import { useState } from 'react';
import { Button } from './Button.jsx';
import { copyText } from '../../utils/download.js';
import { useToast } from '../../context/ToastContext.jsx';

export function CopyButton({ value, label = 'Copy', size = 'sm', variant = 'secondary', className }) {
  const { notify } = useToast();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await copyText(typeof value === 'string' ? value : JSON.stringify(value, null, 2));
      setCopied(true);
      notify({ type: 'success', title: 'Copied to clipboard', duration: 2500 });
      setTimeout(() => setCopied(false), 1800);
    } catch {
      notify({ type: 'error', title: 'Could not copy', message: 'Your browser blocked clipboard access.' });
    }
  };

  return (
    <Button variant={variant} size={size} onClick={handleCopy} className={className}>
      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      {copied ? 'Copied' : label}
    </Button>
  );
}
