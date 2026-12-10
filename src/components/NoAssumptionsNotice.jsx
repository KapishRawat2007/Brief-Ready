import { MESSAGES } from '../engine/utils.js';
import { ShieldIcon } from './icons.jsx';

export default function NoAssumptionsNotice() {
  return (
    <div className="no-assumptions-notice" role="note">
      <ShieldIcon className="notice-icon" />
      <span>{MESSAGES.notice}</span>
    </div>
  );
}
