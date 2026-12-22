import { IconTable } from '@tabler/icons-react'

type TableAssetTitleProps = {
  titleDraft: string
  onTitleChange: (title: string) => void
  onCommitTitle: () => void
}

export default function TableAssetTitle({ titleDraft, onTitleChange, onCommitTitle }: TableAssetTitleProps) {
  return (
    <div className="table-asset__title-wrap">
      <IconTable className="table-asset__title-icon" size={16} stroke={2} aria-hidden="true" />
      <input
        className="table-asset__title nodrag"
        value={titleDraft}
        aria-label="Table name"
        onChange={(event) => onTitleChange(event.currentTarget.value)}
        onBlur={onCommitTitle}
      />
    </div>
  )
}
