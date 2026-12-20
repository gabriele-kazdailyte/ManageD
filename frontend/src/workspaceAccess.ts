// Who may delete a workspace or add members to it. Mirrors WorkspaceService.CanManage on the server: the server
// still checks every request, this only keeps the app from offering buttons that would fail with a 403.
// A null owner means a workspace made before owners existed, which any member can manage.
export function canManageWorkspace(ownerId: string | null, userId: string) {
  return ownerId === null || ownerId === userId
}
