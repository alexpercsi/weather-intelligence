import { Clock, Globe, LoaderCircle, LocateFixed, MapPin, Search, Star, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { useCurrentPosition } from '@/hooks/useCurrentPosition';
import { useFullPlaceSearch, usePlaceSuggestions } from '@/hooks/usePlaceSearch';
import { useSelectedLocation } from '@/hooks/useSelectedLocation';
import { describeError } from '@/services/http/errors';
import { useRecentLocations } from '@/store/recentLocations';
import { useSavedLocations } from '@/store/savedLocations';
import { useSearchDialog } from '@/store/searchDialog';
import type { GeoLocation } from '@/types/domain';
import { isSamePlace, placeDetail } from '@/utils/places';

function PlaceItem({
  place,
  icon: Icon,
  onSelect,
  onRemove,
  removeLabel = 'recent places',
}: {
  place: GeoLocation;
  icon: typeof MapPin;
  onSelect: (place: GeoLocation) => void;
  onRemove?: (place: GeoLocation) => void;
  /** Where the remove button removes the place from, for its label. */
  removeLabel?: string;
}) {
  const detail = placeDetail(place);
  return (
    <CommandItem value={place.id} onSelect={() => onSelect(place)} className="gap-3">
      <Icon aria-hidden className="size-4 text-muted-foreground" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-medium">{place.name}</span>
        {detail ? <span className="truncate text-xs text-muted-foreground">{detail}</span> : null}
      </span>
      {onRemove ? (
        <button
          type="button"
          aria-label={`Remove ${place.name} from ${removeLabel}`}
          className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          onClick={(event) => {
            event.stopPropagation();
            onRemove(place);
          }}
          onPointerDown={(event) => event.stopPropagation()}
        >
          <X aria-hidden className="size-3.5" />
        </button>
      ) : null}
    </CommandItem>
  );
}

function StatusRow({ children }: { children: React.ReactNode }) {
  return (
    <div role="status" className="flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground">
      {children}
    </div>
  );
}

interface LocationSearchProps {
  className?: string;
}

/**
 * Place search dialog. Type-ahead uses Open-Meteo geocoding (debounced). "Search all places"
 * runs one Nominatim query on explicit request, as Nominatim's usage policy requires.
 */
export function LocationSearch({ className }: LocationSearchProps) {
  const isOpen = useSearchDialog((state) => state.isOpen);
  const openDialog = useSearchDialog((state) => state.open);
  const closeDialog = useSearchDialog((state) => state.close);
  const [query, setQuery] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState<string | null>(null);

  const { selectLocation } = useSelectedLocation();
  const saved = useSavedLocations((state) => state.saved);
  const removeSaved = useSavedLocations((state) => state.removeSaved);
  const allRecent = useRecentLocations((state) => state.recent);
  const recent = allRecent.filter((place) => !saved.some((item) => isSamePlace(item, place)));
  const removeRecent = useRecentLocations((state) => state.removeRecent);
  const { isLocating, locate } = useCurrentPosition();
  const suggestions = usePlaceSuggestions(query);
  const fullSearch = useFullPlaceSearch(submittedQuery);

  const trimmed = query.trim();

  // Highlight the first suggestion when results arrive, so Enter picks a place rather than
  // starting a full (Nominatim) search.
  const [highlighted, setHighlighted] = useState('');
  const [lastFirstSuggestionId, setLastFirstSuggestionId] = useState<string>();
  const firstSuggestionId = suggestions.data?.[0]?.id;
  if (firstSuggestionId !== lastFirstSuggestionId) {
    setLastFirstSuggestionId(firstSuggestionId);
    if (firstSuggestionId) setHighlighted(firstSuggestionId);
  }
  const isFullSearchCurrent = submittedQuery !== null && submittedQuery === trimmed;

  // Open with "/" or Ctrl/Cmd+K, unless the user is typing somewhere.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isTyping =
        target?.isContentEditable ||
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName ?? '');
      if (
        (event.key === 'k' && (event.metaKey || event.ctrlKey)) ||
        (event.key === '/' && !isTyping)
      ) {
        event.preventDefault();
        openDialog();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openDialog]);

  const close = () => {
    closeDialog();
    setQuery('');
    setSubmittedQuery(null);
  };

  const choose = (place: GeoLocation) => {
    selectLocation(place);
    close();
  };

  const useMyLocation = async () => {
    try {
      const { latitude, longitude } = await locate();
      // An empty name asks the app to look the place name up.
      selectLocation({ latitude, longitude, name: '', source: 'device' });
      close();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not get your location.');
    }
  };

  const suggestionError = suggestions.isError
    ? describeError(suggestions.error, 'Place suggestions')
    : null;
  const fullSearchError = fullSearch.isError
    ? describeError(fullSearch.error, 'Place search')
    : null;

  return (
    <>
      {/* The visible text is the accessible name (screen-reader only below lg). */}
      <Button variant="outline" onClick={openDialog} className={className}>
        <Search aria-hidden className="size-4" />
        <span className="sr-only flex-1 text-left font-normal text-muted-foreground lg:not-sr-only">
          Search city or place…
        </span>
        <kbd
          aria-hidden
          className="hidden rounded border bg-muted px-1.5 font-mono text-[10px] text-muted-foreground lg:inline"
        >
          /
        </kbd>
      </Button>

      <Dialog open={isOpen} onOpenChange={(open) => (open ? openDialog() : close())}>
        <DialogContent
          className="top-[12%] translate-y-0 overflow-hidden p-0 sm:max-w-lg"
          showCloseButton={false}
        >
          <DialogTitle className="sr-only">Search places</DialogTitle>
          <DialogDescription className="sr-only">
            Type a city or place name. Choose “Search all places” for addresses and regions.
          </DialogDescription>
          <Command shouldFilter={false} loop value={highlighted} onValueChange={setHighlighted}>
            <CommandInput
              value={query}
              onValueChange={setQuery}
              placeholder="City, region or address…"
              aria-label="Place name"
            />
            <CommandList className="max-h-[min(60vh,26rem)]">
              {trimmed.length < 2 ? (
                <>
                  <CommandGroup heading="Location">
                    <CommandItem value="__current__" onSelect={useMyLocation} disabled={isLocating}>
                      {isLocating ? (
                        <LoaderCircle
                          aria-hidden
                          className="size-4 animate-spin motion-reduce:animate-none"
                        />
                      ) : (
                        <LocateFixed aria-hidden className="size-4 text-muted-foreground" />
                      )}
                      Use my current location
                    </CommandItem>
                  </CommandGroup>
                  {saved.length > 0 ? (
                    <CommandGroup heading="Saved">
                      {saved.map((place) => (
                        <PlaceItem
                          key={place.id}
                          place={place}
                          icon={Star}
                          onSelect={choose}
                          onRemove={(item) => removeSaved(item.id)}
                          removeLabel="saved places"
                        />
                      ))}
                    </CommandGroup>
                  ) : null}
                  {recent.length > 0 ? (
                    <CommandGroup heading="Recent">
                      {recent.map((place) => (
                        <PlaceItem
                          key={place.id}
                          place={place}
                          icon={Clock}
                          onSelect={choose}
                          onRemove={(item) => removeRecent(item.id)}
                        />
                      ))}
                    </CommandGroup>
                  ) : null}
                </>
              ) : (
                <>
                  <CommandGroup heading="Places">
                    {suggestions.isSearching && !suggestions.data ? (
                      <StatusRow>
                        <LoaderCircle
                          aria-hidden
                          className="size-4 animate-spin motion-reduce:animate-none"
                        />
                        Searching…
                      </StatusRow>
                    ) : suggestionError ? (
                      <StatusRow>
                        {suggestionError.title}. Use “Search all places” below instead.
                      </StatusRow>
                    ) : suggestions.data?.length === 0 ? (
                      <StatusRow>No matching cities. Try “Search all places” below.</StatusRow>
                    ) : (
                      suggestions.data?.map((place) => (
                        <PlaceItem key={place.id} place={place} icon={MapPin} onSelect={choose} />
                      ))
                    )}
                  </CommandGroup>
                  <CommandSeparator />
                  <CommandGroup heading="Addresses, regions and other places">
                    {isFullSearchCurrent && fullSearch.isFetching ? (
                      <StatusRow>
                        <LoaderCircle
                          aria-hidden
                          className="size-4 animate-spin motion-reduce:animate-none"
                        />
                        Searching OpenStreetMap…
                      </StatusRow>
                    ) : isFullSearchCurrent && fullSearchError ? (
                      <StatusRow>
                        {fullSearchError.title}. {fullSearchError.detail}
                      </StatusRow>
                    ) : isFullSearchCurrent && fullSearch.data ? (
                      fullSearch.data.length === 0 ? (
                        <StatusRow>No places found for “{trimmed}”.</StatusRow>
                      ) : (
                        fullSearch.data.map((place) => (
                          <PlaceItem key={place.id} place={place} icon={Globe} onSelect={choose} />
                        ))
                      )
                    ) : (
                      <CommandItem
                        value="__search_all__"
                        onSelect={() => setSubmittedQuery(trimmed)}
                      >
                        <Globe aria-hidden className="size-4 text-muted-foreground" />
                        <span>
                          Search all places for <span className="font-medium">“{trimmed}”</span>
                        </span>
                      </CommandItem>
                    )}
                  </CommandGroup>
                </>
              )}
            </CommandList>
            <p className="border-t px-3 py-2 text-[11px] text-muted-foreground">
              Place data: Open-Meteo Geocoding and Nominatim, © OpenStreetMap contributors
            </p>
          </Command>
        </DialogContent>
      </Dialog>
    </>
  );
}
