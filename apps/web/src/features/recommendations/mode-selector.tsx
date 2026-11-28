import type { DiscoveryMode } from '@indie/contracts';
import { Button } from '@/components/ui/button';
import { DISCOVERY_MODE_TEXTS } from './modes';

// Botões de alternar, e não de opção: cada seta do teclado num grupo de opções gravaria um modo.
export function ModeSelector({
  mode,
  saving,
  onSelect,
}: {
  mode: DiscoveryMode;
  saving: boolean;
  onSelect: (mode: DiscoveryMode) => void;
}) {
  return (
    <div role="group" aria-labelledby="mode-label" className="space-y-2">
      <span id="mode-label" className="text-sm font-medium">
        Modo de descoberta
      </span>
      <div className="flex flex-wrap gap-4">
        {DISCOVERY_MODE_TEXTS.map(({ mode: option, name, description }) => (
          <div key={option} className="max-w-48 space-y-1">
            <Button
              size="sm"
              variant={option === mode ? 'default' : 'outline'}
              aria-pressed={option === mode}
              aria-describedby={`mode-${option}`}
              disabled={saving}
              onClick={() => option !== mode && onSelect(option)}
            >
              {name}
            </Button>
            <p id={`mode-${option}`} className="text-xs text-muted-foreground">
              {description}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
