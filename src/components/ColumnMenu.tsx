import * as Popover from '@radix-ui/react-popover'
import type { ColumnDef } from '../types.js'
import { MoreVertical, PinIcon } from './icons.js'

export function ColumnMenu<T>({
  column,
  effectivePinned,
  onPin,
}: {
  column: ColumnDef<T>
  effectivePinned: 'left' | 'right' | undefined
  onPin: (pinned: 'left' | 'right' | null) => void
}) {
  if (column.userCustomizable === false) return null

  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label={`More options for ${column.name}`}
          className="rounded p-0.5 text-base-content/30 hover:text-base-content/70"
        >
          <MoreVertical className="size-3.5" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          className="z-50 w-48 rounded-xl border border-base-300 bg-base-100 p-2 shadow-lg"
        >
          <p className="px-1.5 py-1 text-2xs font-semibold uppercase tracking-wide text-base-content/50">Pin</p>
          <div className="flex gap-1 px-1">
            {(['left', 'right'] as const).map((side) => (
              <button
                key={side}
                type="button"
                onClick={() => onPin(effectivePinned === side ? null : side)}
                className={`flex flex-1 items-center justify-center gap-1 rounded-lg border px-2 py-1 text-xs ${
                  effectivePinned === side ? 'border-primary bg-primary/10 text-primary' : 'border-base-300 hover:bg-base-200'
                }`}
              >
                <PinIcon className="size-3" />
                {side === 'left' ? 'Left' : 'Right'}
              </button>
            ))}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
