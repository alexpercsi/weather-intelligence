import { Home, Star } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { usePreferences } from '@/store/preferences';
import { useIsSaved, useSavedLocations } from '@/store/savedLocations';
import type { GeoLocation } from '@/types/domain';
import { isSamePlace } from '@/utils/places';

interface PlaceActionsProps {
  location: GeoLocation;
  /** Disabled while the place name is still being looked up. */
  isDisabled?: boolean;
}

/** Save the place and/or make it the default shown when the app opens. */
export function PlaceActions({ location, isDisabled = false }: PlaceActionsProps) {
  const isSaved = useIsSaved(location);
  const toggleSaved = useSavedLocations((state) => state.toggleSaved);
  const defaultLocation = usePreferences((state) => state.defaultLocation);
  const setDefaultLocation = usePreferences((state) => state.setDefaultLocation);
  const isDefault = defaultLocation !== null && isSamePlace(defaultLocation, location);

  const onToggleSaved = () => {
    toggleSaved(location);
    toast.success(
      isSaved ? `Removed ${location.name} from saved places` : `Saved ${location.name}`,
    );
  };
  const onToggleDefault = () => {
    setDefaultLocation(isDefault ? null : location);
    toast.success(
      isDefault ? 'Default location cleared' : `${location.name} now opens when you start the app`,
    );
  };

  return (
    <div className="flex items-center gap-1">
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={isSaved ? 'Remove from saved places' : 'Save this place'}
            aria-pressed={isSaved}
            disabled={isDisabled}
            onClick={onToggleSaved}
          >
            <Star aria-hidden className={cn(isSaved && 'fill-current text-primary')} />
          </Button>
        </TooltipTrigger>
        <TooltipContent>{isSaved ? 'Saved place' : 'Save this place'}</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={isDefault ? 'Clear default location' : 'Set as default location'}
            aria-pressed={isDefault}
            disabled={isDisabled}
            onClick={onToggleDefault}
          >
            <Home aria-hidden className={cn(isDefault && 'fill-current text-primary')} />
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          {isDefault ? 'Default location' : 'Set as default location'}
        </TooltipContent>
      </Tooltip>
    </div>
  );
}
