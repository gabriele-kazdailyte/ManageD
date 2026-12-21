import { useState } from 'react'
import { Link, useMatch } from 'react-router-dom'
import { useMediaQuery } from '@mantine/hooks'
import { ActionIcon, Tooltip } from '@mantine/core'
import { IconCalendar, IconChevronsLeft, IconChevronsRight, IconHome2, IconLayoutBoard, IconTable } from '@tabler/icons-react'
import { useView, type WorkspaceView } from '../context/ViewContext'
import { useWorkspaceList } from '../context/WorkspaceListContext'
import { WS_TILES, iconLetter } from '../workspaceStyle'
import ProfileMenu from './ProfileMenu'
import './Sidebar.css'

const VIEWS: { value: WorkspaceView; label: string; icon: React.ReactNode }[] = [
  { value: 'board', label: 'Board', icon: <IconLayoutBoard size={18} stroke={1.75} /> },
  { value: 'calendar', label: 'Calendar', icon: <IconCalendar size={18} stroke={1.75} /> },
]

function Sidebar() {
  const { workspaces } = useWorkspaceList()
  const { view, setView } = useView()
  const activeId = useMatch('/workspaces/:workspaceId')?.params.workspaceId
  const onHome = useMatch({ path: '/', end: true })
  const onTable = useMatch({ path: '/table', end: true })
  const [userCollapsed, setUserCollapsed] = useState(false)
  // On a small screen the sidebar is always the icon rail.
  const isSmall = useMediaQuery('(max-width: 900px)') ?? false
  const collapsed = isSmall || userCollapsed

  return (
    <aside className="sidebar" data-collapsed={collapsed ? '' : undefined} aria-label="Workspaces">
      <div className="sidebar__header">
        {collapsed ? null : <h2 className="sidebar__title">Workspaces</h2>}
        <Tooltip label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} position="right" openDelay={300}>
          <ActionIcon
            variant="subtle"
            color="gray"
            size="md"
            className="sidebar__toggle"
            onClick={() => setUserCollapsed(!userCollapsed)}
            disabled={isSmall}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
          >
            {collapsed ? <IconChevronsRight size={16} /> : <IconChevronsLeft size={16} />}
          </ActionIcon>
        </Tooltip>
      </div>

      <nav className="sidebar__nav" aria-label="Main">
        <Tooltip label="Home" position="right" disabled={!collapsed}>
          <Link
            className="sidebar__row"
            to="/"
            aria-current={onHome ? 'page' : undefined}
            // The text is hidden when the sidebar is collapsed, so the name goes on the link itself.
            aria-label={collapsed ? 'Home' : undefined}
          >
            <span className="sidebar__row-icon"><IconHome2 size={18} stroke={1.75} /></span>
            <span className="sidebar__row-name">Home</span>
          </Link>
        </Tooltip>

        <Tooltip label="Table" position="right" disabled={!collapsed}>
          <Link
            className="sidebar__row"
            to="/table"
            aria-current={onTable ? 'page' : undefined}
            aria-label={collapsed ? 'Table' : undefined}
          >
            <span className="sidebar__row-icon"><IconTable size={18} stroke={1.75} /></span>
            <span className="sidebar__row-name">Table</span>
          </Link>
        </Tooltip>

        {activeId ? (
          <div className="sidebar__views" role="group" aria-label="Workspace view">
            {VIEWS.map((item) => (
              <Tooltip key={item.value} label={item.label} position="right" disabled={!collapsed}>
                <button
                  type="button"
                  className="sidebar__row"
                  aria-pressed={view === item.value}
                  aria-label={collapsed ? item.label : undefined}
                  onClick={() => setView(item.value)}
                >
                  <span className="sidebar__row-icon">{item.icon}</span>
                  <span className="sidebar__row-name">{item.label}</span>
                </button>
              </Tooltip>
            ))}
          </div>
        ) : null}

        <div className="sidebar__list-heading">
          <span>All workspaces</span>
          <span className="sidebar__count">{workspaces.length}</span>
        </div>

        <ul className="sidebar__list">
          {workspaces.map((workspace, index) => {
            const tile = WS_TILES[index % WS_TILES.length]
            const isActive = workspace.id === activeId
            return (
              <li key={workspace.id}>
                <Tooltip
                  label={workspace.name}
                  position="right"
                  openDelay={150}
                  events={{ hover: true, focus: true, touch: true }}
                >
                  <Link
                    className="sidebar__row"
                    to={`/workspaces/${encodeURIComponent(workspace.id)}`}
                    aria-current={isActive ? 'page' : undefined}
                    aria-label={collapsed ? workspace.name : undefined}
                  >
                    <span className="sidebar__ws-icon" style={{ background: tile.bg, color: tile.fg }} aria-hidden="true">
                      {iconLetter(workspace.name)}
                    </span>
                    <span className="sidebar__row-name">{workspace.name}</span>
                  </Link>
                </Tooltip>
              </li>
            )
          })}
        </ul>
      </nav>

      <div className="sidebar__footer">
        <ProfileMenu compact={collapsed} />
      </div>
    </aside>
  )
}

export default Sidebar
