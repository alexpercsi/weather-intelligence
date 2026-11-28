import { LoaderCircle, LocateFixed } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useCurrentPosition } from '@/hooks/useCurrentPosition';
import { useSelectedLocation } from '@/hooks/useSelectedLocation';

/** Uses the device position (browser permission prompt) as the selected location. */
export function CurrentLocationButton() {
  const { isLocating, locate } = useCurrentPosition();
  const { selectLocation } = useSelectedLocation();

  const onClick = async () => {
    try {
      const { latitude, longitude } = await locate();
      selectLocation({ latitude, longitude, name: '', source: 'device' });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not get your location.');
    }
  };

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          onClick={onClick}
          disabled={isLocating}
          aria-label="Use my current location"
        >
          {isLocating ? (
            <LoaderCircle aria-hidden className="size-5 animate-spin motion-reduce:animate-none" />
          ) : (
            <LocateFixed aria-hidden className="size-5" />
          )}
        </Button>
      </TooltipTrigger>
      <TooltipContent>Use my current location</TooltipContent>
    </Tooltip>
  );
}
