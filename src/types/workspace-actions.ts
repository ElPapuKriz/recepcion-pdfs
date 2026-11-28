export type WorkspaceActionsProps = {
  disabled: boolean;
  allSelected?: boolean;
  onToggleAll?: () => void;
  onRotateAll?: () => void;
  onClear: () => void;
};
