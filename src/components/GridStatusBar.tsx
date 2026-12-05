export function GridStatusBar({
  totalCount,
  selectedCount,
  entityLabelPlural,
}: {
  totalCount: number
  selectedCount: number
  entityLabelPlural?: string
}) {
  return (
    <span className="text-xs text-base-content/50">
      {selectedCount > 0 ? (
        <span className="font-semibold text-primary">{selectedCount} selected · </span>
      ) : null}
      {totalCount} {entityLabelPlural ?? 'rows'}
    </span>
  )
}
