import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { REVIEW_REASONS, type ReviewReason } from '@/lib/reviewReasons';

/** The fixed grounds to report or remove a review. A low score is not one of them. */
export function ReviewReasonSelect({ value, onChange }: { value: ReviewReason | ''; onChange: (r: ReviewReason) => void }) {
  return (
    <RadioGroup value={value} onValueChange={(v) => onChange(v as ReviewReason)} aria-label="Reden" className="gap-0">
      {Object.entries(REVIEW_REASONS).map(([key, label]) => (
        <label key={key} className="flex min-h-[44px] cursor-pointer sm:min-h-[36px] items-center gap-3 text-sm">
          <RadioGroupItem value={key} />
          {label}
        </label>
      ))}
    </RadioGroup>
  );
}
