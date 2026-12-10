import { useReactFlow } from '@xyflow/react';
import type { AllEdge, AllNode } from '../types';
import { useStore } from '../store';
import { useUi } from '../ui';
import Dropdown, { MenuItem, MenuSeparator } from './Dropdown';

export default function ToolsMenu() {
  const applyLayout = useStore((state) => state.applyLayout);
  const open = useUi((state) => state.open);
  const { fitView } = useReactFlow<AllNode, AllEdge>();

  return (
    <Dropdown label="Tools" title="Validate, inspect and arrange the diagram">
      {(close) => (
        <>
          <MenuItem
            onClick={() => {
              close();
              open('validation');
            }}
          >
            Check diagram…
          </MenuItem>
          <MenuItem
            onClick={() => {
              close();
              open('logical');
            }}
          >
            Logical schema…
          </MenuItem>
          <MenuItem
            hint="Ctrl K"
            onClick={() => {
              close();
              open('search');
            }}
          >
            Find element
          </MenuItem>
          <MenuSeparator />
          <MenuItem
            onClick={() => {
              close();
              applyLayout();
              window.setTimeout(() => fitView({ padding: 0.25, duration: 350 }), 100);
            }}
          >
            Auto layout
          </MenuItem>
          <MenuItem
            onClick={() => {
              close();
              open('importSql');
            }}
          >
            Import SQL…
          </MenuItem>
        </>
      )}
    </Dropdown>
  );
}
