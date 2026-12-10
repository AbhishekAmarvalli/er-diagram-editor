import { useUi } from '../ui';
import LogicalView from './LogicalView';
import SearchDialog from './SearchDialog';
import SqlDialog from './SqlDialog';
import SqlImportDialog from './SqlImportDialog';
import ValidationDialog from './ValidationDialog';

export default function Dialogs() {
  const dialog = useUi((state) => state.dialog);
  const close = useUi((state) => state.close);

  if (!dialog) return null;

  switch (dialog) {
    case 'search':
      return <SearchDialog onClose={close} />;
    case 'validation':
      return <ValidationDialog onClose={close} />;
    case 'logical':
      return <LogicalView onClose={close} />;
    case 'importSql':
      return <SqlImportDialog onClose={close} />;
    case 'sql':
      return <SqlDialog onClose={close} />;
    default:
      return null;
  }
}
