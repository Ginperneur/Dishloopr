import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { parsePriceInput, priceInputValue } from '@/lib/priceInput';

/** Price of one dish; saves on leaving the field or pressing Enter. */
export function DishPriceInput({ dishName, price, onSave }: {
  dishName: string;
  price: number | null;
  onSave: (price: number | null) => Promise<boolean>;
}) {
  const [value, setValue] = useState(priceInputValue(price));
  const [saving, setSaving] = useState(false);
  useEffect(() => setValue(priceInputValue(price)), [price]);

  const save = async () => {
    const next = parsePriceInput(value);
    if (next === undefined) {
      toast.error('Vul een geldige prijs in, bijvoorbeeld 12,50.');
      return;
    }
    if (next === (Number(price) || null)) {
      setValue(priceInputValue(price));
      return;
    }
    setSaving(true);
    const ok = await onSave(next);
    setSaving(false);
    setValue(priceInputValue(ok ? next : price));
  };

  return (
    <div className="relative w-24 shrink-0">
      <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-muted-foreground" aria-hidden="true">€</span>
      <Input
        inputMode="decimal"
        value={value}
        placeholder="Prijs"
        aria-label={`Prijs van ${dishName}`}
        disabled={saving}
        onChange={(e) => setValue(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
        className="h-9 pl-6 text-right tabular-nums"
      />
    </div>
  );
}
