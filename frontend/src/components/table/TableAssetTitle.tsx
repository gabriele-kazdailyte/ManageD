type TableAssetTitleProps = {
  titleDraft: string
  onTitleChange: (title: string) => void
  onCommitTitle: () => void
}

export default function TableAssetTitle({ titleDraft, onTitleChange, onCommitTitle }: TableAssetTitleProps) {
  return (
    <input
      className="table-asset__title nodrag"
      value={titleDraft}
      aria-label="Table name"
      onChange={(event) => onTitleChange(event.currentTarget.value)}
      onBlur={onCommitTitle}
    />
  )
}
