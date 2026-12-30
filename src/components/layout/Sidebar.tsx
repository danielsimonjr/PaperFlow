import { useCallback, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { ThumbnailSidebar } from '@components/sidebar/ThumbnailSidebar';
import { OutlinePanel } from '@components/sidebar/OutlinePanel';
import { FourOptionGroup, type FourOptionItem } from '@components/fourjs/FourOptionGroup';
import { useAnnotationStore } from '@stores/annotationStore';
import { useDocumentStore } from '@stores/documentStore';
import { useUIStore } from '@stores/uiStore';
import { paperflowEvents } from '@lib/fourjs/events';
import { cn } from '@utils/cn';

type SidebarTab = 'thumbnails' | 'outline' | 'annotations';

const SIDEBAR_TABS: readonly FourOptionItem<SidebarTab>[] = [
  {
    value: 'thumbnails',
    label: 'Pages',
    title: 'Page Thumbnails',
    testId: 'toggle-thumbnails-btn',
  },
  {
    value: 'outline',
    label: 'Outline',
    title: 'Bookmarks',
    testId: 'sidebar-tab-outline',
  },
  {
    value: 'annotations',
    label: 'Notes',
    title: 'Annotations',
    testId: 'sidebar-tab-annotations',
  },
];

/**
 * Collapsible left sidebar with `@fourjs/ui` `OptionGroup` tabs for page thumbnails,
 * document outline bookmarks, and live annotations list synced with `useUIStore`.
 */
export function Sidebar() {
  const sidebarOpen = useUIStore((state) => state.sidebarOpen);
  const toggleSidebar = useUIStore((state) => state.toggleSidebar);
  const [activeTab, setActiveTab] = useState<SidebarTab>('thumbnails');

  const annotations = useAnnotationStore((state) => state.annotations);
  const selectedId = useAnnotationStore((state) => state.selectedId);
  const selectAnnotation = useAnnotationStore((state) => state.selectAnnotation);
  const setCurrentPage = useDocumentStore((state) => state.setCurrentPage);

  const isCollapsed = !sidebarOpen;

  const handleSelectAnnotation = useCallback(
    (id: string, pageIndex: number) => {
      selectAnnotation(id);
      setCurrentPage(pageIndex + 1);
      paperflowEvents.emit('inspector:toggle', { open: true, tab: 'properties' });
    },
    [selectAnnotation, setCurrentPage]
  );

  return (
    <aside
      data-testid="sidebar"
      className={cn(
        'flex flex-col border-r border-gray-200 bg-white transition-all dark:border-gray-800 dark:bg-gray-950',
        isCollapsed ? 'w-10' : 'w-60'
      )}
    >
      <div className="flex items-center justify-between gap-1 border-b border-gray-200 p-1.5 dark:border-gray-800">
        {!isCollapsed && (
          <div className="min-w-0 flex-1">
            <FourOptionGroup
              options={SIDEBAR_TABS}
              value={activeTab}
              onChange={setActiveTab}
              ariaLabel="Sidebar panels"
              testId="sidebar-tabs"
            />
          </div>
        )}
        <button
          type="button"
          onClick={toggleSidebar}
          title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          aria-label={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          data-testid="sidebar-collapse-btn"
          className="shrink-0 rounded-md p-1.5 text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800"
        >
          {isCollapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </button>
      </div>

      {!isCollapsed && (
        <div className="flex flex-1 flex-col overflow-hidden">
          {activeTab === 'thumbnails' && (
            <ThumbnailSidebar className="flex-1" />
          )}
          {activeTab === 'outline' && (
            <OutlinePanel className="flex-1" />
          )}
          {activeTab === 'annotations' && (
            <div className="flex-1 overflow-y-auto p-3" data-testid="sidebar-annotations-pane">
              {annotations.length === 0 ? (
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  No annotations yet
                </p>
              ) : (
                <ul className="space-y-1.5" aria-label="Document annotations">
                  {annotations.map((annotation) => {
                    const isSelected = annotation.id === selectedId;
                    return (
                      <li key={annotation.id}>
                        <button
                          type="button"
                          onClick={() =>
                            handleSelectAnnotation(
                              annotation.id,
                              annotation.pageIndex
                            )
                          }
                          data-testid={`sidebar-annotation-${annotation.id}`}
                          className={cn(
                            'flex w-full items-start gap-2 rounded-md border p-2 text-left text-xs transition-colors',
                            isSelected
                              ? 'border-primary-400 bg-primary-50 text-primary-900 dark:border-primary-700 dark:bg-primary-900/20 dark:text-primary-100'
                              : 'border-gray-200 hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-gray-900'
                          )}
                        >
                          <span
                            className="mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full border border-black/15"
                            style={{ backgroundColor: annotation.color }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-medium capitalize text-gray-800 dark:text-gray-200">
                                {annotation.type}
                              </span>
                              <span className="text-[11px] text-gray-400">
                                p.{annotation.pageIndex + 1}
                              </span>
                            </div>
                            {annotation.content && (
                              <p className="mt-0.5 line-clamp-2 text-[11px] text-gray-500 dark:text-gray-400">
                                {annotation.content}
                              </p>
                            )}
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
