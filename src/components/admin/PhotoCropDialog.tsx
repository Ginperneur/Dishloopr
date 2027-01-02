import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Slider } from '@/components/ui/slider';

/** Lets the owner choose which part of an upright photo is shown. onDone(null) skips the photo. */
export function PhotoCropDialog({ url, onDone }: { url: string; onDone: (position: number | null) => void }) {
  const [position, setPosition] = useState(50);
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onDone(null); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Kies de uitsnede</DialogTitle>
          <DialogDescription>
            Deze foto is staand of vierkant. Je pagina toont foto’s liggend. Schuif tot het gerecht of de zaak goed in beeld staat.
          </DialogDescription>
        </DialogHeader>
        <div className="aspect-video overflow-hidden rounded-lg border bg-muted">
          <img src={url} alt="Voorbeeld van de uitsnede" className="h-full w-full object-cover" style={{ objectPosition: `50% ${position}%` }} />
        </div>
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          <span>Boven</span>
          <Slider value={[position]} onValueChange={([p]) => setPosition(p)} max={100} step={1} aria-label="Uitsnede van boven naar onder" />
          <span>Onder</span>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onDone(null)}>Foto overslaan</Button>
          <Button onClick={() => onDone(position)}>Uitsnede gebruiken</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
